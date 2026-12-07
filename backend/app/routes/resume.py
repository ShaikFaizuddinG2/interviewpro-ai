from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import ResumeAnalyzeRequest
from app.services import resume_service

router = APIRouter(prefix="/api/resume", tags=["Resume Analyzer"])


@router.post("/upload")
async def upload_resume(
    file: UploadFile = File(...),
    target_role: str = Form(default="AI/ML Engineer"),
    db: Session = Depends(get_db),
):
    try:
        return await resume_service.upload_resume_pdf(db, file, target_role=target_role)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/analyze")
async def analyze_resume(payload: ResumeAnalyzeRequest, db: Session = Depends(get_db)):
    try:
        return await resume_service.analyze_resume(db, payload.resume_id, payload.target_role)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/history")
async def resume_history(db: Session = Depends(get_db)):
    return {"resumes": resume_service.get_resume_history(db)}
