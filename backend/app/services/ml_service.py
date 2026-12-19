import os
import pandas as pd
from ml_models.predict import (
    get_model_metrics,
    predict_demand_category,
    predict_sales_horizon,
    score_anomalies,
)

DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data"))


def load_sales_dataframe(db_sales: list[dict] | None = None) -> pd.DataFrame:
    if db_sales:
        return pd.DataFrame(db_sales)
    return pd.read_csv(os.path.join(DATA_DIR, "cleaned_sales.csv"))


def get_all_ml_metrics() -> dict:
    return get_model_metrics()


def run_forecast_for_product(product: dict, horizon_days: int = 7, promotion: int = 0, db_sales: list[dict] | None = None) -> dict:
    df_sales = load_sales_dataframe(db_sales)
    return predict_sales_horizon(product, df_sales, horizon_days=horizon_days, promotion=promotion)


def run_demand_classification(payload: dict) -> dict:
    return predict_demand_category(**payload)


def run_anomaly_detection(db_sales: list[dict] | None = None, top_n: int = 15) -> dict:
    df_sales = load_sales_dataframe(db_sales)
    return score_anomalies(df_sales, top_n=top_n)