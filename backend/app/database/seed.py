import os
import pandas as pd
from sqlalchemy.orm import Session
from app.models.entities import Product, SaleRecord, StockMovement, User
from app.utils.security import hash_password

DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data"))


def seed_initial_data(db: Session) -> dict:
    seeded = {"users": 0, "products": 0, "sales": 0}

    if db.query(User).count() == 0:
        demo_users = [
            User(full_name="Admin", email="admin@si.in", hashed_password=hash_password("Smart@123"), role="admin"),
            User(full_name="Manager", email="manager@si.in", hashed_password=hash_password("Smart@123"), role="manager"),
            User(full_name="Staff", email="staff@si.in", hashed_password=hash_password("Smart@123"), role="staff"),
        ]
        db.add_all(demo_users)
        db.commit()
        seeded["users"] = len(demo_users)

    prod_csv = os.path.join(DATA_DIR, "cleaned_products.csv")
    if db.query(Product).count() == 0 and os.path.exists(prod_csv):
        df_p = pd.read_csv(prod_csv)
        products = []
        movements = []
        for _, r in df_p.iterrows():
            qty = int(r["stock_quantity"])
            products.append(
                Product(
                    sku=str(r["sku"]),
                    barcode=str(r.get("barcode", "")),
                    product_name=str(r["product_name"]),
                    category=str(r["category"]),
                    purchase_price=float(r["purchase_price"]),
                    selling_price=float(r["selling_price"]),
                    stock_quantity=qty,
                    min_stock_level=int(r["min_stock_level"]),
                    supplier=str(r.get("supplier", "General Supplier")),
                )
            )
            movements.append(
                StockMovement(
                    sku=str(r["sku"]),
                    product_name=str(r["product_name"]),
                    movement_type="IN",
                    quantity_change=qty,
                    previous_stock=0,
                    new_stock=qty,
                    reason="Initial warehouse opening stock (ETL import)",
                    performed_by="system",
                )
            )
        db.add_all(products)
        db.add_all(movements)
        db.commit()
        seeded["products"] = len(products)

    sales_csv = os.path.join(DATA_DIR, "cleaned_sales.csv")
    if db.query(SaleRecord).count() == 0 and os.path.exists(sales_csv):
        df_s = pd.read_csv(sales_csv)
        records = [
            SaleRecord(
                transaction_id=str(r["transaction_id"]),
                sale_date=str(r["sale_date"]),
                sku=str(r["sku"]),
                product_name=str(r["product_name"]),
                category=str(r["category"]),
                customer_name=str(r.get("customer_name", "Walk-In Customer")),
                quantity=int(r["quantity"]),
                unit_price=float(r["unit_price"]),
                purchase_price=float(r["purchase_price"]),
                discount_pct=float(r.get("discount_pct", 0.0)),
                promotion=int(r.get("promotion", 0)),
                revenue=float(r["revenue"]),
                profit=float(r["profit"]),
                is_anomaly=int(r.get("is_anomaly", 0)),
            )
            for _, r in df_s.iterrows()
        ]
        db.bulk_save_objects(records)
        db.commit()
        seeded["sales"] = len(records)

    return seeded