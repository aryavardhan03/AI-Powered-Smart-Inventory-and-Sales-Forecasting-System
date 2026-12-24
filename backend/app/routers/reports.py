import io
import os
import shutil
from datetime import datetime, timezone
import pandas as pd
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.entities import Dataset, Product, SaleRecord, User
from app.utils.dataset_scope import get_active_dataset, parse_dataset_header
from app.utils.security import require_roles
from etl.extract import REQUIRED_PRODUCT_COLS, REQUIRED_SALES_COLS, extract_csv
from etl.transform import transform_products, transform_sales

UPLOAD_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "uploads"))
DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data"))

router = APIRouter(tags=["Data Upload & Reports"])


@router.post("/api/data/upload")
async def upload_dataset_csv(
    dataset_type: str = Form(default="sales"),
    mode: str = Form(default="merge"),  # "merge" | "new"
    dataset_name: str = Form(default=""),
    description: str = Form(default=""),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "manager")),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in (".csv", ".xlsx", ".xls"):
        raise HTTPException(status_code=400, detail="Only .csv, .xlsx, or .xls files are supported.")

    mode_clean = mode.strip().lower()
    if mode_clean not in ("merge", "new"):
        raise HTTPException(status_code=400, detail="Invalid upload mode. Use 'merge' or 'new'.")

    # Resolve target dataset
    created_new_ds = False
    warnings: list[str] = []
    if mode_clean == "new":
        name_clean = dataset_name.strip() or f"{dataset_type.title()} Upload {datetime.now().strftime('%b %d %H:%M')}"
        if db.query(Dataset).filter(func.lower(Dataset.name) == name_clean.lower()).first():
            raise HTTPException(
                status_code=400,
                detail=f"Conflict: A dataset named '{name_clean}' already exists. Choose a different name or switch to 'Merge into Active Dataset'.",
            )
        target_ds = Dataset(
            name=name_clean,
            description=description.strip() or f"Uploaded from {file.filename}",
            is_default=False,
            created_by=current_user.email,
        )
        db.add(target_ds)
        db.commit()
        db.refresh(target_ds)
        created_new_ds = True
    else:
        target_ds = get_active_dataset(db, x_dataset_id)
        if target_ds.id == -1:
            raise HTTPException(status_code=400, detail='No active dataset exists to merge into. Choose Create Separate Dataset or click Restore Default Dataset first.')

    saved_path = os.path.join(UPLOAD_DIR, f"upload_ds{target_ds.id}_{dataset_type}{ext}")
    with open(saved_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        if dataset_type == "products":
            raw_df = extract_csv(saved_path, REQUIRED_PRODUCT_COLS)
            clean_df, stats = transform_products(raw_df)
            inserted, updated = 0, 0
            for _, r in clean_df.iterrows():
                existing = db.query(Product).filter(
                    Product.dataset_id == target_ds.id,
                    Product.sku == r["sku"],
                ).first()
                if existing:
                    existing.stock_quantity = int(r["stock_quantity"])
                    existing.selling_price = float(r["selling_price"])
                    existing.purchase_price = float(r["purchase_price"])
                    updated += 1
                else:
                    db.add(
                        Product(
                            dataset_id=target_ds.id,
                            sku=r["sku"],
                            barcode=str(r.get("barcode", "")),
                            product_name=r["product_name"],
                            category=r["category"],
                            purchase_price=float(r["purchase_price"]),
                            selling_price=float(r["selling_price"]),
                            stock_quantity=int(r["stock_quantity"]),
                            min_stock_level=int(r["min_stock_level"]),
                            supplier=str(r.get("supplier", "CSV Import")),
                        )
                    )
                    inserted += 1
            if updated > 0:
                warnings.append(f"{updated} existing SKU(s) had their stock and prices updated in '{target_ds.name}'.")
            if stats.get("duplicates_removed", 0) > 0:
                warnings.append(f"{stats['duplicates_removed']} duplicate SKU row(s) inside the CSV were skipped.")
            target_ds.last_ml_trained_at = datetime.now(timezone.utc)
            db.commit()
            return {
                "status": "ETL_SUCCESS",
                "dataset_type": "products",
                "mode": mode_clean,
                "dataset_id": target_ds.id,
                "dataset_name": target_ds.name,
                "filename": file.filename,
                "etl_stats": stats,
                "db_sync": {"inserted": inserted, "updated": updated},
                "warnings": warnings,
                "ml_recalculated": True,
                "preview": clean_df.head(8).to_dict(orient="records"),
            }
        else:
            raw_df = extract_csv(saved_path, REQUIRED_SALES_COLS)
            prods_df = pd.DataFrame(
                [
                    {"sku": p.sku, "purchase_price": p.purchase_price}
                    for p in db.query(Product).filter(Product.dataset_id == target_ds.id).all()
                ]
            )
            if prods_df.empty:
                prods_df = pd.read_csv(os.path.join(DATA_DIR, "cleaned_products.csv"))
                warnings.append(
                    f"Dataset '{target_ds.name}' has no product catalog yet; purchase prices were estimated from baseline products."
                )
            clean_df, _, stats = transform_sales(raw_df, prods_df)

            existing_ids = {
                x[0] for x in db.query(SaleRecord.transaction_id).filter(SaleRecord.dataset_id == target_ds.id).all()
            }
            new_rows = []
            skipped_existing = 0
            for _, r in clean_df.iterrows():
                if r["transaction_id"] not in existing_ids:
                    new_rows.append(
                        SaleRecord(
                            dataset_id=target_ds.id,
                            transaction_id=str(r["transaction_id"]),
                            sale_date=str(r["sale_date_str"]),
                            sku=str(r["sku"]),
                            product_name=str(r["product_name"]),
                            category=str(r["category"]),
                            customer_name=str(r["customer_name"]),
                            quantity=int(r["quantity"]),
                            unit_price=float(r["unit_price"]),
                            purchase_price=float(r["purchase_price"]),
                            discount_pct=float(r["discount_pct"]),
                            promotion=int(r["promotion"]),
                            revenue=float(r["revenue"]),
                            profit=float(r["profit"]),
                            is_anomaly=int(r["is_anomaly"]),
                        )
                    )
                else:
                    skipped_existing += 1

            if new_rows:
                db.bulk_save_objects(new_rows)
            if skipped_existing > 0:
                warnings.append(
                    f"{skipped_existing} invoice ID(s) already existed in '{target_ds.name}' and were skipped to prevent double-counting."
                )
            if stats.get("null_values_imputed", 0) > 0:
                warnings.append(f"{stats['null_values_imputed']} missing numeric field(s) were filled automatically during cleaning.")
            if stats.get("invalid_dates_dropped", 0) > 0:
                warnings.append(f"{stats['invalid_dates_dropped']} row(s) had invalid dates and were dropped.")

            target_ds.last_ml_trained_at = datetime.now(timezone.utc)
            db.commit()

            preview_cols = ["transaction_id", "sale_date_str", "sku", "product_name", "quantity", "revenue", "profit"]
            return {
                "status": "ETL_SUCCESS",
                "dataset_type": "sales",
                "mode": mode_clean,
                "dataset_id": target_ds.id,
                "dataset_name": target_ds.name,
                "filename": file.filename,
                "etl_stats": stats,
                "db_sync": {"new_records_loaded": len(new_rows), "skipped_duplicates": skipped_existing},
                "warnings": warnings,
                "ml_recalculated": True,
                "preview": clean_df[preview_cols].head(8).rename(columns={"sale_date_str": "sale_date"}).to_dict(orient="records"),
            }
    except Exception as exc:
        if created_new_ds:
            db.delete(target_ds)
            db.commit()
        raise HTTPException(
            status_code=400,
            detail=f"ETL Validation Error: {str(exc)}. No changes were saved.",
        )


@router.get("/api/reports/export/{report_type}")
def export_csv_report(
    report_type: str,
    db: Session = Depends(get_db),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    if report_type == "low_stock":
        items = db.query(Product).filter(
            Product.dataset_id == ds.id,
            Product.stock_quantity <= Product.min_stock_level,
        ).all()
        df = pd.DataFrame(
            [
                {
                    "SKU": p.sku,
                    "Product": p.product_name,
                    "Category": p.category,
                    "Current_Stock": p.stock_quantity,
                    "Min_Stock": p.min_stock_level,
                    "Recommended_Reorder": max(p.min_stock_level, p.min_stock_level * 2 - p.stock_quantity),
                }
                for p in items
            ]
        )
    elif report_type == "inventory":
        items = db.query(Product).filter(Product.dataset_id == ds.id).all()
        df = pd.DataFrame(
            [
                {
                    "SKU": p.sku,
                    "Product": p.product_name,
                    "Category": p.category,
                    "Purchase_Price": p.purchase_price,
                    "Selling_Price": p.selling_price,
                    "Stock_Qty": p.stock_quantity,
                    "Stock_Value": round(p.stock_quantity * p.purchase_price, 2),
                }
                for p in items
            ]
        )
    else:
        sales = db.query(SaleRecord).filter(SaleRecord.dataset_id == ds.id).order_by(SaleRecord.sale_date.desc()).limit(500).all()
        df = pd.DataFrame(
            [
                {
                    "Invoice": s.transaction_id,
                    "Date": s.sale_date,
                    "SKU": s.sku,
                    "Product": s.product_name,
                    "Customer": s.customer_name,
                    "Qty": s.quantity,
                    "Revenue": s.revenue,
                    "Profit": s.profit,
                }
                for s in sales
            ]
        )

    stream = io.StringIO()
    df.to_csv(stream, index=False)
    stream.seek(0)
    return StreamingResponse(
        iter([stream.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={report_type}_ds{ds.id}_report.csv"},
    )