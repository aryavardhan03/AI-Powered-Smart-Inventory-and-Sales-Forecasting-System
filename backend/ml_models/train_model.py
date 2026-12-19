import json
import os
from datetime import datetime, timezone
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import IsolationForest, RandomForestClassifier, RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    mean_squared_error,
    precision_score,
    r2_score,
    recall_score,
    silhouette_score,
)
from sklearn.model_selection import train_test_split
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DATA_DIR = os.path.join(BASE_DIR, "data")
MODEL_DIR = os.path.dirname(__file__)


def build_forecast_features(df_sales: pd.DataFrame) -> pd.DataFrame:
    df = df_sales.copy()
    df["sale_date"] = pd.to_datetime(df["sale_date"])
    daily_sku = (
        df.groupby(["sku", "product_name", "category", "sale_date"], as_index=False)
        .agg(
            quantity=("quantity", "sum"),
            unit_price=("unit_price", "mean"),
            promotion=("promotion", "max"),
        )
        .sort_values(["sku", "sale_date"])
        .reset_index(drop=True)
    )
    daily_sku["day_of_week"] = daily_sku["sale_date"].dt.dayofweek
    daily_sku["month_num"] = daily_sku["sale_date"].dt.month
    daily_sku["prev_sales"] = daily_sku.groupby("sku")["quantity"].shift(1)
    daily_sku["rolling_7_mean"] = (
        daily_sku.groupby("sku")["quantity"]
        .transform(lambda s: s.shift(1).rolling(7, min_periods=1).mean())
    )
    daily_sku["prev_sales"] = daily_sku["prev_sales"].fillna(daily_sku["quantity"])
    daily_sku["rolling_7_mean"] = daily_sku["rolling_7_mean"].fillna(daily_sku["quantity"])
    return daily_sku


