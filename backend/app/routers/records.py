from app.services.risk_analyzer import build_risk_context, analyze_sale_risk
import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.entities import Product, SaleRecord, StockMovement, User
from app.schemas.dto import ProductCreate, ProductUpdate, SaleCreate, StockAdjustRequest
from app.utils.dataset_scope import get_active_dataset, parse_dataset_header
from app.utils.security import get_current_user, require_roles

router = APIRouter(prefix="/api/records", tags=["Products, Inventory & Sales"])


def _serialize_product(p: Product) -> dict:
    status = "Out of Stock" if p.stock_quantity == 0 else ("Low Stock" if p.stock_quantity <= p.min_stock_level else "Healthy")
    return {
        "id": p.id,
        "dataset_id": p.dataset_id,
        "sku": p.sku,
        "barcode": p.barcode,
        "product_name": p.product_name,
        "category": p.category,
        "purchase_price": p.purchase_price,
        "selling_price": p.selling_price,
        "stock_quantity": p.stock_quantity,
        "min_stock_level": p.min_stock_level,
        "supplier": p.supplier,
        "stock_value": round(p.stock_quantity * p.purchase_price, 2),
        "stock_status": status,
    }


@router.get("/products")
def list_products(
    search: str = Query(default=""),
    category: str = Query(default=""),
    low_stock_only: bool = Query(default=False),
    db: Session = Depends(get_db),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    q = db.query(Product).filter(Product.dataset_id == ds.id)
    if search.strip():
        term = f"%{search.strip()}%"
        q = q.filter((Product.product_name.ilike(term)) | (Product.sku.ilike(term)) | (Product.barcode.ilike(term)))
    if category.strip() and category.lower() != "all":
        q = q.filter(Product.category == category.strip())
    if low_stock_only:
        q = q.filter(Product.stock_quantity <= Product.min_stock_level)
    items = q.order_by(Product.sku.asc()).all()
    categories = sorted({p.category for p in db.query(Product.category).filter(Product.dataset_id == ds.id).all()})
    return {"items": [_serialize_product(p) for p in items], "total": len(items), "categories": categories}


@router.post("/products")
def create_product(
    payload: ProductCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "manager")),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    sku_clean = payload.sku.strip().upper()
    if db.query(Product).filter(Product.dataset_id == ds.id, Product.sku == sku_clean).first():
        raise HTTPException(status_code=400, detail=f"Product with SKU '{sku_clean}' already exists in this dataset")

    prod = Product(
        dataset_id=ds.id,
        sku=sku_clean,
        barcode=payload.barcode,
        product_name=payload.product_name.strip(),
        category=payload.category.strip(),
        purchase_price=payload.purchase_price,
        selling_price=payload.selling_price,
        stock_quantity=payload.stock_quantity,
        min_stock_level=payload.min_stock_level,
        supplier=payload.supplier or "General Supplier",
    )
    db.add(prod)
    db.add(
        StockMovement(
            dataset_id=ds.id,
            sku=sku_clean,
            product_name=prod.product_name,
            movement_type="IN",
            quantity_change=prod.stock_quantity,
            previous_stock=0,
            new_stock=prod.stock_quantity,
            reason="Initial stock upon product creation",
            performed_by=current_user.email,
        )
    )
    db.commit()
    db.refresh(prod)
    return _serialize_product(prod)


@router.put("/products/{sku}")
def update_product(
    sku: str,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "manager")),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    prod = db.query(Product).filter(Product.dataset_id == ds.id, Product.sku == sku.upper()).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found in active dataset")

    prev_stock = prod.stock_quantity
    update_data = payload.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        setattr(prod, field, val)

    if "stock_quantity" in update_data and prod.stock_quantity != prev_stock:
        db.add(
            StockMovement(
                dataset_id=ds.id,
                sku=prod.sku,
                product_name=prod.product_name,
                movement_type="ADJUSTMENT",
                quantity_change=prod.stock_quantity - prev_stock,
                previous_stock=prev_stock,
                new_stock=prod.stock_quantity,
                reason="Product record edit adjustment",
                performed_by=current_user.email,
            )
        )
    db.commit()
    db.refresh(prod)
    return _serialize_product(prod)


