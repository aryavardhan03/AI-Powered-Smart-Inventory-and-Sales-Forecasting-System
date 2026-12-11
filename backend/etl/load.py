import json
import os
from datetime import datetime, timezone
import pandas as pd


def load_processed_data(output_dir: str, df_products: pd.DataFrame, df_sales: pd.DataFrame, aggregates: dict, summary: dict) -> dict:
    os.makedirs(output_dir, exist_ok=True)
    paths = {
        "cleaned_products": os.path.join(output_dir, "cleaned_products.csv"),
        "cleaned_sales": os.path.join(output_dir, "cleaned_sales.csv"),
        "daily_sales_agg": os.path.join(output_dir, "daily_sales_agg.csv"),
        "monthly_sales_agg": os.path.join(output_dir, "monthly_sales_agg.csv"),
        "product_performance": os.path.join(output_dir, "product_performance.csv"),
        "etl_summary": os.path.join(output_dir, "etl_summary.json"),
    }
    df_products.to_csv(paths["cleaned_products"], index=False)
    df_sales.drop(columns=["sale_date"]).rename(columns={"sale_date_str": "sale_date"}).to_csv(paths["cleaned_sales"], index=False)
    aggregates["daily_sales_agg"].to_csv(paths["daily_sales_agg"], index=False)
    aggregates["monthly_sales_agg"].to_csv(paths["monthly_sales_agg"], index=False)
    aggregates["product_performance"].to_csv(paths["product_performance"], index=False)

    summary["last_run_utc"] = datetime.now(timezone.utc).isoformat()
    summary["output_files"] = {k: os.path.basename(v) for k, v in paths.items()}
    with open(paths["etl_summary"], "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)
    return paths