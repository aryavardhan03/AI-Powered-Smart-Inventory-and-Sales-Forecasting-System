# 12. Complete Explanation & 19-Point Live Demo Guide — Strata

## Plain-English Project Overview (Start Here)
**Strata** helps a retail shop stop guessing what to buy and when to restock. Instead of messy spreadsheets, it gives the store:
1. **A live control center (React UI):** Track products, stock levels, daily sales, and trends in a clean dark-graphite dashboard.
2. **A secure engine (FastAPI + SQLite/Postgres):** Handles logins (`Admin`, `Manager`, `Staff`), saves every change safely, and connects all modules.
3. **A data cleaner (Pandas + PySpark ETL):** Takes 1660 raw sales rows, removes duplicates/errors, outputs 1642 clean rows, and calculates revenue, profit, and trends.
4. **A fortune teller & guard (Machine Learning):** Predicts future sales, classifies product demand, and flags unusual spikes/anomalies.
5. **A smart assistant (Generative AI):** Reads real database numbers and answers business questions or writes reports without making up data.
6. **Cloud readiness (Docker + AWS):** Packaged to run reliably on AWS EC2 with S3 file storage, Lambda CSV checks, IAM security, and CloudWatch monitoring.

## Step-by-Step Live Demo Script (All 19 Checklist Items)
1. **Login to the application:** Open the app, show the clean **Strata** login screen, sign in with `admin@si.in` / `Smart@123`.
2. **Demonstrate role-based access:** Point out the `Admin` badge; optionally sign out and show `Manager` (`manager@si.in`) or `Staff` (`staff@si.in`).
3. **Perform CRUD operations:** Open **Products** (add/edit a SKU), then **Inventory** (record a stock adjustment).
4. **Show the React dashboard:** Open **Dashboard**, highlight KPI cards, sales charts, collapsible sidebar, and `Ctrl+K` Quick-Jump.
5. **Upload CSV data:** Open **Data Upload** and walk through importing a sales/product CSV.
6. **Show ETL data processing:** Explain Extract -> Transform -> Load using `backend/etl/run_etl.py` and `etl_summary.json`.
7. **Show Pandas data cleaning:** Mention duplicate removal, null handling, and revenue/profit calculation (1660 raw -> 1642 clean sales rows).
8. **Demonstrate PySpark processing:** Show `backend/etl/pyspark_processor.py` and `pyspark_batch_report.json`.
9. **Show the trained ML model:** Open `backend/ml_models/` (`sales_forecast_model.pkl`, `demand_classifier_model.pkl`, `anomaly_detector_model.pkl`).
10. **Perform an ML prediction live:** Go to **Forecasting**, select a product, and run a forecast prediction.
11. **Show model evaluation metrics:** Open `model_metrics.json` (or metrics cards on **Forecasting**).
12. **Demonstrate AI Chat Assistant:** Open **AI Assistant** and ask *"Which products should I reorder this week?"*.
13. **Generate an AI report:** Open **Reports** and generate a live executive/inventory summary.
14. **Demonstrate AI content generation:** Highlight the actionable reorder/business recommendations produced by the assistant.
15. **Show AWS deployment:** Show `docker-compose.yml`, `aws/ec2_deploy.sh`, and the live EC2 instance (if deployed).
16. **Show S3 storage:** Show `aws/s3_sync.py` and the S3 bucket holding datasets/reports.
17. **Show CloudWatch monitoring:** Show CloudWatch logs/metrics for EC2 or Lambda.
18. **Explain the architecture:** Walk through `docs/03_System_Architecture.md` (React -> FastAPI -> DB / ML / AI <- ETL -> AWS).
19. **Explain each group member's contribution:** Click the subtle **`Strata v1.0`** link at the bottom of the sidebar and let each member briefly explain their section using their guide in `docs/member_guides/`.
