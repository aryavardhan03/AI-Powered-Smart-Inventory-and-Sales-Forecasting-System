from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.services.analytics_service import get_dashboard_analytics, get_pyspark_report

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/dashboard")
def dashboard_overview(db: Session = Depends(get_db)):
    return get_dashboard_analytics(db)


@router.get("/pyspark-report")
def pyspark_batch_summary():
    return get_pyspark_report()