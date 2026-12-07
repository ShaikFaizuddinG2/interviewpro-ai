from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import (
    EndInterviewRequest,
    InterviewAnswerRequest,
    InterviewSkipRequest,
    InterviewStartRequest,
    NextQuestionRequest,
)
from app.services import interview_service

router = APIRouter(prefix="/api/interview", tags=["Practice Interview"])


@router.post("/start")
async def start_interview(payload: InterviewStartRequest, db: Session = Depends(get_db)):
    try:
        return await interview_service.start_interview(
            db,
            job_role=payload.job_role,
            interview_type=payload.interview_type,
            experience_level=payload.experience_level,
            difficulty=payload.difficulty,
            total_questions=payload.total_questions,
            job_description=payload.job_description,
            technical_subjects=payload.technical_subjects,
            enable_followups=payload.enable_followups,
            resume_id=payload.resume_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/session/{session_id}")
async def get_session(session_id: int, db: Session = Depends(get_db)):
    state = interview_service.get_session_state(db, session_id)
    if not state:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    return state


@router.post("/question")
async def next_question(payload: NextQuestionRequest, db: Session = Depends(get_db)):
    try:
        return await interview_service.generate_next_question(db, payload.session_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/answer")
async def submit_answer(payload: InterviewAnswerRequest, db: Session = Depends(get_db)):
    try:
        return await interview_service.submit_answer(
            db,
            session_id=payload.session_id,
            question_id=payload.question_id,
            answer_text=payload.answer_text,
            time_taken_seconds=payload.time_taken_seconds,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/skip")
async def skip_question(payload: InterviewSkipRequest, db: Session = Depends(get_db)):
    try:
        return interview_service.skip_question(db, payload.session_id, payload.question_id)
    except PermissionError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/end")
async def end_interview(payload: EndInterviewRequest, db: Session = Depends(get_db)):
    try:
        return await interview_service.end_interview(db, payload.session_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/history")
async def interview_history(db: Session = Depends(get_db)):
    return {"interviews": interview_service.get_interview_history(db)}


@router.get("/report/{interview_id}")
async def interview_report(interview_id: int, db: Session = Depends(get_db)):
    report = interview_service.get_interview_report(db, interview_id)
    if not report:
        raise HTTPException(status_code=404, detail="Interview report not found.")
    return report


@router.delete("/{interview_id}")
async def delete_interview(interview_id: int, db: Session = Depends(get_db)):
    deleted = interview_service.delete_interview(db, interview_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    return {"deleted": True, "interview_id": interview_id}
