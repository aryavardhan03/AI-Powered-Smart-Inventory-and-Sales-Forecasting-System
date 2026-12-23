FROM python:3.12-slim

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && pip install --no-cache-dir -r requirements.txt

COPY . .
RUN python etl/run_etl.py && python ml_models/train_model.py

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

# Package metadata for GitHub Container Registry (GHCR)
LABEL org.opencontainers.image.title="Strata API (Backend)"
LABEL org.opencontainers.image.description="FastAPI backend with JWT RBAC, Pandas/PySpark ETL, Scikit-learn ML, and grounded AI assistant"
LABEL org.opencontainers.image.source="https://github.com/team-strata09/AI-Powered-Smart-Inventory-and-Sales-Forecasting-System"
LABEL org.opencontainers.image.url="https://strata-dk.duckdns.org"
LABEL org.opencontainers.image.documentation="https://strata-dk.duckdns.org/docs"
LABEL org.opencontainers.image.version="1.0.0"
LABEL org.opencontainers.image.licenses="MIT"
