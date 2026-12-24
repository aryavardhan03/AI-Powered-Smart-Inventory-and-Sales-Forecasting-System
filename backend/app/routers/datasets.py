from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.database.seed import get_or_create_default_dataset, load_baseline_into_dataset
from app.models.entities import Dataset, Product, SaleRecord, StockMovement, User
from app.utils.security import require_roles

router = APIRouter(prefix="/api/datasets", tags=["Datasets"])


class DatasetCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    description: str = Field(default="", max_length=255)


def _serialize_dataset(db: Session, ds: Dataset) -> dict:
    prod_count = db.query(func.count(Product.id)).filter(Product.dataset_id == ds.id).scalar() or 0
    sales_count = db.query(func.count(SaleRecord.id)).filter(SaleRecord.dataset_id == ds.id).scalar() or 0
    total_rev = db.query(func.coalesce(func.sum(SaleRecord.revenue), 0.0)).filter(SaleRecord.dataset_id == ds.id).scalar() or 0.0
    return {
        "id": ds.id,
        "name": ds.name,
        "description": ds.description or "",
        "is_default": bool(ds.is_default),
        "created_by": ds.created_by,
        "products_count": int(prod_count),
        "sales_count": int(sales_count),
        "total_revenue": round(float(total_rev), 2),
        "last_ml_trained_at": ds.last_ml_trained_at.isoformat() if ds.last_ml_trained_at else None,
        "created_at": ds.created_at.isoformat() if ds.created_at else None,
    }


@router.get("")
def list_datasets(db: Session = Depends(get_db)):
    rows = db.query(Dataset).order_by(Dataset.is_default.desc(), Dataset.id.asc()).all()
    return {"items": [_serialize_dataset(db, ds) for ds in rows]}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_dataset(
    payload: DatasetCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "manager")),
):
    name_clean = payload.name.strip()
    if db.query(Dataset).filter(func.lower(Dataset.name) == name_clean.lower()).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"A dataset named '{name_clean}' already exists.",
        )
    ds = Dataset(
        name=name_clean,
        description=payload.description.strip(),
        is_default=False,
        created_by=current_user.email,
    )
    db.add(ds)
    db.commit()
    db.refresh(ds)
    return _serialize_dataset(db, ds)


@router.post("/restore-default")
def restore_default_dataset(
    wipe_all: bool = True,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "manager")),
):
    removed_custom = 0
    if wipe_all:
        custom_ds = db.query(Dataset).filter(Dataset.is_default == False).all()
        for c in custom_ds:
            db.query(StockMovement).filter(StockMovement.dataset_id == c.id).delete()
            db.query(SaleRecord).filter(SaleRecord.dataset_id == c.id).delete()
            db.query(Product).filter(Product.dataset_id == c.id).delete()
            db.delete(c)
            removed_custom += 1
        db.commit()

    ds = get_or_create_default_dataset(db)
    counts = load_baseline_into_dataset(db, ds.id)
    ds.last_ml_trained_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(ds)
    extra = f" Removed {removed_custom} custom dataset(s)." if removed_custom else ""
    return {
        "status": "RESTORED",
        "removed_custom_datasets": removed_custom,
        "detail": f"Workspace reset to Default Dataset ({counts['products']} products, {counts['sales']} sales).{extra}",
        "dataset": _serialize_dataset(db, ds),
        "counts": counts,
    }


@router.delete("/{dataset_id}")
def delete_dataset(
    dataset_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "manager")),
):
    ds = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found")
    db.query(StockMovement).filter(StockMovement.dataset_id == ds.id).delete()
    db.query(SaleRecord).filter(SaleRecord.dataset_id == ds.id).delete()
    db.query(Product).filter(Product.dataset_id == ds.id).delete()
    name = ds.name
    was_default = bool(ds.is_default)
    db.delete(ds)
    db.commit()
    return {"deleted": True, "id": dataset_id, "name": name, "was_default": was_default}


@router.post("/{dataset_id}/revert")
def revert_dataset_to_baseline(
    dataset_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "manager")),
):
    ds = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found")
    counts = load_baseline_into_dataset(db, ds.id)
    ds.last_ml_trained_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(ds)
    return {
        "status": "REVERTED",
        "detail": f"Restored baseline data ({counts['products']} products, {counts['sales']} sales).",
        "dataset": _serialize_dataset(db, ds),
        "counts": counts,
    }