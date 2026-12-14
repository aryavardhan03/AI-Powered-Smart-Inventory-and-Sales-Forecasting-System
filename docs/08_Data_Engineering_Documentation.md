# 08. Data Engineering & ETL Documentation

## ETL Architecture
- **Extract (`backend/etl/extract.py`):** Loads `raw_products.csv` and `raw_sales.csv` (or user-uploaded CSVs).
- **Transform (`backend/etl/transform.py`):** Cleans nulls, drops duplicates, normalizes types, computes revenue & profit, and creates daily/monthly/product aggregations.
- **Load (`backend/etl/load.py`):** Saves processed datasets into `backend/data/` and supports database seeding via `backend/app/database/seed.py`.
- **Orchestrator (`backend/etl/run_etl.py`):** Runs the complete pipeline end to end.
- **Batch Scale (`backend/etl/pyspark_processor.py`):** Demonstrates distributed-ready aggregation via PySpark.
- **EDA Generation (`backend/etl/eda_charts.py`):** Outputs 4 Matplotlib visualization charts into `docs/eda_charts/`.

## Verified ETL Summary (`backend/data/etl_summary.json`)
```json
{
  "pipeline_status": "SUCCESS",
  "products": {
    "products_initial": 24,
    "products_cleaned": 24,
    "duplicates_removed": 0
  },
  "sales": {
    "sales_initial": 1660,
    "sales_cleaned": 1642,
    "duplicates_removed": 18,
    "invalid_dates_dropped": 0,
    "null_values_imputed": 12,
    "anomalies_flagged": 13,
    "total_revenue": 40672973.24,
    "total_profit": 13020103.24
  },
  "last_run_utc": "2026-12-08T15:31:08.359191+00:00",
  "output_files": {
    "cleaned_products": "cleaned_products.csv",
    "cleaned_sales": "cleaned_sales.csv",
    "daily_sales_agg": "daily_sales_agg.csv",
    "monthly_sales_agg": "monthly_sales_agg.csv",
    "product_performance": "product_performance.csv",
    "etl_summary": "etl_summary.json"
  }
}
```

## Verified PySpark Batch Report (`backend/data/pyspark_batch_report.json`)
```json
{
  "engine": "Pandas Batch Fallback (ModuleNotFoundError)",
  "records_processed": 1642,
  "execution_time_ms": 24.12,
  "category_analytics": [
    {
      "category": "Electronics",
      "transactions": 281,
      "total_units": 709,
      "total_revenue": 16548574.3,
      "total_profit": 3962074.3,
      "avg_rolling_demand": 2.53
    },
    {
      "category": "Storage",
      "transactions": 267,
      "total_units": 1505,
      "total_revenue": 7516723.54,
      "total_profit": 2515303.54,
      "avg_rolling_demand": 5.64
    },
    {
      "category": "Office Furniture",
      "transactions": 279,
      "total_units": 707,
      "total_revenue": 4648839.67,
      "total_profit": 1685379.67,
      "avg_rolling_demand": 2.53
    },
    {
      "category": "Accessories",
      "transactions": 285,
      "total_units": 1352,
      "total_revenue": 4359290.09,
      "total_profit": 1754140.09,
      "avg_rolling_demand": 4.64
    },
    {
      "category": "Peripherals",
      "transactions": 255,
      "total_units": 1512,
      "total_revenue": 4323111.71,
      "total_profit": 1898211.71,
      "avg_rolling_demand": 5.82
    },
    {
      "category": "Networking",
      "transactions": 275,
      "total_units": 1286,
      "total_revenue": 3276433.93,
      "total_profit": 1204993.93,
      "avg_rolling_demand": 4.6
    }
  ]
}
```
