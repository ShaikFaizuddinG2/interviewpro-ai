from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import AskTutorRequest, CustomRoadmapRequest, GenerateTopicRequest, TopicCompleteRequest
from app.services import training_service

router = APIRouter(prefix="/api/training", tags=["Training"])


@router.get("/roles")
async def list_roles(db: Session = Depends(get_db)):
    return {"roles": training_service.get_available_roles(db)}


@router.get("/modules")
async def list_modules(role: Optional[str] = Query(default=None), db: Session = Depends(get_db)):
    return {"modules": training_service.get_modules_for_role(db, role=role)}


@router.post("/custom-role")
async def create_custom_role(payload: CustomRoadmapRequest, db: Session = Depends(get_db)):
    try:
        modules = await training_service.create_custom_role_roadmap(db, payload.role_name)
        return {"role": payload.role_name.strip(), "modules": modules}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/topics")
async def list_topics(
    role: Optional[str] = Query(default=None),
    module_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
):
    return {"topics": training_service.get_topics_list(db, role=role, module_id=module_id)}


@router.get("/topic/{topic_id}")
async def get_topic(topic_id: int, db: Session = Depends(get_db)):
    detail = training_service.get_topic_detail(db, topic_id)
    if not detail:
        raise HTTPException(status_code=404, detail="Training topic not found.")
    return detail


@router.post("/generate")
async def generate_topic(payload: GenerateTopicRequest, db: Session = Depends(get_db)):
    try:
        return await training_service.generate_topic_content(db, payload.topic_id, regenerate=payload.regenerate)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/complete")
async def complete_topic(payload: TopicCompleteRequest, db: Session = Depends(get_db)):
    try:
        return training_service.mark_topic_complete(db, payload.topic_id, completed=payload.completed, notes=payload.notes)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/ask-tutor")
async def ask_tutor(payload: AskTutorRequest, db: Session = Depends(get_db)):
    try:
        return await training_service.ask_ai_tutor(db, payload.topic_id, payload.question)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
