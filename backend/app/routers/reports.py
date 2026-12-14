import io
import os
import shutil
import pandas as pd
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.entities import Product, SaleRecord, User
from app.utils.security import require_roles
from etl.extract import REQUIRED_PRODUCT_COLS, REQUIRED_SALES_COLS, extract_csv
from etl.transform import transform_products, transform_sales

UPLOAD_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "uploads"))
DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data"))

router = APIRouter(tags=["Data Upload & Reports"])


@router.post("/api/data/upload")
async def upload_dataset_csv(
    dataset_type: str = Form(default="sales"),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "manager")),
):
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in (".csv", ".xlsx", ".xls"):
        raise HTTPException(status_code=400, detail="Only .csv, .xlsx, or .xls files are supported")

    saved_path = os.path.join(UPLOAD_DIR, f"upload_{dataset_type}{ext}")
    with open(saved_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        if dataset_type == "products":
            raw_df = extract_csv(saved_path, REQUIRED_PRODUCT_COLS)
            clean_df, stats = transform_products(raw_df)
            inserted, updated = 0, 0
            for _, r in clean_df.iterrows():
                existing = db.query(Product).filter(Product.sku == r["sku"]).first()
                if existing:
                    existing.stock_quantity = int(r["stock_quantity"])
                    existing.selling_price = float(r["selling_price"])
                    existing.purchase_price = float(r["purchase_price"])
                    updated += 1
                else:
                    db.add(
                        Product(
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
            db.commit()
            return {
                "status": "ETL_SUCCESS",
                "dataset_type": "products",
                "filename": file.filename,
                "etl_stats": stats,
                "db_sync": {"inserted": inserted, "updated": updated},
                "preview": clean_df.head(8).to_dict(orient="records"),
            }
        else:
            raw_df = extract_csv(saved_path, REQUIRED_SALES_COLS)
            prods_df = pd.DataFrame(
                [{"sku": p.sku, "purchase_price": p.purchase_price} for p in db.query(Product).all()]
            )
            if prods_df.empty:
                prods_df = pd.read_csv(os.path.join(DATA_DIR, "cleaned_products.csv"))
            clean_df, _, stats = transform_sales(raw_df, prods_df)

            existing_ids = {x[0] for x in db.query(SaleRecord.transaction_id).all()}
            new_rows = []
            for _, r in clean_df.iterrows():
                if r["transaction_id"] not in existing_ids:
                    new_rows.append(
                        SaleRecord(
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
            if new_rows:
                db.bulk_save_objects(new_rows)
                db.commit()
            preview_cols = ["transaction_id", "sale_date_str", "sku", "product_name", "quantity", "revenue", "profit"]
            return {
                "status": "ETL_SUCCESS",
                "dataset_type": "sales",
                "filename": file.filename,
                "etl_stats": stats,
                "db_sync": {"new_records_loaded": len(new_rows)},
                "preview": clean_df[preview_cols].head(8).rename(columns={"sale_date_str": "sale_date"}).to_dict(orient="records"),
            }
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"ETL Validation Error: {str(exc)}")


@router.get("/api/reports/export/{report_type}")
def export_csv_report(report_type: str, db: Session = Depends(get_db)):
    if report_type == "low_stock":
        items = db.query(Product).filter(Product.stock_quantity <= Product.min_stock_level).all()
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
        items = db.query(Product).all()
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
        sales = db.query(SaleRecord).order_by(SaleRecord.sale_date.desc()).limit(500).all()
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
        headers={"Content-Disposition": f"attachment; filename={report_type}_report.csv"},
    )