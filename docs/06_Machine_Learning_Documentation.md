# 06. Machine Learning Documentation

## Three Implemented ML Components
1. **Sales Forecasting (Regression):** `sales_forecast_model.pkl` predicts expected sales quantity using historical sales, calendar features, category, price, and promotions.
2. **Demand Classification:** `demand_classifier_model.pkl` classifies SKUs into demand tiers (High / Medium / Low).
3. **Inventory Anomaly Detection:** `anomaly_detector_model.pkl` flags unusual sales spikes or stock movements for human review.

## Training & Serving Pipeline
- Training script: `backend/ml_models/train_model.py`
- Inference script: `backend/ml_models/predict.py`
- FastAPI service & router: `backend/app/services/ml_service.py`, `backend/app/routers/ml.py`

## Live Evaluation Metrics (`backend/ml_models/model_metrics.json`)
```json
{
  "trained_at_utc": "2026-12-08T15:40:33.109525+00:00",
  "dataset_records": 1642,
  "train_test_split": "80% Train / 20% Test (random_state=42)",
  "sales_forecasting": {
    "selected_model": "Linear Regression",
    "features": [
      "day_of_week",
      "month_num",
      "prev_sales",
      "rolling_7_mean",
      "unit_price",
      "promotion",
      "category"
    ],
    "models_compared": {
      "Linear Regression": {
        "MAE": 1.994,
        "MSE": 9.189,
        "RMSE": 3.031,
        "R2": 0.3915
      },
      "Decision Tree Regressor": {
        "MAE": 2.007,
        "MSE": 9.668,
        "RMSE": 3.109,
        "R2": 0.3598
      },
      "Random Forest Regressor": {
        "MAE": 1.953,
        "MSE": 9.233,
        "RMSE": 3.039,
        "R2": 0.3886
      }
    },
    "limitations": "Forecasts rely on historical velocity, seasonality, and promotion flags; sudden supplier disruptions or unscheduled bulk B2B orders require human review."
  },
  "demand_classification": {
    "selected_model": "Decision Tree Classifier",
    "classes": [
      "High Demand",
      "Medium Demand",
      "Low Demand"
    ],
    "thresholds": {
      "low_to_medium_qty": 2.34,
      "medium_to_high_qty": 4.43
    },
    "models_compared": {
      "Decision Tree Classifier": {
        "Accuracy": 1.0,
        "Precision": 1.0,
        "Recall": 1.0,
        "F1_Score": 1.0,
        "Confusion_Matrix": {
          "labels": [
            "High Demand",
            "Medium Demand",
            "Low Demand"
          ],
          "matrix": [
            [
              122,
              0,
              0
            ],
            [
              0,
              113,
              0
            ],
            [
              0,
              0,
              94
            ]
          ]
        }
      },
      "KNN Classifier": {
        "Accuracy": 0.9726,
        "Precision": 0.9727,
        "Recall": 0.9726,
        "F1_Score": 0.9727,
        "Confusion_Matrix": {
          "labels": [
            "High Demand",
            "Medium Demand",
            "Low Demand"
          ],
          "matrix": [
            [
              119,
              3,
              0
            ],
            [
              2,
              109,
              2
            ],
            [
              0,
              2,
              92
            ]
          ]
        }
      },
      "Random Forest Classifier": {
        "Accuracy": 1.0,
        "Precision": 1.0,
        "Recall": 1.0,
        "F1_Score": 1.0,
        "Confusion_Matrix": {
          "labels": [
            "High Demand",
            "Medium Demand",
            "Low Demand"
          ],
          "matrix": [
            [
              122,
              0,
              0
            ],
            [
              0,
              113,
              0
            ],
            [
              0,
              0,
              94
            ]
          ]
        }
      }
    },
    "limitations": "Demand tiers reflect relative SKU velocity within the current catalog and should be recalibrated after major catalog expansion."
  },
  "anomaly_detection": {
    "selected_model": "Isolation Forest (Unsupervised)",
    "features": [
      "quantity",
      "revenue",
      "profit",
      "discount_pct",
      "z_score"
    ],
    "anomalies_detected": 25,
    "spike_detection_recall": 0.4615,
    "silhouette_score": 0.6838,
    "limitations": "Flagged transactions represent statistical deviations for operational review, not automatic proof of error or fraud."
  }
}
```

## Limitations
- Forecasts are trained on synthetic/historical retail records and do not automatically account for sudden external shocks (supplier strikes, new competitors, or unrecorded festivals).
- Anomaly flags indicate statistical outliers for review—not confirmed fraud or errors.
