import json
import os
import time
import pandas as pd

DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "data"))


def run_pyspark_batch_analytics() -> dict:
    sales_path = os.path.join(DATA_DIR, "cleaned_sales.csv")
    output_json = os.path.join(DATA_DIR, "pyspark_batch_report.json")
    start = time.perf_counter()
    try:
        from pyspark.sql import SparkSession
        from pyspark.sql import functions as F
        from pyspark.sql.window import Window

        spark = SparkSession.builder.appName("SmartInventoryBatch").master("local[*]").config("spark.ui.enabled", "false").getOrCreate()
        spark.sparkContext.setLogLevel("ERROR")
        sdf = spark.read.csv(sales_path, header=True, inferSchema=True)
        sku_window = Window.partitionBy("sku").orderBy("sale_date").rowsBetween(-6, 0)
        enriched = sdf.withColumn("rolling_7_qty", F.round(F.avg("quantity").over(sku_window), 2))
        cat_summary = enriched.groupBy("category").agg(
            F.count("transaction_id").alias("transactions"),
            F.sum("quantity").alias("total_units"),
            F.round(F.sum("revenue"), 2).alias("total_revenue"),
            F.round(F.sum("profit"), 2).alias("total_profit"),
            F.round(F.avg("rolling_7_qty"), 2).alias("avg_rolling_demand"),
        ).orderBy(F.desc("total_revenue"))
        rows = [row.asDict() for row in cat_summary.collect()]
        total_records = sdf.count()
        spark.stop()
        engine_used = "Apache PySpark (SparkSession local[*])"
    except Exception as exc:
        df = pd.read_csv(sales_path).sort_values(["sku", "sale_date"])
        df["rolling_7_qty"] = df.groupby("sku")["quantity"].transform(lambda s: s.rolling(7, min_periods=1).mean())
        grouped = df.groupby("category", as_index=False).agg(
            transactions=("transaction_id", "count"), total_units=("quantity", "sum"),
            total_revenue=("revenue", "sum"), total_profit=("profit", "sum"), avg_rolling_demand=("rolling_7_qty", "mean"),
        ).sort_values("total_revenue", ascending=False)
        for col in ("total_revenue", "total_profit", "avg_rolling_demand"):
            grouped[col] = grouped[col].round(2)
        rows = grouped.to_dict(orient="records")
        total_records = int(len(df))
        engine_used = f"Pandas Batch Fallback ({type(exc).__name__})"

    report = {
        "engine": engine_used,
        "records_processed": total_records,
        "execution_time_ms": round((time.perf_counter() - start) * 1000, 2),
        "category_analytics": rows,
    }
    with open(output_json, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    return report


if __name__ == "__main__":
    rep = run_pyspark_batch_analytics()
    print("=== PYSPARK BATCH REPORT ===")
    print(f"Engine: {rep['engine']} | Records: {rep['records_processed']} | Time: {rep['execution_time_ms']} ms")