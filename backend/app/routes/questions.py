from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import GenerateQuestionBankRequest, QuestionCompleteRequest, QuestionFavoriteRequest
from app.services import question_bank_service

router = APIRouter(prefix="/api/questions", tags=["Question Bank"])


@router.get("")
async def list_questions(
    search: Optional[str] = Query(default=None),
    subject: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    difficulty: Optional[str] = Query(default=None),
    favorites_only: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    return question_bank_service.list_questions(
        db,
        search=search,
        subject=subject,
        category=category,
        difficulty=difficulty,
        favorites_only=favorites_only,
    )


@router.get("/{question_id}")
async def get_question(question_id: int, db: Session = Depends(get_db)):
    q = question_bank_service.get_question(db, question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")
    return q


@router.post("/generate")
async def generate_questions(payload: GenerateQuestionBankRequest, db: Session = Depends(get_db)):
    try:
        created = await question_bank_service.generate_questions(
            db,
            subject=payload.subject,
            category=payload.category,
            difficulty=payload.difficulty,
            count=payload.count,
            focus_topic=payload.focus_topic,
        )
        return {"created_count": len(created), "questions": created}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/favorite")
async def toggle_favorite(payload: QuestionFavoriteRequest, db: Session = Depends(get_db)):
    try:
        return question_bank_service.toggle_favorite(db, payload.question_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/complete")
async def toggle_completed(payload: QuestionCompleteRequest, db: Session = Depends(get_db)):
    try:
        return question_bank_service.toggle_completed(db, payload.question_id, completed=payload.completed)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
