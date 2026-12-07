from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Student
from app.schemas import SettingsUpdateRequest
from app.services.analytics_service import get_dashboard_data
from app.services.ibm_watsonx import watsonx_service

router = APIRouter(prefix="/api", tags=["General & Dashboard"])


@router.get("/health")
async def health_check():
    return {
        "status": "ok",
        "service": "InterviewPro AI FastAPI Backend",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/ibm/status")
async def ibm_status():
    return watsonx_service.status_summary()


@router.post("/ibm/test")
async def ibm_test_connection():
    return await watsonx_service.test_connection()


@router.get("/dashboard")
async def dashboard(db: Session = Depends(get_db)):
    data = get_dashboard_data(db)
    data["ibm_status"] = watsonx_service.status_summary()
    return data


@router.get("/settings")
async def get_settings(db: Session = Depends(get_db)):
    student = db.query(Student).first()
    if not student:
        student = Student()
        db.add(student)
        db.commit()
        db.refresh(student)
    return {
        "profile": {
            "id": student.id,
            "name": student.name,
            "email": student.email,
            "target_role": student.target_role,
            "experience_level": student.experience_level,
            "preferred_difficulty": student.preferred_difficulty,
            "daily_goal_minutes": student.daily_goal_minutes,
            "learning_style": student.learning_style,
            "updated_at": student.updated_at.isoformat() if student.updated_at else None,
        },
        "ibm_status": watsonx_service.status_summary(),
        "app_info": {
            "name": "InterviewPro AI",
            "version": "1.0.0",
            "backend": "FastAPI + SQLAlchemy + SQLite + PyMuPDF",
            "ai_provider": "IBM watsonx.ai",
        },
    }


@router.put("/settings")
async def update_settings(payload: SettingsUpdateRequest, db: Session = Depends(get_db)):
    student = db.query(Student).first()
    if not student:
        student = Student()
        db.add(student)
    student.name = payload.name.strip()
    student.email = payload.email.strip()
    student.target_role = payload.target_role.strip()
    student.experience_level = payload.experience_level.strip()
    student.preferred_difficulty = payload.preferred_difficulty.strip()
    student.daily_goal_minutes = payload.daily_goal_minutes
    student.learning_style = payload.learning_style.strip()
    db.commit()
    db.refresh(student)
    return {"message": "Profile and learning preferences saved.", "profile": {
        "id": student.id,
        "name": student.name,
        "email": student.email,
        "target_role": student.target_role,
        "experience_level": student.experience_level,
        "preferred_difficulty": student.preferred_difficulty,
        "daily_goal_minutes": student.daily_goal_minutes,
        "learning_style": student.learning_style,
    }}
