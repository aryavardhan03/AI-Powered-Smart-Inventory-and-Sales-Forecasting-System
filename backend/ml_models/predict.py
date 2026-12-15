import json
import os
from datetime import datetime, timedelta
import joblib
import numpy as np
import pandas as pd

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DATA_DIR = os.path.join(BASE_DIR, "data")
MODEL_DIR = os.path.dirname(__file__)


def _ensure_models():
    req = [
        os.path.join(MODEL_DIR, "sales_forecast_model.pkl"),
        os.path.join(MODEL_DIR, "demand_classifier_model.pkl"),
        os.path.join(MODEL_DIR, "anomaly_detector_model.pkl"),
        os.path.join(MODEL_DIR, "model_metrics.json"),
    ]
    if not all(os.path.exists(p) for p in req):
        from ml_models.train_model import train_all_models
        train_all_models()


def get_model_metrics() -> dict:
    _ensure_models()
    with open(os.path.join(MODEL_DIR, "model_metrics.json"), "r", encoding="utf-8") as f:
        return json.load(f)


def predict_sales_horizon(
    product: dict,
    sales_df: pd.DataFrame,
    horizon_days: int = 7,
    promotion: int = 0,
) -> dict:
    _ensure_models()
    model = joblib.load(os.path.join(MODEL_DIR, "sales_forecast_model.pkl"))
    metrics = get_model_metrics()["sales_forecasting"]

    sku = product["sku"]
    sku_sales = sales_df[sales_df["sku"] == sku].sort_values("sale_date")

    if not sku_sales.empty:
        recent_qty = float(sku_sales["quantity"].iloc[-1])
        rolling_7 = float(sku_sales["quantity"].tail(7).mean())
        last_date = pd.to_datetime(sku_sales["sale_date"].max()).to_pydatetime()
    else:
        recent_qty = 2.0
        rolling_7 = 2.0
        last_date = datetime.now()

    rmse = metrics["models_compared"][metrics["selected_model"]]["RMSE"]
    daily_predictions = []
    curr_prev = recent_qty
    curr_roll = rolling_7
    history_window = list(sku_sales["quantity"].tail(7).values) if not sku_sales.empty else [2.0]

    for step in range(1, horizon_days + 1):
        target_dt = last_date + timedelta(days=step)
        row = pd.DataFrame(
            [
                {
                    "day_of_week": target_dt.weekday(),
                    "month_num": target_dt.month,
                    "prev_sales": curr_prev,
                    "rolling_7_mean": curr_roll,
                    "unit_price": float(product["selling_price"]),
                    "promotion": int(promotion),
                    "category": product["category"],
                }
            ]
        )
        pred_qty = max(1, int(round(float(model.predict(row)[0]))))
        pred_rev = round(pred_qty * float(product["selling_price"]), 2)
        daily_predictions.append(
            {
                "date": target_dt.strftime("%Y-%m-%d"),
                "day_name": target_dt.strftime("%a"),
                "predicted_quantity": pred_qty,
                "lower_bound": max(0, int(round(pred_qty - rmse))),
                "upper_bound": int(round(pred_qty + rmse)),
                "predicted_revenue": pred_rev,
            }
        )
        curr_prev = float(pred_qty)
        history_window.append(float(pred_qty))
        curr_roll = float(np.mean(history_window[-7:]))

    total_predicted_units = sum(d["predicted_quantity"] for d in daily_predictions)
    total_predicted_revenue = round(sum(d["predicted_revenue"] for d in daily_predictions), 2)
    current_stock = int(product["stock_quantity"])
    projected_gap = max(0, total_predicted_units - current_stock)

    return {
        "sku": sku,
        "product_name": product["product_name"],
        "category": product["category"],
        "horizon_days": horizon_days,
        "promotion_applied": bool(promotion),
        "current_stock": current_stock,
        "total_predicted_units": total_predicted_units,
        "total_predicted_revenue": total_predicted_revenue,
        "recommended_reorder_units": projected_gap,
        "stockout_risk": projected_gap > 0,
        "daily_forecast": daily_predictions,
        "input_summary": {
            "unit_price": float(product["selling_price"]),
            "recent_daily_velocity": round(rolling_7, 2),
            "promotion": bool(promotion),
        },
        "model_info": {
            "algorithm": metrics["selected_model"],
            "evaluation": metrics["models_compared"][metrics["selected_model"]],
            "limitations": metrics["limitations"],
        },
    }


