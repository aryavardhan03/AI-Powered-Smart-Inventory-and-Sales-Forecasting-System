from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.entities import Product, SaleRecord
from app.schemas.dto import DemandClassifyRequest, ForecastRequest
from app.services.ml_service import (
    get_all_ml_metrics,
    run_anomaly_detection,
    run_demand_classification,
    run_forecast_for_product,
)
from app.utils.dataset_scope import get_active_dataset, parse_dataset_header

router = APIRouter(prefix="/api/ml", tags=["Machine Learning"])


def _sales_dicts(db: Session, dataset_id: int) -> list[dict]:
    rows = db.query(SaleRecord).filter(SaleRecord.dataset_id == dataset_id).all()
    return [
        {
            "transaction_id": s.transaction_id,
            "sale_date": s.sale_date,
            "sku": s.sku,
            "product_name": s.product_name,
            "category": s.category,
            "quantity": s.quantity,
            "unit_price": s.unit_price,
            "purchase_price": s.purchase_price,
            "discount_pct": s.discount_pct,
            "promotion": s.promotion,
            "revenue": s.revenue,
            "profit": s.profit,
        }
        for s in rows
    ]


@router.get("/metrics")
def ml_metrics():
    return get_all_ml_metrics()


@router.post("/predict")
def predict_sales(
    payload: ForecastRequest,
    db: Session = Depends(get_db),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    prod = db.query(Product).filter(Product.dataset_id == ds.id, Product.sku == payload.sku.upper()).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product SKU not found in active dataset")
    product_dict = {
        "sku": prod.sku,
        "product_name": prod.product_name,
        "category": prod.category,
        "selling_price": prod.selling_price,
        "stock_quantity": prod.stock_quantity,
        "min_stock_level": prod.min_stock_level,
    }
    return run_forecast_for_product(
        product_dict,
        horizon_days=payload.horizon_days,
        promotion=payload.promotion,
        db_sales=_sales_dicts(db, ds.id),
    )


@router.post("/classify")
def classify_demand(payload: DemandClassifyRequest):
    return run_demand_classification(payload.model_dump())


@router.get("/anomalies")
def detect_anomalies(
    db: Session = Depends(get_db),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    sales = _sales_dicts(db, ds.id)
    if not sales:
        return {
            "total_records_scanned": 0,
            "anomalies_flagged": 0,
            "flagged_transactions": [],
            "model_info": get_all_ml_metrics().get("anomaly_detection", {}),
        }
    return run_anomaly_detection(db_sales=sales, top_n=15)