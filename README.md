# Strata — AI-Powered Smart Inventory & Sales Forecasting System

[![Live App](https://img.shields.io/badge/Live_App-strata--dk.duckdns.org-109878?style=flat-square)](https://strata-dk.duckdns.org) [![API Docs](https://img.shields.io/badge/API_Docs-Swagger_UI-0ea5e9?style=flat-square)](https://strata-dk.duckdns.org/docs) [![Release](https://img.shields.io/badge/Release-v1.0.0-111927?style=flat-square)](https://github.com/team-strata09/Strata-AI-Powered-Smart-Inventory-and-Sales-Forecasting-System/releases/tag/v1.0.0) [![CI](https://github.com/team-strata09/Strata-AI-Powered-Smart-Inventory-and-Sales-Forecasting-System/actions/workflows/ci.yml/badge.svg)](https://github.com/team-strata09/Strata-AI-Powered-Smart-Inventory-and-Sales-Forecasting-System/actions/workflows/ci.yml)

A full-stack retail analytics and inventory platform combining role-based CRUD workflows, a Pandas/PySpark ETL pipeline, Scikit-learn predictive models, a grounded business assistant, and Docker/AWS deployment configurations.

## Features

- **Role-Based Access Control:** JWT authentication with `bcrypt` password hashing for `Admin`, `Manager`, and `Staff` accounts.
- **Registration & Approvals:** Account signup flow with admin approval notifications via the approvals bell (`PendingApprovalsBell.jsx`).
- **Inventory & Sales Management:** Product catalog CRUD, stock `IN` / `OUT` / `ADJUSTMENT` audit logs, low-stock alerts, and sales entry.
- **Analytics Dashboard:** Revenue/profit trends, category breakdowns, interactive charts (Recharts), collapsible sidebar, and `Ctrl+K` quick-jump command palette.
- **Data Engineering & ETL:** CSV ingestion, duplicate/null cleaning, revenue/profit derivation, daily/monthly aggregates, Matplotlib EDA charts, and a PySpark batch processor.
- **Machine Learning:** Sales Forecasting (Regression), Demand Classification (High / Medium / Low), and Inventory Anomaly Detection.
- **Generative AI Assistant:** Grounded Q&A, reorder recommendations, and inventory report generation backed by live database queries (with deterministic local fallback when no external LLM key is configured).
- **Cloud & Containerization:** `Dockerfile`s, `docker-compose.yml`, `Caddyfile` HTTPS reverse proxy, and AWS scripts for EC2, S3, IAM least privilege, and Lambda CSV validation.

## Application Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <strong>Login &amp; Self-Service Registration</strong><br/>
      <img src="docs/screenshots/01-login.png" alt="Strata Login Screen" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>Admin Dashboard Overview</strong><br/>
      <img src="docs/screenshots/02-dashboard-admin.png" alt="Strata Admin Dashboard" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>Forecasting &amp; Machine Learning</strong><br/>
      <img src="docs/screenshots/11-forecasting-ml.png" alt="Strata Forecasting and ML" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>Grounded AI Business Assistant</strong><br/>
      <img src="docs/screenshots/12-ai-assistant.png" alt="Strata AI Assistant" width="100%" />
    </td>
  </tr>
</table>

<details>
<summary><strong>View all 10 additional application screens (Role Dashboards, Operations, Analytics, ETL &amp; Reports)</strong></summary>

<br/>

<table>
  <tr>
    <td align="center" width="50%">
      <strong>Manager Dashboard</strong><br/>
      <img src="docs/screenshots/03-manager-dashboard.png" alt="Strata Manager Dashboard" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>Staff Dashboard</strong><br/>
      <img src="docs/screenshots/04-staff-dashboard.png" alt="Strata Staff Dashboard" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>Analytics &amp; PySpark Batch Engine</strong><br/>
      <img src="docs/screenshots/05-analytics.png" alt="Strata Analytics" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>Products Catalog (CRUD)</strong><br/>
      <img src="docs/screenshots/06-products.png" alt="Strata Products Catalog" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>Inventory Stock Movements</strong><br/>
      <img src="docs/screenshots/07-inventory.png" alt="Strata Inventory Management" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>Sales Entry &amp; Live Invoice</strong><br/>
      <img src="docs/screenshots/08-sales-entry.png" alt="Strata Sales Entry" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>Sales History &amp; Spike Flags</strong><br/>
      <img src="docs/screenshots/09-sales-history.png" alt="Strata Sales History" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>Low-Stock Alerts &amp; Reorder</strong><br/>
      <img src="docs/screenshots/10-stock-alerts.png" alt="Strata Stock Alerts" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>CSV / Excel Data Upload (ETL)</strong><br/>
      <img src="docs/screenshots/13-data-upload.png" alt="Strata Data Upload" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>AI Executive Reports &amp; CSV Export</strong><br/>
      <img src="docs/screenshots/14-reports.png" alt="Strata Reports" width="100%" />
    </td>
  </tr>
</table>

</details>

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, Vite, Tailwind CSS v4, React Router, Axios, Recharts, Lucide Icons |
| **Backend** | Python, FastAPI, Uvicorn, SQLAlchemy, Pydantic, `python-jose` (JWT), `bcrypt` |
| **Database** | SQLite (active local/EC2 default) / PostgreSQL via `DATABASE_URL` |
| **Data / ETL** | Pandas, NumPy, PySpark, Matplotlib |
| **ML / AI** | Scikit-learn, Joblib, Grounded LLM service (`ai_service.py`) |
| **DevOps / Cloud** | Docker, Docker Compose, Caddy, AWS EC2, S3, IAM, Lambda, CloudWatch |

## Local Setup

### Backend
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API docs: `http://127.0.0.1:8000/docs`

### Frontend
```powershell
cd frontend
npm install
npm run dev
```
App UI: `http://localhost:5173` *(or run `.\start_app.ps1` from the repo root to launch both servers and `.\stop_app.ps1` to stop them cleanly)*

## Default Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@si.in` | `Smart@123` |
| Manager | `manager@si.in` | `Smart@123` |
| Staff | `staff@si.in` | `Smart@123` |

> Rotate these demo passwords before using the deployment outside classroom evaluation.

## Testing & Build

```powershell
.\backend\venv\Scripts\python.exe backend\tests\test_api.py
cd frontend && npm run build
```

## Team

- **Aryavardhan (`@aryavardhan03`)** — Repository Owner & Frontend UI
- **Devansh (`@D3VANSH-K`)** — Backend, Database, Auth & Core REST APIs
- **Yuvraj (`@yuvrajpinkman`)** — Data Engineering, ETL Pipeline & EDA
- **Akshat (`@Akshat10295`)** — Machine Learning, Generative AI & AWS Deployment

---

## AWS Cloud Deployment

Strata is deployed on AWS Free Tier in **Asia Pacific (Mumbai) `ap-south-1`** using Docker Compose and Caddy.

### Live Endpoints
| Service | URL |
| :--- | :--- |
| **Frontend (React/Vite + Nginx via Caddy)** | `https://strata-dk.duckdns.org` |
| **Backend API Docs (FastAPI Swagger)** | `https://strata-dk.duckdns.org/docs` |

> **Demo Logins:** `admin@si.in`, `manager@si.in`, or `staff@si.in` with password `Smart@123` (change after evaluation).  
> *(Note: If the EC2 instance is stopped to save credits and restarted later without an Elastic IP, the public IPv4 address will change.)*

### Infrastructure Summary
- **Compute:** Amazon EC2 (`strata-app-server`, `t3.micro`, Ubuntu 24.04 LTS, 16 GiB `gp3`, 2 GB swap)
- **Database:** SQLite active on EC2 (configurable to PostgreSQL via `DATABASE_URL`)
- **Reverse Proxy & TLS:** Caddy (`Caddyfile`) serving HTTPS for `strata-dk.duckdns.org`
- **Storage:** Amazon S3 (`strata-inventory-data-dk-2026`) storing raw/cleaned CSV datasets and ETL/PySpark reports
- **Lambda Validator:** `aws/lambda/csv_validator_lambda.py` included as an S3-triggered CSV validation handler/template
- **IAM:** Least-privilege policy (`StrataS3LeastPrivilege`) scoped to the project S3 bucket and CloudWatch log group (`aws/iam_least_privilege_policy.json`)
- **Networking (Security Group):** Inbound TCP ports `22` (SSH — restrict to your own IP), `80` (HTTP), and `443` (HTTPS via Caddy); ports `5173` and `8000` are optional for direct debugging only
- **Monitoring:** Amazon CloudWatch EC2 `CPUUtilization` metrics
- **Containers:** `smart-inventory-api` (Python 3.12 / FastAPI) & `smart-inventory-ui` (Node 26 build / Nginx Alpine)

### Environment Configuration (`.env` on EC2)
```env
VITE_API_URL=https://strata-dk.duckdns.org
CORS_ORIGINS=https://strata-dk.duckdns.org
JWT_SECRET_KEY=<generated-with-openssl-rand-hex-32>
```
*(If testing by raw EC2 IP without the domain, set `VITE_API_URL=http://<EC2_PUBLIC_IP>:8000` and `CORS_ORIGINS=http://<EC2_PUBLIC_IP>,http://<EC2_PUBLIC_IP>:5173`.)*

### Deploy / Rebuild on EC2
```bash
docker compose build --no-cache frontend
docker compose up -d
docker compose ps
```
*(Verify the frontend service key in `docker-compose.yml` matches `frontend` if modified.)*

### Deployment Verification Screenshots

#### 1. Amazon S3 Bucket (Uploaded Datasets)
![S3 Bucket Data](docs/screenshots/17-s3-bucket-data.png)

#### 2. Amazon EC2 Instance Running
![EC2 Instance Running](docs/screenshots/16-ec2-running.png)

#### 3. Amazon CloudWatch CPU Utilization Metrics
![CloudWatch CPU Metrics](docs/screenshots/15-cloudwatch-cpu.png)
