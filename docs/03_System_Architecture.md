# 03. System Architecture & End-to-End Workflow

## High-Level Architecture
```
[ React Frontend (Strata UI - Vite / Tailwind v4 / Recharts) ]
                         |
                 Axios REST API (JWT)
                         v
[ Python FastAPI Backend (Routers -> Services -> Schemas) ]
        |                 |                    |
        v                 v                    v
[ SQLite / Postgres ] [ ML Models (.pkl) ] [ Grounded GenAI Service ]
        ^                 ^                    ^
        |                 |                    |
[ ETL Pipeline: Extract -> Transform (Pandas/PySpark) -> Load ]
                         |
                         v
[ AWS Cloud: EC2 + Docker Compose | S3 Datasets/Reports | Lambda | IAM | CloudWatch ]
```

## End-to-End Workflow
1. **Data Ingestion:** Raw product and sales CSVs are uploaded via the UI or loaded from `backend/data/`.
2. **ETL Processing:** `extract.py` reads raw files; `transform.py` cleans nulls, removes duplicates, calculates revenue/profit, and generates daily/monthly aggregates; `pyspark_processor.py` runs batch analytics; `load.py` writes outputs to disk/database.
3. **Storage:** Operational records live in SQLAlchemy-managed tables (`inventory.db` locally or PostgreSQL in production via `DATABASE_URL`).
4. **ML Training & Serving:** `train_model.py` trains and evaluates three Scikit-learn models, exports `.pkl` artifacts and `model_metrics.json`; `ml_service.py` serves live predictions via `/api/ml/*`.
5. **Generative AI Workflow:** `ai_service.py` retrieves live SQL data first, injects it as grounded context into structured prompts, and returns recommendations, reports, or NL query explanations without inventing stock numbers.
6. **Frontend Visualization:** React consumes JSON responses through `api.js` and renders interactive dashboards, tables, forecasts, and reports.
7. **Cloud & Monitoring:** Docker Compose packages both frontend and backend for EC2; S3 stores datasets/reports; Lambda validates uploaded CSVs; CloudWatch monitors logs and resource metrics.