def predict_demand_category(
    quantity: float,
    unit_price: float,
    discount_pct: float,
    promotion: int,
    day_of_week: int,
    stock_quantity: int,
    min_stock_level: int,
    category: str,
) -> dict:
    _ensure_models()
    model = joblib.load(os.path.join(MODEL_DIR, "demand_classifier_model.pkl"))
    metrics = get_model_metrics()["demand_classification"]

    X_in = pd.DataFrame(
        [
            {
                "quantity": float(quantity),
                "unit_price": float(unit_price),
                "discount_pct": float(discount_pct),
                "promotion": int(promotion),
                "day_of_week": int(day_of_week),
                "stock_quantity": int(stock_quantity),
                "min_stock_level": int(min_stock_level),
                "category": str(category),
            }
        ]
    )
    pred_label = str(model.predict(X_in)[0])
    confidence = 0.85
    class_probs = {}
    if hasattr(model, "predict_proba"):
        probs = model.predict_proba(X_in)[0]
        classes = list(model.classes_)
        class_probs = {str(c): round(float(p), 4) for c, p in zip(classes, probs)}
        confidence = round(float(max(probs)), 4)

    return {
        "predicted_demand": pred_label,
        "confidence": confidence,
        "probabilities": class_probs,
        "input_values": X_in.iloc[0].to_dict(),
        "model_info": {
            "algorithm": metrics["selected_model"],
            "evaluation": metrics["models_compared"][metrics["selected_model"]],
            "limitations": metrics["limitations"],
        },
    }


def score_anomalies(df_sales: pd.DataFrame, top_n: int = 15) -> dict:
    _ensure_models()
    model = joblib.load(os.path.join(MODEL_DIR, "anomaly_detector_model.pkl"))
    metrics = get_model_metrics()["anomaly_detection"]

    df = df_sales.copy()
    if "z_score" not in df.columns:
        sku_mean = df.groupby("sku")["quantity"].transform("mean")
        sku_std = df.groupby("sku")["quantity"].transform("std").fillna(1.0).replace(0.0, 1.0)
        df["z_score"] = ((df["quantity"] - sku_mean) / sku_std).round(2)

    features = ["quantity", "revenue", "profit", "discount_pct", "z_score"]
    X = df[features].fillna(0.0)
    preds = model.predict(X)
    scores = model.decision_function(X)

    df["anomaly_flag"] = (preds == -1)
    df["anomaly_score"] = np.round(-scores, 4)

    flagged = df[df["anomaly_flag"]].sort_values("anomaly_score", ascending=False).head(top_n)
    records = []
    for _, row in flagged.iterrows():
        records.append(
            {
                "transaction_id": str(row.get("transaction_id", "")),
                "sale_date": str(row.get("sale_date", "")),
                "sku": str(row.get("sku", "")),
                "product_name": str(row.get("product_name", "")),
                "category": str(row.get("category", "")),
                "quantity": int(row.get("quantity", 0)),
                "revenue": round(float(row.get("revenue", 0.0)), 2),
                "z_score": round(float(row.get("z_score", 0.0)), 2),
                "anomaly_score": float(row["anomaly_score"]),
                "review_note": "Unusual order spike — verify bulk corporate order vs. data entry error",
            }
        )

    return {
        "total_records_scanned": int(len(df)),
        "anomalies_flagged": int(df["anomaly_flag"].sum()),
        "flagged_transactions": records,
        "model_info": metrics,
    }