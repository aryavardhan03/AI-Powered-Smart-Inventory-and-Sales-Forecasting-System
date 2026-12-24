from app.utils.headers import SecurityHeadersMiddleware
import os
import sys
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app.database.db import Base, SessionLocal, engine
from app.database.seed import seed_initial_data
from app.routers import ai, analytics, auth, datasets, ml, records, reports, users

_shutdown_requested = False


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="AI-Powered Smart Inventory & Sales Forecasting System",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(SecurityHeadersMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(datasets.router)
app.include_router(users.router)
app.include_router(records.router)
app.include_router(analytics.router)
app.include_router(ml.router)
app.include_router(ai.router)
app.include_router(reports.router)


@app.get("/api/health")
def health_check():
    return {"status": "healthy", "service": "smart-inventory-api", "shutdown": _shutdown_requested}


@app.post("/api/system/shutdown")
def trigger_shutdown():
    global _shutdown_requested
    _shutdown_requested = True
    return {"shutdown": True}