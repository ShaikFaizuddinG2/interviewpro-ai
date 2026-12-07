import os
from pathlib import Path
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BACKEND_DIR.parent

# Load backend/.env first, then workspace .env without overriding already-set variables
load_dotenv(BACKEND_DIR / ".env", override=False)
load_dotenv(ROOT_DIR / ".env", override=False)


class Settings:
    @property
    def IBM_API_KEY(self) -> str:
        return os.getenv("IBM_API_KEY", "").strip()

    @property
    def IBM_PROJECT_ID(self) -> str:
        return os.getenv("IBM_PROJECT_ID", "").strip()

    @property
    def IBM_BASE_URL(self) -> str:
        url = os.getenv("IBM_BASE_URL", "https://us-south.ml.cloud.ibm.com").strip()
        return url.rstrip("/") or "https://us-south.ml.cloud.ibm.com"

    @property
    def IBM_MODEL_ID(self) -> str:
        return os.getenv("IBM_MODEL_ID", "ibm/granite-3-8b-instruct").strip() or "ibm/granite-3-8b-instruct"

    @property
    def DATABASE_URL(self) -> str:
        default_db = f"sqlite:///{(BACKEND_DIR / 'interviewpro.db').as_posix()}"
        return os.getenv("DATABASE_URL", default_db).strip() or default_db

    @property
    def CORS_ORIGINS(self) -> list[str]:
        raw = os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173",
        )
        origins = [o.strip() for o in raw.split(",") if o.strip()]
        app_url = os.getenv("APP_URL", "").strip()
        if app_url and app_url not in origins:
            origins.append(app_url)
        return origins

    @property
    def UPLOAD_DIR(self) -> Path:
        upload_dir = BACKEND_DIR / "uploads"
        upload_dir.mkdir(parents=True, exist_ok=True)
        return upload_dir

    MAX_UPLOAD_BYTES: int = 5 * 1024 * 1024  # 5 MB PDF limit


settings = Settings()
