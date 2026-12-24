from fastapi import Header
from sqlalchemy.orm import Session
from app.database.seed import get_or_create_default_dataset
from app.models.entities import Dataset


def get_active_dataset(db: Session, x_dataset_id: str | None = None) -> Dataset:
    if x_dataset_id is not None and str(x_dataset_id).strip().isdigit():
        ds = db.query(Dataset).filter(Dataset.id == int(str(x_dataset_id).strip())).first()
        if ds:
            return ds
    return get_or_create_default_dataset(db)


def parse_dataset_header(x_dataset_id: str | None = Header(default=None, alias="X-Dataset-Id")) -> str | None:
    return x_dataset_id