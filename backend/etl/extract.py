import os
import pandas as pd

REQUIRED_SALES_COLS = {"transaction_id", "sale_date", "sku", "product_name", "category", "quantity", "unit_price"}
REQUIRED_PRODUCT_COLS = {"sku", "product_name", "category", "purchase_price", "selling_price", "stock_quantity", "min_stock_level"}


def extract_csv(file_path: str, required_cols: set) -> pd.DataFrame:
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Source dataset not found: {file_path}")
    ext = os.path.splitext(file_path)[1].lower()
    if ext == ".csv":
        df = pd.read_csv(file_path)
    elif ext in (".xlsx", ".xls"):
        df = pd.read_excel(file_path)
    else:
        raise ValueError(f"Unsupported file format: {ext}")
    df.columns = [c.strip().lower() for c in df.columns]
    missing = required_cols - set(df.columns)
    if missing:
        raise ValueError(f"Missing required columns in {os.path.basename(file_path)}: {sorted(missing)}")
    return df