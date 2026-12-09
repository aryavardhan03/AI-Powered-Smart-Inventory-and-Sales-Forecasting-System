import os
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
ROOT_DIR = os.path.abspath(os.path.join(BACKEND_DIR, ".."))
load_dotenv(os.path.join(ROOT_DIR, ".env"))

raw_db_url = os.getenv("DATABASE_URL", "sqlite:///./inventory.db").strip()
if raw_db_url.startswith("sqlite:///./"):
    db_filename = raw_db_url.replace("sqlite:///./", "")
    DATABASE_URL = f"sqlite:///{os.path.join(BACKEND_DIR, db_filename)}"
else:
    DATABASE_URL = raw_db_url

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()