import numpy as np
import pandas as pd


def transform_products(df_products: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    initial_rows = len(df_products)
    df = df_products.copy()
    df["sku"] = df["sku"].astype(str).str.strip().str.upper()
    df["product_name"] = df["product_name"].astype(str).str.strip()
    df["category"] = df["category"].astype(str).str.strip().str.title()
    df = df.drop_duplicates(subset=["sku"], keep="first")

    for col in ("purchase_price", "selling_price"):
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0.0).clip(lower=0.0)
    for col in ("stock_quantity", "min_stock_level"):
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0).astype(int).clip(lower=0)

    df["stock_value"] = (df["stock_quantity"] * df["purchase_price"]).round(2)
    df["retail_value"] = (df["stock_quantity"] * df["selling_price"]).round(2)
    df["stock_status"] = np.where(
        df["stock_quantity"] == 0, "Out of Stock",
        np.where(df["stock_quantity"] <= df["min_stock_level"], "Low Stock", "Healthy"),
    )
    stats = {
        "products_initial": int(initial_rows),
        "products_cleaned": int(len(df)),
        "duplicates_removed": int(initial_rows - len(df)),
    }
    return df, stats


def transform_sales(df_sales: pd.DataFrame, df_products: pd.DataFrame) -> tuple[pd.DataFrame, dict, dict]:
    initial_rows = len(df_sales)
    df = df_sales.copy()
    df["transaction_id"] = df["transaction_id"].astype(str).str.strip()
    df["sku"] = df["sku"].astype(str).str.strip().str.upper()
    df["product_name"] = df["product_name"].astype(str).str.strip()
    df["category"] = df["category"].astype(str).str.strip().str.title()
    df["customer_name"] = df["customer_name"].fillna("Walk-In Customer").astype(str).str.strip() if "customer_name" in df.columns else "Walk-In Customer"

    before_dedup = len(df)
    df = df.drop_duplicates(subset=["transaction_id"], keep="first")
    duplicates_removed = before_dedup - len(df)

    df["sale_date"] = pd.to_datetime(df["sale_date"], errors="coerce")
    invalid_dates = int(df["sale_date"].isna().sum())
    df = df.dropna(subset=["sale_date"])

    nulls_before = int(df[["quantity", "unit_price"]].isna().sum().sum())
    df["quantity"] = pd.to_numeric(df["quantity"], errors="coerce")
    median_qty = max(1, int(df["quantity"].median() if not df["quantity"].dropna().empty else 1))
    df["quantity"] = df["quantity"].fillna(median_qty).clip(lower=1).astype(int)

    df["unit_price"] = pd.to_numeric(df["unit_price"], errors="coerce").fillna(0.0).clip(lower=0.0)
    if "discount_pct" in df.columns:
        nulls_before += int(df["discount_pct"].isna().sum())
        df["discount_pct"] = pd.to_numeric(df["discount_pct"], errors="coerce").fillna(0.0).clip(0.0, 90.0)
    else:
        df["discount_pct"] = 0.0

    df["promotion"] = pd.to_numeric(df["promotion"], errors="coerce").fillna(0).astype(int) if "promotion" in df.columns else (df["discount_pct"] >= 8.0).astype(int)

    price_map = df_products.set_index("sku")["purchase_price"].to_dict()
    if "purchase_price" not in df.columns:
        df["purchase_price"] = df["sku"].map(price_map).fillna(df["unit_price"] * 0.65)
    else:
        df["purchase_price"] = pd.to_numeric(df["purchase_price"], errors="coerce").fillna(df["sku"].map(price_map)).fillna(df["unit_price"] * 0.65)

    df["revenue"] = (df["quantity"] * df["unit_price"]).round(2)
    df["cost"] = (df["quantity"] * df["purchase_price"]).round(2)
    df["profit"] = (df["revenue"] - df["cost"]).round(2)
    df["profit_margin_pct"] = np.where(df["revenue"] > 0, ((df["profit"] / df["revenue"]) * 100.0).round(2), 0.0)

    df["day_of_week"] = df["sale_date"].dt.dayofweek
    df["day_name"] = df["sale_date"].dt.day_name()
    df["month_num"] = df["sale_date"].dt.month
    df["year_month"] = df["sale_date"].dt.strftime("%Y-%m")
    df["sale_date_str"] = df["sale_date"].dt.strftime("%Y-%m-%d")

    sku_stats = df.groupby("sku")["quantity"].agg(["mean", "std"]).reset_index()
    sku_stats["std"] = sku_stats["std"].fillna(1.0).replace(0.0, 1.0)
    df = df.merge(sku_stats, on="sku", how="left")
    df["z_score"] = ((df["quantity"] - df["mean"]) / df["std"]).round(2)
    df["is_anomaly"] = (df["z_score"] > 3.0).astype(int)
    df = df.drop(columns=["mean", "std"]).sort_values(["sale_date", "transaction_id"]).reset_index(drop=True)

    daily_agg = df.groupby(["sale_date_str", "day_of_week", "month_num"], as_index=False).agg(
        transactions=("transaction_id", "count"), total_units=("quantity", "sum"),
        total_revenue=("revenue", "sum"), total_profit=("profit", "sum"),
    ).rename(columns={"sale_date_str": "sale_date"})

    monthly_agg = df.groupby("year_month", as_index=False).agg(
        transactions=("transaction_id", "count"), total_units=("quantity", "sum"),
        total_revenue=("revenue", "sum"), total_profit=("profit", "sum"),
    ).sort_values("year_month")

    product_perf = df.groupby(["sku", "product_name", "category"], as_index=False).agg(
        order_count=("transaction_id", "count"), total_units_sold=("quantity", "sum"),
        total_revenue=("revenue", "sum"), total_profit=("profit", "sum"), avg_daily_qty=("quantity", "mean"),
    ).sort_values("total_revenue", ascending=False)
    product_perf["avg_daily_qty"] = product_perf["avg_daily_qty"].round(2)

    aggregates = {"daily_sales_agg": daily_agg, "monthly_sales_agg": monthly_agg, "product_performance": product_perf}
    stats = {
        "sales_initial": int(initial_rows), "sales_cleaned": int(len(df)),
        "duplicates_removed": int(duplicates_removed), "invalid_dates_dropped": int(invalid_dates),
        "null_values_imputed": int(nulls_before), "anomalies_flagged": int(df["is_anomaly"].sum()),
        "total_revenue": round(float(df["revenue"].sum()), 2), "total_profit": round(float(df["profit"].sum()), 2),
    }
    return df, aggregates, stats