@router.delete("/products/{sku}")
def delete_product(
    sku: str,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "manager")),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    prod = db.query(Product).filter(Product.dataset_id == ds.id, Product.sku == sku.upper()).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found in active dataset")
    db.delete(prod)
    db.commit()
    return {"deleted": True, "sku": sku.upper(), "dataset_id": ds.id}


@router.post("/inventory/adjust")
def adjust_inventory(
    payload: StockAdjustRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    prod = db.query(Product).filter(Product.dataset_id == ds.id, Product.sku == payload.sku.upper()).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found in active dataset")

    prev_stock = prod.stock_quantity
    if payload.movement_type == "IN":
        new_stock = prev_stock + payload.quantity
        delta = payload.quantity
    elif payload.movement_type == "OUT":
        if payload.quantity > prev_stock:
            raise HTTPException(status_code=400, detail=f"Insufficient stock (available: {prev_stock})")
        new_stock = prev_stock - payload.quantity
        delta = -payload.quantity
    else:
        new_stock = payload.quantity
        delta = new_stock - prev_stock

    prod.stock_quantity = new_stock
    movement = StockMovement(
        dataset_id=ds.id,
        sku=prod.sku,
        product_name=prod.product_name,
        movement_type=payload.movement_type,
        quantity_change=delta,
        previous_stock=prev_stock,
        new_stock=new_stock,
        reason=payload.reason,
        performed_by=current_user.email,
    )
    db.add(movement)
    db.commit()
    db.refresh(prod)
    return {"product": _serialize_product(prod), "movement_id": movement.id}


@router.get("/inventory/movements")
def list_movements(
    limit: int = Query(default=50, ge=1, le=300),
    db: Session = Depends(get_db),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    rows = (
        db.query(StockMovement)
        .filter(StockMovement.dataset_id == ds.id)
        .order_by(StockMovement.id.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": m.id,
            "sku": m.sku,
            "product_name": m.product_name,
            "movement_type": m.movement_type,
            "quantity_change": m.quantity_change,
            "previous_stock": m.previous_stock,
            "new_stock": m.new_stock,
            "reason": m.reason,
            "performed_by": m.performed_by,
            "created_at": m.created_at.isoformat() if m.created_at else "",
        }
        for m in rows
    ]


@router.get("/inventory/alerts")
def get_low_stock_alerts(
    db: Session = Depends(get_db),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    items = (
        db.query(Product)
        .filter(Product.dataset_id == ds.id, Product.stock_quantity <= Product.min_stock_level)
        .order_by(Product.stock_quantity.asc())
        .all()
    )
    return {
        "count": len(items),
        "alerts": [
            {
                **_serialize_product(p),
                "severity": "Critical" if p.stock_quantity <= max(2, p.min_stock_level // 2) else "Warning",
                "recommended_reorder": max(p.min_stock_level, (p.min_stock_level * 2) - p.stock_quantity),
            }
            for p in items
        ],
    }


@router.get("/sales")
def list_sales(
    search: str = Query(default=""),
    category: str = Query(default=""),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=5, le=100),
    db: Session = Depends(get_db),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    q = db.query(SaleRecord).filter(SaleRecord.dataset_id == ds.id)
    if search.strip():
        term = f"%{search.strip()}%"
        q = q.filter(
            (SaleRecord.transaction_id.ilike(term))
            | (SaleRecord.product_name.ilike(term))
            | (SaleRecord.customer_name.ilike(term))
            | (SaleRecord.sku.ilike(term))
        )
    if category.strip() and category.lower() != "all":
        q = q.filter(SaleRecord.category == category.strip())

    total = q.count()
    rows = q.order_by(SaleRecord.sale_date.desc(), SaleRecord.id.desc()).offset((page - 1) * page_size).limit(page_size).all()
    _all_ds_sales = db.query(SaleRecord).filter(SaleRecord.dataset_id == ds.id).all()
    _risk_ctx = build_risk_context(_all_ds_sales)
    _items = []
    for s in rows:
        risk = analyze_sale_risk(s, _risk_ctx)
        _items.append({
            "id": s.id,
                "transaction_id": s.transaction_id,
                "sale_date": s.sale_date,
                "sku": s.sku,
                "product_name": s.product_name,
                "category": s.category,
                "customer_name": s.customer_name,
                "quantity": s.quantity,
                "unit_price": s.unit_price,
                "discount_pct": s.discount_pct,
                "revenue": s.revenue,
                "profit": s.profit,
                "is_anomaly": bool(risk["is_anomaly"]),
                "risk_level": risk["risk_level"],
                "risk_score": risk["risk_score"],
                "risk_reasons": risk["risk_reasons"],
                "z_score": risk["z_score"],
                "margin_pct": risk["margin_pct"],
        })
    return {
        "items": _items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
    }


@router.post("/sales")
def record_sale(
    payload: SaleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    prod = db.query(Product).filter(Product.dataset_id == ds.id, Product.sku == payload.sku.upper()).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product SKU not found in active dataset")
    if payload.quantity > prod.stock_quantity:
        raise HTTPException(
            status_code=400,
            detail=f"Insufficient stock for {prod.product_name} (available: {prod.stock_quantity})",
        )

    unit_price = round(prod.selling_price * (1.0 - payload.discount_pct / 100.0), 2)
    revenue = round(unit_price * payload.quantity, 2)
    profit = round((unit_price - prod.purchase_price) * payload.quantity, 2)
    tx_id = f"INV-{datetime.now().strftime('%y%m%d')}-{uuid.uuid4().hex[:5].upper()}"
    sale_dt = payload.sale_date or datetime.now().strftime("%Y-%m-%d")

    prev_stock = prod.stock_quantity
    prod.stock_quantity = prev_stock - payload.quantity

    sale = SaleRecord(
        dataset_id=ds.id,
        transaction_id=tx_id,
        sale_date=sale_dt,
        sku=prod.sku,
        product_name=prod.product_name,
        category=prod.category,
        customer_name=payload.customer_name.strip(),
        quantity=payload.quantity,
        unit_price=unit_price,
        purchase_price=prod.purchase_price,
        discount_pct=payload.discount_pct,
        promotion=1 if payload.discount_pct >= 8.0 else 0,
        revenue=revenue,
        profit=profit,
        is_anomaly=0,
    )
    _hist_sales = db.query(SaleRecord).filter(SaleRecord.dataset_id == ds.id).all()
    _new_risk = analyze_sale_risk(sale, build_risk_context(_hist_sales))
    sale.is_anomaly = _new_risk["is_anomaly"]
    db.add(sale)
    db.add(
        StockMovement(
            dataset_id=ds.id,
            sku=prod.sku,
            product_name=prod.product_name,
            movement_type="OUT",
            quantity_change=-payload.quantity,
            previous_stock=prev_stock,
            new_stock=prod.stock_quantity,
            reason=f"Sales Invoice {tx_id} ({payload.customer_name})",
            performed_by=current_user.email,
        )
    )
    db.commit()
    db.refresh(sale)
    return {
        "invoice": {
            "transaction_id": sale.transaction_id,
            "sale_date": sale.sale_date,
            "sku": sale.sku,
            "product_name": sale.product_name,
            "category": sale.category,
            "customer_name": sale.customer_name,
            "quantity": sale.quantity,
            "unit_price": sale.unit_price,
            "discount_pct": sale.discount_pct,
            "revenue": sale.revenue,
            "profit": sale.profit,
            "remaining_stock": prod.stock_quantity,
        }
    }
