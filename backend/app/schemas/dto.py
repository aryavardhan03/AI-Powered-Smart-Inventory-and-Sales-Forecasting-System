from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    role: str = Field(default="staff", pattern="^(admin|manager|staff)$")


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserRoleUpdate(BaseModel):
    role: str = Field(..., pattern="^(admin|manager|staff)$")


class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    is_active: bool

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ProductCreate(BaseModel):
    sku: str = Field(..., min_length=2, max_length=40)
    barcode: Optional[str] = None
    product_name: str = Field(..., min_length=2, max_length=180)
    category: str = Field(..., min_length=2, max_length=80)
    purchase_price: float = Field(..., ge=0)
    selling_price: float = Field(..., ge=0)
    stock_quantity: int = Field(..., ge=0)
    min_stock_level: int = Field(default=10, ge=0)
    supplier: Optional[str] = "General Supplier"


class ProductUpdate(BaseModel):
    barcode: Optional[str] = None
    product_name: Optional[str] = None
    category: Optional[str] = None
    purchase_price: Optional[float] = Field(default=None, ge=0)
    selling_price: Optional[float] = Field(default=None, ge=0)
    stock_quantity: Optional[int] = Field(default=None, ge=0)
    min_stock_level: Optional[int] = Field(default=None, ge=0)
    supplier: Optional[str] = None


class StockAdjustRequest(BaseModel):
    sku: str
    movement_type: str = Field(..., pattern="^(IN|OUT|ADJUSTMENT)$")
    quantity: int = Field(..., gt=0)
    reason: Optional[str] = "Manual stock update"


class SaleCreate(BaseModel):
    sku: str
    customer_name: str = Field(default="Walk-In Customer", min_length=1, max_length=140)
    quantity: int = Field(..., gt=0)
    discount_pct: float = Field(default=0.0, ge=0, le=90)
    sale_date: Optional[str] = None


class ForecastRequest(BaseModel):
    sku: str
    horizon_days: int = Field(default=7, ge=1, le=60)
    promotion: int = Field(default=0, ge=0, le=1)


class DemandClassifyRequest(BaseModel):
    quantity: float = Field(..., gt=0)
    unit_price: float = Field(..., gt=0)
    discount_pct: float = Field(default=0.0, ge=0, le=90)
    promotion: int = Field(default=0, ge=0, le=1)
    day_of_week: int = Field(default=2, ge=0, le=6)
    stock_quantity: int = Field(default=25, ge=0)
    min_stock_level: int = Field(default=10, ge=0)
    category: str = Field(default="Peripherals")


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)


class NLQueryRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=500)


class ReportRequest(BaseModel):
    report_type: str = Field(default="inventory_health")