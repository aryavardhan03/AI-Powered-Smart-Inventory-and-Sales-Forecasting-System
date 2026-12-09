# Member 2 Guide — Devansh (`D3VANSH-K`)
**Role:** Backend & Core REST APIs

## What You Built
- FastAPI app (`backend/app/main.py`), database engine (`db.py`), seeding (`seed.py`)
- SQLAlchemy models (4 tables in `inventory.db`), Pydantic DTOs (`dto.py`)
- JWT & bcrypt authentication (`utils/security.py`, `routers/auth.py`, `services/auth_service.py`)
- Security headers helper (`utils/headers.py`), CRUD & reporting routers (`users.py`, `records.py`, `analytics.py`, `reports.py`)
- API tests (`backend/tests/test_api.py`)

## What to Say in the Live Demo (60 Seconds)
"I built the FastAPI backend and REST API layer. It secures access using bcrypt password hashing and JWT role-based tokens for Admin, Manager, and Staff, manages 4 SQLAlchemy database tables (SQLite locally, PostgreSQL-ready via `DATABASE_URL`), validates all payloads with Pydantic, and exposes interactive Swagger documentation at `/docs`."

## Likely Viva Questions
- **Why FastAPI over Flask?** Automatic OpenAPI/Swagger docs, strong type validation via Pydantic, and clean router/service modularity.
- **How do you move from SQLite to PostgreSQL?** Update `DATABASE_URL` in `.env`—no ORM query changes required.