def train_all_models() -> dict:
    sales_path = os.path.join(DATA_DIR, "cleaned_sales.csv")
    products_path = os.path.join(DATA_DIR, "cleaned_products.csv")

    df_sales = pd.read_csv(sales_path)
    df_products = pd.read_csv(products_path)

    # =========================================================================
    # ML COMPONENT 1: Sales Forecasting (Regression Comparison)
    # =========================================================================
    df_feat = build_forecast_features(df_sales)
    num_features = ["day_of_week", "month_num", "prev_sales", "rolling_7_mean", "unit_price", "promotion"]
    cat_features = ["category"]

    X_reg = df_feat[num_features + cat_features]
    y_reg = df_feat["quantity"].values

    X_train_r, X_test_r, y_train_r, y_test_r = train_test_split(
        X_reg, y_reg, test_size=0.20, random_state=42
    )

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), num_features),
            ("cat", OneHotEncoder(handle_unknown="ignore"), cat_features),
        ]
    )

    regressors = {
        "Linear Regression": LinearRegression(),
        "Decision Tree Regressor": DecisionTreeRegressor(max_depth=6, min_samples_leaf=5, random_state=42),
        "Random Forest Regressor": RandomForestRegressor(n_estimators=150, max_depth=8, random_state=42),
    }

    reg_results = {}
    best_reg_name = None
    best_reg_r2 = -999.0
    best_reg_pipeline = None

    for name, reg in regressors.items():
        pipe = Pipeline([("prep", preprocessor), ("model", reg)])
        pipe.fit(X_train_r, y_train_r)
        preds = pipe.predict(X_test_r)

        mae = float(mean_absolute_error(y_test_r, preds))
        mse = float(mean_squared_error(y_test_r, preds))
        rmse = float(np.sqrt(mse))
        r2 = float(r2_score(y_test_r, preds))

        reg_results[name] = {
            "MAE": round(mae, 3),
            "MSE": round(mse, 3),
            "RMSE": round(rmse, 3),
            "R2": round(r2, 4),
        }
        if r2 > best_reg_r2:
            best_reg_r2 = r2
            best_reg_name = name
            best_reg_pipeline = pipe

    joblib.dump(best_reg_pipeline, os.path.join(MODEL_DIR, "sales_forecast_model.pkl"))

    # =========================================================================
    # ML COMPONENT 2: Product Demand Classification (High / Medium / Low)
    # =========================================================================
    df_cls = df_sales.merge(
        df_products[["sku", "stock_quantity", "min_stock_level"]],
        on="sku",
        how="left",
    )
    sku_avg = df_cls.groupby("sku")["quantity"].transform("mean")
    df_cls["sku_avg_velocity"] = sku_avg

    q33, q66 = np.quantile(df_cls["sku_avg_velocity"], [0.33, 0.66])
    df_cls["demand_tier"] = np.where(
        df_cls["sku_avg_velocity"] >= q66,
        "High Demand",
        np.where(df_cls["sku_avg_velocity"] >= q33, "Medium Demand", "Low Demand"),
    )

    cls_num = ["quantity", "unit_price", "discount_pct", "promotion", "day_of_week", "stock_quantity", "min_stock_level"]
    cls_cat = ["category"]
    X_cls = df_cls[cls_num + cls_cat]
    y_cls = df_cls["demand_tier"].values

    X_train_c, X_test_c, y_train_c, y_test_c = train_test_split(
        X_cls, y_cls, test_size=0.20, random_state=42, stratify=y_cls
    )

    cls_prep = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), cls_num),
            ("cat", OneHotEncoder(handle_unknown="ignore"), cls_cat),
        ]
    )

    classifiers = {
        "Decision Tree Classifier": DecisionTreeClassifier(max_depth=6, random_state=42),
        "KNN Classifier": KNeighborsClassifier(n_neighbors=7),
        "Random Forest Classifier": RandomForestClassifier(n_estimators=150, max_depth=8, random_state=42),
    }

    labels_order = ["High Demand", "Medium Demand", "Low Demand"]
    cls_results = {}
    best_cls_name = None
    best_cls_f1 = -1.0
    best_cls_pipeline = None

    for name, clf in classifiers.items():
        pipe = Pipeline([("prep", cls_prep), ("model", clf)])
        pipe.fit(X_train_c, y_train_c)
        preds = pipe.predict(X_test_c)

        acc = float(accuracy_score(y_test_c, preds))
        prec = float(precision_score(y_test_c, preds, average="weighted", zero_division=0))
        rec = float(recall_score(y_test_c, preds, average="weighted", zero_division=0))
        f1 = float(f1_score(y_test_c, preds, average="weighted", zero_division=0))
        cm = confusion_matrix(y_test_c, preds, labels=labels_order).tolist()

        cls_results[name] = {
            "Accuracy": round(acc, 4),
            "Precision": round(prec, 4),
            "Recall": round(rec, 4),
            "F1_Score": round(f1, 4),
            "Confusion_Matrix": {"labels": labels_order, "matrix": cm},
        }
        if f1 > best_cls_f1:
            best_cls_f1 = f1
            best_cls_name = name
            best_cls_pipeline = pipe

    joblib.dump(best_cls_pipeline, os.path.join(MODEL_DIR, "demand_classifier_model.pkl"))

    # =========================================================================
    # ML COMPONENT 3: Inventory & Sales Anomaly Detection (Isolation Forest)
    # =========================================================================
    anom_features = ["quantity", "revenue", "profit", "discount_pct", "z_score"]
    X_anom = df_sales[anom_features].fillna(0.0)

    iso_pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("iso", IsolationForest(n_estimators=150, contamination=0.015, random_state=42)),
        ]
    )
    iso_pipeline.fit(X_anom)
    raw_preds = iso_pipeline.predict(X_anom)  # -1 = anomaly, 1 = normal
    pred_anomalies = (raw_preds == -1).astype(int)
    true_spikes = df_sales["is_anomaly"].astype(int).values

    # Silhouette separation between normal vs anomalous clusters
    sil_score = float(silhouette_score(StandardScaler().fit_transform(X_anom), pred_anomalies)) if len(set(pred_anomalies)) > 1 else 0.0
    spike_recall = float(recall_score(true_spikes, pred_anomalies, zero_division=0))

    joblib.dump(iso_pipeline, os.path.join(MODEL_DIR, "anomaly_detector_model.pkl"))

    metrics_report = {
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "dataset_records": int(len(df_sales)),
        "train_test_split": "80% Train / 20% Test (random_state=42)",
        "sales_forecasting": {
            "selected_model": best_reg_name,
            "features": num_features + cat_features,
            "models_compared": reg_results,
            "limitations": "Forecasts rely on historical velocity, seasonality, and promotion flags; sudden supplier disruptions or unscheduled bulk B2B orders require human review.",
        },
        "demand_classification": {
            "selected_model": best_cls_name,
            "classes": labels_order,
            "thresholds": {"low_to_medium_qty": round(float(q33), 2), "medium_to_high_qty": round(float(q66), 2)},
            "models_compared": cls_results,
            "limitations": "Demand tiers reflect relative SKU velocity within the current catalog and should be recalibrated after major catalog expansion.",
        },
        "anomaly_detection": {
            "selected_model": "Isolation Forest (Unsupervised)",
            "features": anom_features,
            "anomalies_detected": int(pred_anomalies.sum()),
            "spike_detection_recall": round(spike_recall, 4),
            "silhouette_score": round(sil_score, 4),
            "limitations": "Flagged transactions represent statistical deviations for operational review, not automatic proof of error or fraud.",
        },
    }

    with open(os.path.join(MODEL_DIR, "model_metrics.json"), "w", encoding="utf-8") as f:
        json.dump(metrics_report, f, indent=2)

    return metrics_report


if __name__ == "__main__":
    rep = train_all_models()
    print("=== ML TRAINING & EVALUATION COMPLETE ===")
    print("1. Forecasting Winner:", rep["sales_forecasting"]["selected_model"], "->", rep["sales_forecasting"]["models_compared"][rep["sales_forecasting"]["selected_model"]])
    print("2. Classification Winner:", rep["demand_classification"]["selected_model"], "->", rep["demand_classification"]["models_compared"][rep["demand_classification"]["selected_model"]])
    print("3. Anomaly Detection:", rep["anomaly_detection"])