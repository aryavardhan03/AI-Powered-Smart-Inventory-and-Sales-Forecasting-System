import json
import os
import time
import pandas as pd
from sqlalchemy.orm import Session
from app.models.entities import Product, SaleRecord

DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data"))


def get_dashboard_analytics(db: Session, dataset_id: int = 1) -> dict:
    products = db.query(Product).filter(Product.dataset_id == dataset_id).all()
    sales = db.query(SaleRecord).filter(SaleRecord.dataset_id == dataset_id).all()

    total_products = len(products)
    total_stock_units = sum(p.stock_quantity for p in products)
    inventory_value = round(sum(p.stock_quantity * p.purchase_price for p in products), 2)
    retail_value = round(sum(p.stock_quantity * p.selling_price for p in products), 2)

    low_stock_items = [
        {
            "sku": p.sku,
            "product_name": p.product_name,
            "category": p.category,
            "stock_quantity": p.stock_quantity,
            "min_stock_level": p.min_stock_level,
            "purchase_price": p.purchase_price,
            "selling_price": p.selling_price,
            "supplier": p.supplier,
            "severity": "Critical" if p.stock_quantity <= max(2, p.min_stock_level // 2) else "Warning",
        }
        for p in products
        if p.stock_quantity <= p.min_stock_level
    ]
    low_stock_items.sort(key=lambda x: x["stock_quantity"])

    if not sales:
        return {
            "dataset_id": dataset_id,
            "kpis": {
                "total_products": total_products,
                "total_stock_units": total_stock_units,
                "inventory_value": inventory_value,
                "retail_value": retail_value,
                "total_sales_count": 0,
                "total_revenue": 0.0,
                "total_profit": 0.0,
                "latest_month_revenue": 0.0,
                "monthly_growth_pct": 0.0,
                "low_stock_count": len(low_stock_items),
            },
            "monthly_trend": [],
            "category_breakdown": [],
            "top_products": [],
            "slow_moving_products": [],
            "low_stock_products": low_stock_items,
        }

    df_s = pd.DataFrame(
        [
            {
                "sale_date": s.sale_date,
                "sku": s.sku,
                "product_name": s.product_name,
                "category": s.category,
                "quantity": s.quantity,
                "revenue": s.revenue,
                "profit": s.profit,
            }
            for s in sales
        ]
    )
    df_s["year_month"] = pd.to_datetime(df_s["sale_date"]).dt.strftime("%Y-%m")
    df_s["month_label"] = pd.to_datetime(df_s["sale_date"]).dt.strftime("%b %Y")

    monthly = (
        df_s.groupby(["year_month", "month_label"], as_index=False)
        .agg(orders=("quantity", "count"), units=("quantity", "sum"), revenue=("revenue", "sum"), profit=("profit", "sum"))
        .sort_values("year_month")
    )
    monthly["revenue"] = monthly["revenue"].round(2)
    monthly["profit"] = monthly["profit"].round(2)

    latest_rev = float(monthly.iloc[-1]["revenue"])
    prev_rev = float(monthly.iloc[-2]["revenue"]) if len(monthly) >= 2 else latest_rev
    growth_pct = round(((latest_rev - prev_rev) / prev_rev * 100.0), 1) if prev_rev > 0 else 0.0

    cat_df = (
        df_s.groupby("category", as_index=False)
        .agg(units=("quantity", "sum"), revenue=("revenue", "sum"), profit=("profit", "sum"))
        .sort_values("revenue", ascending=False)
    )
    cat_df["revenue"] = cat_df["revenue"].round(2)
    cat_df["profit"] = cat_df["profit"].round(2)

    prod_df = (
        df_s.groupby(["sku", "product_name", "category"], as_index=False)
        .agg(units_sold=("quantity", "sum"), revenue=("revenue", "sum"), profit=("profit", "sum"))
        .sort_values("revenue", ascending=False)
    )
    prod_df["revenue"] = prod_df["revenue"].round(2)
    prod_df["profit"] = prod_df["profit"].round(2)

    sold_skus = set(prod_df["sku"].tolist())
    no_movement = [
        {"sku": p.sku, "product_name": p.product_name, "category": p.category, "units_sold": 0, "revenue": 0.0, "profit": 0.0}
        for p in products
        if p.sku not in sold_skus
    ]
    slow_moving = no_movement + prod_df.tail(5).sort_values("units_sold").to_dict(orient="records")

    return {
        "dataset_id": dataset_id,
        "kpis": {
            "total_products": total_products,
            "total_stock_units": total_stock_units,
            "inventory_value": inventory_value,
            "retail_value": retail_value,
            "total_sales_count": int(len(df_s)),
            "total_revenue": round(float(df_s["revenue"].sum()), 2),
            "total_profit": round(float(df_s["profit"].sum()), 2),
            "latest_month_revenue": round(latest_rev, 2),
            "monthly_growth_pct": growth_pct,
            "low_stock_count": len(low_stock_items),
        },
        "monthly_trend": monthly.to_dict(orient="records"),
        "category_breakdown": cat_df.to_dict(orient="records"),
        "top_products": prod_df.head(6).to_dict(orient="records"),
        "slow_moving_products": slow_moving[:6],
        "low_stock_products": low_stock_items,
    }


def get_pyspark_report(db: Session | None = None, dataset_id: int = 1) -> dict:
    if db is not None:
        start = time.perf_counter()
        sales = db.query(SaleRecord).filter(SaleRecord.dataset_id == dataset_id).all()
        if not sales:
            return {
                "engine": "Pandas Window Engine (Live Dataset)",
                "records_processed": 0,
                "execution_time_ms": round((time.perf_counter() - start) * 1000, 2),
                "category_analytics": [],
            }
        df = pd.DataFrame(
            [
                {
                    "transaction_id": s.transaction_id,
                    "sku": s.sku,
                    "sale_date": s.sale_date,
                    "category": s.category,
                    "quantity": s.quantity,
                    "revenue": s.revenue,
                    "profit": s.profit,
                }
                for s in sales
            ]
        ).sort_values(["sku", "sale_date"])
        df["rolling_7_qty"] = df.groupby("sku")["quantity"].transform(lambda s: s.rolling(7, min_periods=1).mean())
        grouped = (
            df.groupby("category", as_index=False)
            .agg(
                transactions=("transaction_id", "count"),
                total_units=("quantity", "sum"),
                total_revenue=("revenue", "sum"),
                total_profit=("profit", "sum"),
                avg_rolling_demand=("rolling_7_qty", "mean"),
            )
            .sort_values("total_revenue", ascending=False)
        )
        for col in ("total_revenue", "total_profit", "avg_rolling_demand"):
            grouped[col] = grouped[col].round(2)
        return {
            "engine": f"Pandas Window Engine (Live Dataset #{dataset_id})",
            "records_processed": int(len(df)),
            "execution_time_ms": round((time.perf_counter() - start) * 1000, 2),
            "category_analytics": grouped.to_dict(orient="records"),
        }

    path = os.path.join(DATA_DIR, "pyspark_batch_report.json")
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    return {"engine": "Not yet executed", "records_processed": 0, "category_analytics": []}