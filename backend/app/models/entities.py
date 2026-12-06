from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String
from app.database.db import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(160), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(32), default="staff", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    sku = Column(String(40), unique=True, index=True, nullable=False)
    barcode = Column(String(64), nullable=True)
    product_name = Column(String(180), index=True, nullable=False)
    category = Column(String(80), index=True, nullable=False)
    purchase_price = Column(Float, nullable=False)
    selling_price = Column(Float, nullable=False)
    stock_quantity = Column(Integer, default=0, nullable=False)
    min_stock_level = Column(Integer, default=10, nullable=False)
    supplier = Column(String(120), default="General Supplier", nullable=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class StockMovement(Base):
    __tablename__ = "stock_movements"

    id = Column(Integer, primary_key=True, index=True)
    sku = Column(String(40), index=True, nullable=False)
    product_name = Column(String(180), nullable=False)
    movement_type = Column(String(24), nullable=False)
    quantity_change = Column(Integer, nullable=False)
    previous_stock = Column(Integer, nullable=False)
    new_stock = Column(Integer, nullable=False)
    reason = Column(String(255), nullable=True)
    performed_by = Column(String(120), default="system")
    created_at = Column(DateTime(timezone=True), default=utcnow)


class SaleRecord(Base):
    __tablename__ = "sales"

    id = Column(Integer, primary_key=True, index=True)
    transaction_id = Column(String(60), unique=True, index=True, nullable=False)
    sale_date = Column(String(20), index=True, nullable=False)
    sku = Column(String(40), index=True, nullable=False)
    product_name = Column(String(180), nullable=False)
    category = Column(String(80), index=True, nullable=False)
    customer_name = Column(String(140), default="Walk-In Customer")
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Float, nullable=False)
    purchase_price = Column(Float, nullable=False)
    discount_pct = Column(Float, default=0.0)
    promotion = Column(Integer, default=0)
    revenue = Column(Float, nullable=False)
    profit = Column(Float, nullable=False)
    is_anomaly = Column(Integer, default=0)