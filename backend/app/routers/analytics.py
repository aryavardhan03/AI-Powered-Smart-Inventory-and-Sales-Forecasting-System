from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.services.analytics_service import get_dashboard_analytics, get_pyspark_report
from app.utils.dataset_scope import get_active_dataset, parse_dataset_header

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/dashboard")
def dashboard_overview(
    db: Session = Depends(get_db),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    return get_dashboard_analytics(db, dataset_id=ds.id)


@router.get("/pyspark-report")
def pyspark_batch_summary(
    db: Session = Depends(get_db),
    x_dataset_id: str | None = Depends(parse_dataset_header),
):
    ds = get_active_dataset(db, x_dataset_id)
    return get_pyspark_report(db=db, dataset_id=ds.id)