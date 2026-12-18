# Member 4 Guide — Akshat (`Akshat10295`)
**Role:** AI / Machine Learning & AWS Cloud Deployment

## What You Built
- 3 Scikit-learn ML models (`train_model.py`, `predict.py`, `sales_forecast_model.pkl`, `demand_classifier_model.pkl`, `anomaly_detector_model.pkl`, `model_metrics.json`)
- ML & AI FastAPI integration (`routers/ml.py`, `services/ml_service.py`, `routers/ai.py`, `services/ai_service.py`)
- Docker & AWS assets (`docker-compose.yml`, both `Dockerfile`s, `aws/ec2_deploy.sh`, `aws/s3_sync.py`, `aws/iam_least_privilege_policy.json`, `aws/lambda/csv_validator_lambda.py`)

## What to Say in the Live Demo (60 Seconds)
"I implemented the ML models, Generative AI layer, and cloud deployment setup. We trained three models—sales forecasting, demand classification, and anomaly detection—exposed live through FastAPI. Our AI assistant grounds every answer in real database queries before generating recommendations or reports. For deployment, everything is containerized with Docker Compose and wired for AWS EC2, S3, IAM least privilege, Lambda CSV validation, and CloudWatch monitoring."

## Likely Viva Questions
- **How do you prevent AI hallucinations?** `ai_service.py` fetches real database numbers first and injects them into the prompt context.
- **Why IAM least privilege?** So the app/S3 sync script only accesses its own bucket instead of full AWS admin rights.
