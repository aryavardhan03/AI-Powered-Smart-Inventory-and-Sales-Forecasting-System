import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from etl.generate_dataset import generate_retail_datasets
from etl.extract import extract_csv, REQUIRED_PRODUCT_COLS, REQUIRED_SALES_COLS
from etl.transform import transform_products, transform_sales
from etl.load import load_processed_data

DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "data"))


def run_full_etl(products_csv: str | None = None, sales_csv: str | None = None) -> dict:
    raw_prod = products_csv or os.path.join(DATA_DIR, "raw_products.csv")
    raw_sales = sales_csv or os.path.join(DATA_DIR, "raw_sales.csv")
    if not os.path.exists(raw_prod) or not os.path.exists(raw_sales):
        generate_retail_datasets()

    df_prod_raw = extract_csv(raw_prod, REQUIRED_PRODUCT_COLS)
    df_sales_raw = extract_csv(raw_sales, REQUIRED_SALES_COLS)
    df_prod_clean, prod_stats = transform_products(df_prod_raw)
    df_sales_clean, aggregates, sales_stats = transform_sales(df_sales_raw, df_prod_clean)

    summary = {"pipeline_status": "SUCCESS", "products": prod_stats, "sales": sales_stats}
    load_processed_data(DATA_DIR, df_prod_clean, df_sales_clean, aggregates, summary)
    return summary


if __name__ == "__main__":
    result = run_full_etl()
    print("=== PANDAS ETL PIPELINE SUMMARY ===")
    for k, v in result.items():
        print(f"{k}: {v}")