# 05. Dataset Documentation

## Verified Row Counts
| Dataset File | Rows |
| :--- | :--- |
| `backend/data/raw_products.csv` | 24 |
| `backend/data/cleaned_products.csv` | 24 |
| `backend/data/raw_sales.csv` | 1660 |
| `backend/data/cleaned_sales.csv` | 1642 |
| `backend/data/daily_sales_agg.csv` | 180 |
| `backend/data/monthly_sales_agg.csv` | 7 |
| `backend/data/product_performance.csv` | 24 |

## Cleaning & Transformations
- Duplicate removal and missing-value imputation performed in `backend/etl/transform.py`.
- Derived financial columns calculated: `revenue` and `profit`.
- Time-series aggregations built: daily sales (`daily_sales_agg.csv`), monthly sales (`monthly_sales_agg.csv`), and SKU-level summaries (`product_performance.csv`).

## Exploratory Data Analysis (EDA) Charts
![Monthly Sales Trend](eda_charts/1_monthly_sales_trend.png)
![Category Revenue Bar](eda_charts/2_category_revenue_bar.png)
![Sales Quantity Histogram](eda_charts/3_sales_quantity_histogram.png)
![Feature Correlation Heatmap](eda_charts/4_feature_correlation_heatmap.png)
