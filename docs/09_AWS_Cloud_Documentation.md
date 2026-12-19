# 09. AWS Cloud Documentation

## AWS Services & Repository Artifacts
- **EC2 (`aws/ec2_deploy.sh`):** Hosts the containerized React frontend and FastAPI backend.
- **Docker (`docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`):** Packages services for repeatable builds.
- **S3 (`aws/s3_sync.py`):** Stores CSV datasets, backups, and generated reports.
- **IAM (`aws/iam_least_privilege_policy.json`):** Restricts application access using least-privilege permissions.
- **Lambda (`aws/lambda/csv_validator_lambda.py`):** Validates uploaded CSV files triggered from S3.
- **CloudWatch:** Monitors EC2/container logs, CPU utilization, and application errors.

## Security & Cost Controls
- Restrict EC2 Security Group SSH (`22`) to administrator IP only.
- Use a 64-character `JWT_SECRET_KEY` and explicit CORS `allow_origins` in production.
- Register `SecurityHeadersMiddleware` (`backend/app/utils/headers.py`) in `backend/app/main.py`.
- Enable AWS Billing Alerts / Budgets and stop idle EC2 instances after live demonstrations.

## Live Deployment Screenshots (Insert After EC2/S3 Launch)
- [ ] Running EC2 Instance screenshot
- [ ] S3 Bucket with synced CSVs/reports screenshot
- [ ] CloudWatch Logs / Metrics screenshot
