# 01. Project Proposal — Strata

## Project Name
**Strata — AI-Powered Smart Inventory & Sales Forecasting System** (Group Project 2 — Retail / Business Analytics)

## Problem Statement
Retail businesses that track stock and sales manually struggle with overstocking, sudden stockouts, poor demand forecasting, difficulty identifying fast-moving SKUs, and slow manual reporting.

## Objectives
1. Centralize product, inventory movement, and sales transaction management with role-based access control.
2. Automate CSV ingestion, data cleaning, revenue/profit calculation, and aggregation via a Pandas + PySpark ETL pipeline.
3. Train and serve three machine learning components: sales forecasting (regression), demand classification, and anomaly detection.
4. Provide grounded Generative AI capabilities (Business Assistant, Report Generator, and Natural Language Analytics) backed by live database queries.
5. Package and deploy the application using Docker and AWS (EC2, S3, IAM, CloudWatch, Lambda).

## Scope & Target Users
- **Admin (`admin@si.in`):** Full system control, product CRUD, inventory adjustments, ML/AI tools, data uploads, and reports.
- **Manager (`manager@si.in`):** Operational oversight, analytics, forecasting, stock alerts, and executive reporting.
- **Staff (`staff@si.in`):** Day-to-day sales entry, inventory lookups, and stock status viewing.

## Technology Stack
| Layer | Technology |
| :--- | :--- |
| Frontend | React.js, Vite, Tailwind CSS v4, React Router, Axios, Recharts, Lucide Icons |
| Backend | Python, FastAPI, Uvicorn, Pydantic, SQLAlchemy, JWT (`python-jose`), `bcrypt` |
| Database | SQLite (`backend/inventory.db` local) / PostgreSQL via `DATABASE_URL` (production) |
| Data Engineering | Pandas, NumPy, PySpark (`pyspark_processor.py`), Matplotlib (EDA charts) |
| Machine Learning | Scikit-learn, Joblib (`.pkl` serialized models) |
| Generative AI | Grounded LLM service (`ai_service.py`) with prompt engineering & safe NL analytics |
| Cloud & DevOps | Docker, Docker Compose, AWS EC2, S3, IAM, CloudWatch, Lambda, Git & GitHub |

## Team Roles
- **Aryavardhan (`aryavardhan03`):** Repository Owner & Frontend UI
- **Devansh (`D3VANSH-K`):** Backend & Core REST APIs
- **Yuvraj (`yuvrajpinkman`):** Data Engineering & ETL Pipeline
- **Akshat (`Akshat10295`):** AI/ML & AWS Cloud Deployment
