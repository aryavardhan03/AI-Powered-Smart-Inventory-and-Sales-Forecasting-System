# 12. Live Demo Checklist & Speaker Guide — Strata

## Live Environment & Credentials

- **Production Web App:** https://strata-dk.duckdns.org
- **API Docs (Swagger UI):** https://strata-dk.duckdns.org/docs
- **Local Backup URL:** http://localhost:5173 (run `.\start_app.ps1` / `.\stop_app.ps1`)
- **Repository:** https://github.com/team-strata09/Strata-AI-Powered-Smart-Inventory-and-Sales-Forecasting-System

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@si.in` | `Smart@123` | Full access (CRUD, delete, user access & signup approvals) |
| **Manager** | `manager@si.in` | `Smart@123` | Catalog & inventory edits (no Admin deletes) |
| **Staff** | `staff@si.in` | `Smart@123` | Read access & sales entry |

> Rotate these demo passwords before using the deployment outside classroom evaluation.

## Important Live-Demo Notes (Be Transparent with Evaluators)

- **PySpark vs. Pandas Fallback (Item #8):** `backend/etl/pyspark_processor.py` executes `SparkSession.builder.master("local[*]")` whenever Apache PySpark and Java are installed. The saved snapshot `backend/data/pyspark_batch_report.json` currently records `"engine": "Pandas Batch Fallback (ModuleNotFoundError)"` (`1,642` rows in `24.12 ms`) because the generation environment lacked a local PySpark runtime. Explain both the PySpark window function logic (`Window.partitionBy("sku").orderBy("sale_date").rowsBetween(-6, 0)`) and the graceful Pandas fallback.
- **Live LLM vs. Grounded Fallback (Items #12–14):** `backend/app/services/ai_service.py` calls Google Gemini (`gemini-2.5-flash` via `google-genai`) when `LLM_API_KEY` is configured in `.env`. When no external API key is set (or a placeholder is left), it returns deterministic, database-grounded responses along with `responsible_ai_notice`, ensuring inventory numbers are never hallucinated.
- **ETL & ML Verified Totals:** `1,660` raw sales rows -> `1,642` clean rows (`18` duplicates removed, `12` nulls imputed, `13` anomalies flagged), `₹40,672,973.24` total revenue, `₹13,020,103.24` profit. Regression selected **Linear Regression** (`MAE: 1.994`, `RMSE: 3.031`, `R2: 0.3915`); Demand Classification compared **Decision Tree** (`Accuracy: 1.0`) and **KNN** (`Accuracy: 0.9726`).
- **Hidden Team Credits (Item #19):** Click the subtle **`Strata v1.0`** button at the bottom of the sidebar (`Layout.jsx`).

## Speaker Assignments (All 19 Checklist Items)

| # | Demo Item | Lead Speaker | Action / Talking Point |
| :-: | :--- | :--- | :--- |
| 1 | Login to the application | **Aryavardhan** (`@aryavardhan03`) | Open `https://strata-dk.duckdns.org`, show the Strata login screen, and sign in with `admin@si.in` / `Smart@123`. |
| 2 | Demonstrate role-based access | **Devansh** (`@D3VANSH-K`) | Show the `Admin` badge, mention signup + `PendingApprovalsBell`, then briefly test `manager@si.in` and `staff@si.in` (`403 Forbidden` on Staff delete). |
| 3 | Perform CRUD operations | **Devansh** (`@D3VANSH-K`) | Open **Products** to add/edit/delete a test SKU, then show **Inventory** (`IN` / `OUT` / `ADJUSTMENT` audit log). |
| 4 | Show the React dashboard | **Aryavardhan** (`@aryavardhan03`) | Open **Dashboard** (`/`), highlight KPI cards, Recharts trends, collapsible sidebar, and `Ctrl+K` quick-jump command palette. |
| 5 | Upload CSV data | **Yuvraj** (`@yuvrajpinkman`) | Open **Data Upload** and walk through importing a sample CSV/Excel file matching backend schema headers. |
| 6 | Show ETL data processing | **Yuvraj** (`@yuvrajpinkman`) | Explain Extract -> Transform -> Load (`backend/etl/extract.py`, `transform.py`, `load.py`, `run_etl.py`) and `etl_summary.json`. |
| 7 | Show Pandas data cleaning | **Yuvraj** (`@yuvrajpinkman`) | Highlight deduplication (`1,660 -> 1,642`), null imputation (`12`), derived revenue/profit columns, and daily/monthly aggregates. |
| 8 | Demonstrate PySpark processing | **Yuvraj** (`@yuvrajpinkman`) | Show `backend/etl/pyspark_processor.py` (7-row rolling window) and clearly note that `pyspark_batch_report.json` currently reflects the **Pandas Batch Fallback** when PySpark/JDK is absent. |
| 9 | Show the trained ML model | **Akshat** (`@Akshat10295`) | Show `backend/ml_models/` (`sales_forecast_model.pkl`, `demand_classifier_model.pkl`, `anomaly_detector_model.pkl`) and `train_model.py`. |
| 10 | Perform an ML prediction live | **Akshat** (`@Akshat10295`) | Open **Forecasting** on `https://strata-dk.duckdns.org`, pick a SKU + horizon + promotion flag, run forecast and demand classification live. |
| 11 | Show model evaluation metrics | **Akshat** (`@Akshat10295`) | Show `model_metrics.json` / UI metric cards: Regression (MAE, MSE, RMSE, R2), Classification (Accuracy, Precision, Recall, F1, Confusion Matrix), and anomaly flags. |
| 12 | Demonstrate AI Chat Assistant | **Akshat** (`@Akshat10295`) | Open **AI Assistant** and ask `"Which products should I reorder this week?"` — clarify live Gemini (`LLM_API_KEY`) vs. deterministic DB-grounded fallback. |
| 13 | Generate an AI report | **Akshat** (`@Akshat10295`) | Open **Reports**, generate a live low-stock or inventory health summary, and export CSV. |
| 14 | Demonstrate AI content generation | **Akshat** (`@Akshat10295`) | Highlight actionable reorder recommendations, NL-to-SQL output, and `responsible_ai_notice` (no hallucinated values). |
| 15 | Show AWS deployment | **Akshat** (`@Akshat10295`) | Show `https://strata-dk.duckdns.org`, `https://strata-dk.duckdns.org/docs`, `docker-compose.yml`, `Caddyfile`, and `docs/screenshots/16-ec2-running.png`. |
| 16 | Show S3 storage | **Akshat** (`@Akshat10295`) | Show `aws/s3_sync.py`, `aws/lambda/csv_validator_lambda.py`, and `docs/screenshots/17-s3-bucket-data.png` (`strata-inventory-data-dk-2026`). |
| 17 | Show CloudWatch monitoring | **Akshat** (`@Akshat10295`) | Show `aws/iam_least_privilege_policy.json` (`StrataS3LeastPrivilege`) and `docs/screenshots/15-cloudwatch-cpu.png`. |
| 18 | Explain the architecture | **Aryavardhan** & **Devansh** | Walk through `docs/03_System_Architecture.md` (React/Vite/Nginx -> Caddy HTTPS -> FastAPI -> SQLite/Postgres + ETL/PySpark + ML/GenAI -> AWS EC2/S3/CloudWatch) and the GitHub Actions CI + GHCR workflows. |
| 19 | Explain each group member's contribution | **All 4 Members** | Click **`Strata v1.0`** in the sidebar footer, then briefly summarize each role using `docs/member_guides/` and the 4 GitHub feature branches. |
