import pandas as pd
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.entities import Product, SaleRecord
from app.schemas.dto import ChatRequest, NLQueryRequest, ReportRequest
from app.services.ai_service import (
    chat_with_inventory_ai,
    generate_ai_report,
    get_prompt_engineering_examples,
    run_nl_analytics,
)
from app.utils.dataset_scope import get_active_dataset, parse_dataset_header

router = APIRouter(prefix="/api/ai", tags=["Generative AI"])


def _db_frames(db: Session, dataset_id: int):
    prods = [
        {
            "sku": p.sku,
            "product_name": p.product_name,
            "category": p.category,
            "purchase_price": p.purchase_price,
            "selling_price": p.selling_price,
            "stock_quantity": p.stock_quantity,
            "min_stock_level": p.min_stock_level,
        }
        for p in db.query(Product).filter(Product.dataset_id == dataset_id).all()
    ]
    sales = [
        {
            "transaction_id": s.transaction_id,
            "sale_date": s.sale_date,
            "sku": s.sku,
            "product_name": s.product_name,
            "category": s.category,
            "quantity": s.quantity,
            "unit_price": s.unit_price,
            "revenue": s.revenue,
            "profit": s.profit,
            "is_anomaly": s.is_anomaly,
        }
        for s in db.query(SaleRecord).filter(SaleRecord.dataset_id == dataset_id).all()
    ]
    return prods, sales


@router.post("/chat")
def ai_chat(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    prods, sales = _db_frames(db, ds.id)
    return chat_with_inventory_ai(payload.message, products=prods, sales=sales)


@router.post("/nl-query")
def ai_nl_analytics(
    payload: NLQueryRequest,
    db: Session = Depends(get_db),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    prods, sales = _db_frames(db, ds.id)
    return run_nl_analytics(payload.question, products=prods, sales=sales)


@router.post("/report")
def ai_generate_report(
    payload: ReportRequest,
    db: Session = Depends(get_db),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    prods, sales = _db_frames(db, ds.id)
    return generate_ai_report(payload.report_type, products=prods, sales=sales)


@router.get("/prompts")
def ai_prompt_showcase(
    db: Session = Depends(get_db),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    prods, sales = _db_frames(db, ds.id)
    if not prods or not sales:
        return {}
    return get_prompt_engineering_examples(pd.DataFrame(prods), pd.DataFrame(sales))