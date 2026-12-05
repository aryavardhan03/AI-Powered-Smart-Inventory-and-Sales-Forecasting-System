# 02. Software Requirement Specification (SRS)

## Functional Requirements
- **Authentication & Authorization:** JWT login, bcrypt password hashing, role-based access (`admin`, `manager`, `staff`).
- **Product Management:** Add, edit, delete, search, and categorize products with purchase/selling prices and minimum stock thresholds.
- **Inventory Management:** Stock IN, OUT, and ADJUSTMENT tracking with movement history and low-stock alerts.
- **Sales Management:** Record sales transactions, auto-deduct stock, view sales history, and track anomalies.
- **Dashboards & Analytics:** KPI cards, revenue/profit trends, top products, category breakdown, and interactive charts.
- **ETL & Data Upload:** Upload raw CSV files, validate/clean data, remove duplicates, compute aggregates, and run PySpark batch reports.
- **Machine Learning:** 7/30-day sales forecast regression, demand tier classification, and anomaly detection.
- **Generative AI:** Natural-language business assistant, automated executive reports, and grounded NL-to-analytics queries.
- **UI Productivity:** Responsive layout, collapsible floating sidebar, `Ctrl+K` Command Palette, error boundary, and toast notifications.

## Non-Functional Requirements
- **Security:** JWT expiration (`exp`), bcrypt hashing, least-privilege IAM policy, CORS restriction in production, and security headers middleware (`backend/app/utils/headers.py`).
- **Reliability:** Graceful fallback when optional external services (LLM API, PySpark) are unavailable locally.
- **Portability:** Zero-config local run (`start_app.ps1` / `stop_app.ps1`) and containerized deployment (`docker-compose.yml`).
- **Maintainability:** Modular FastAPI router/service architecture and reusable React components.

## System Requirements
- **Local Development:** Windows/Linux/macOS, Python 3.11+, Node.js 18+, 8 GB RAM recommended.
- **Cloud Deployment:** AWS EC2 (`t3.small` recommended for build + ML models), Docker & Docker Compose, S3 bucket, IAM role/user, CloudWatch monitoring.
