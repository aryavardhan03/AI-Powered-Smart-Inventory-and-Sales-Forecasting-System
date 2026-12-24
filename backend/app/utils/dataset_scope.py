from types import SimpleNamespace
from fastapi import Header
from sqlalchemy.orm import Session
from app.models.entities import Dataset


def get_active_dataset(db: Session, x_dataset_id: str | None = None):
    if x_dataset_id is not None and str(x_dataset_id).strip().isdigit():
        ds = db.query(Dataset).filter(Dataset.id == int(str(x_dataset_id).strip())).first()
        if ds:
            return ds
    fallback = db.query(Dataset).order_by(Dataset.is_default.desc(), Dataset.id.asc()).first()
    if fallback:
        return fallback
    return SimpleNamespace(id=-1, name="No Dataset", is_default=False)


def parse_dataset_header(x_dataset_id: str | None = Header(default=None, alias="X-Dataset-Id")) -> str | None:
    return x_dataset_id