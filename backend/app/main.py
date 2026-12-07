from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.routes import general, interview, progress, questions, resume, training
from app.services.ibm_watsonx import WatsonxAPIError, WatsonxConfigError
from app.utils.seed import seed_initial_data


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="InterviewPro AI API",
    description="Intelligent Interview Preparation Agent powered by IBM watsonx.ai, FastAPI, SQLAlchemy, and PyMuPDF.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.exception_handler(WatsonxConfigError)
async def watsonx_config_handler(_request: Request, exc: WatsonxConfigError):
    return JSONResponse(
        status_code=503,
        content={
            "detail": str(exc),
            "code": "IBM_NOT_CONFIGURED",
        },
    )


@app.exception_handler(WatsonxAPIError)
async def watsonx_api_handler(_request: Request, exc: WatsonxAPIError):
    return JSONResponse(
        status_code=502,
        content={
            "detail": str(exc),
            "code": "IBM_API_ERROR",
        },
    )


app.include_router(general.router)
app.include_router(training.router)
app.include_router(questions.router)
app.include_router(interview.router)
app.include_router(resume.router)
app.include_router(progress.router)
