# Member 3 Guide — Yuvraj (`yuvrajpinkman`)
**Role:** Data Engineering & ETL Pipeline

## What You Built
- Synthetic retail dataset generator (`backend/etl/generate_dataset.py`)
- ETL scripts (`extract.py`, `transform.py`, `load.py`, `run_etl.py`)
- Batch processing (`pyspark_processor.py`) and EDA charts (`eda_charts.py` -> 4 PNGs in `docs/eda_charts/`)
- Processed datasets in `backend/data/` (1660 raw -> 1642 clean sales rows)

## What to Say in the Live Demo (60 Seconds)
"I built the end-to-end ETL pipeline. It extracts raw product and sales CSVs (1660 sales rows), cleans missing values and duplicates using Pandas to produce 1642 validated records, computes revenue and profit, builds daily and monthly aggregates, generates 4 EDA charts, and includes a PySpark processor (`pyspark_processor.py`) showing how the pipeline scales to big data."

## Likely Viva Questions
- **What happens during Transform?** Duplicate removal, null handling, type normalization, revenue/profit calculation, and aggregation.
- **Why include PySpark?** To show distributed-ready batch aggregation beyond single-machine Pandas memory.
