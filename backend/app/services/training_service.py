import json
from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy.orm import Session, joinedload

from app.models import Student, TopicProgress, TrainingModule, TrainingTopic
from app.services.ibm_watsonx import watsonx_service

PRESET_ROLES = [
    "Python Developer",
    "AI/ML Engineer",
    "Data Analyst",
    "Full Stack Developer",
    "Software Developer",
    "Java Developer",
]


def _get_student(db: Session) -> Student:
    student = db.query(Student).first()
    if not student:
        student = Student()
        db.add(student)
        db.commit()
        db.refresh(student)
    return student


def get_available_roles(db: Session) -> list[str]:
    db_roles = [r[0] for r in db.query(TrainingModule.role).distinct().all()]
    merged = list(PRESET_ROLES)
    for role in db_roles:
        if role not in merged:
            merged.append(role)
    return merged


def get_modules_for_role(db: Session, role: Optional[str] = None) -> list[dict[str, Any]]:
    student = _get_student(db)
    query = db.query(TrainingModule).options(joinedload(TrainingModule.topics))
    if role:
        query = query.filter(TrainingModule.role == role)
    modules = query.order_by(TrainingModule.role, TrainingModule.order_index).all()

    progress_rows = db.query(TopicProgress).filter(TopicProgress.student_id == student.id).all()
    progress_map = {p.topic_id: p for p in progress_rows}

    result = []
    for mod in modules:
        topics_out = []
        completed_count = 0
        for t in sorted(mod.topics, key=lambda x: x.order_index):
            prog = progress_map.get(t.id)
            is_completed = bool(prog and prog.completed)
            if is_completed:
                completed_count += 1
            topics_out.append(
                {
                    "id": t.id,
                    "module_id": t.module_id,
                    "title": t.title,
                    "summary": t.summary,
                    "order_index": t.order_index,
                    "estimated_minutes": t.estimated_minutes,
                    "has_content": bool(t.content_json),
                    "is_ai_generated": t.is_ai_generated,
                    "completed": is_completed,
                    "completed_at": prog.completed_at.isoformat() if prog and prog.completed_at else None,
                }
            )
        total = len(topics_out)
        result.append(
            {
                "id": mod.id,
                "role": mod.role,
                "title": mod.title,
                "description": mod.description,
                "order_index": mod.order_index,
                "total_topics": total,
                "completed_topics": completed_count,
                "completion_pct": round((completed_count / total) * 100, 1) if total else 0.0,
                "topics": topics_out,
            }
        )
    return result


def get_topics_list(db: Session, role: Optional[str] = None, module_id: Optional[int] = None) -> list[dict[str, Any]]:
    student = _get_student(db)
    query = db.query(TrainingTopic).join(TrainingModule)
    if role:
        query = query.filter(TrainingModule.role == role)
    if module_id:
        query = query.filter(TrainingTopic.module_id == module_id)
    topics = query.order_by(TrainingModule.order_index, TrainingTopic.order_index).all()
    progress_map = {
        p.topic_id: p for p in db.query(TopicProgress).filter(TopicProgress.student_id == student.id).all()
    }
    return [
        {
            "id": t.id,
            "module_id": t.module_id,
            "module_title": t.module.title,
            "role": t.module.role,
            "title": t.title,
            "summary": t.summary,
            "order_index": t.order_index,
            "estimated_minutes": t.estimated_minutes,
            "has_content": bool(t.content_json),
            "completed": bool(progress_map.get(t.id) and progress_map[t.id].completed),
        }
        for t in topics
    ]


def get_topic_detail(db: Session, topic_id: int) -> Optional[dict[str, Any]]:
    student = _get_student(db)
    topic = db.query(TrainingTopic).options(joinedload(TrainingTopic.module)).filter(TrainingTopic.id == topic_id).first()
    if not topic:
        return None

    role_topics = (
        db.query(TrainingTopic)
        .join(TrainingModule)
        .filter(TrainingModule.role == topic.module.role)
        .order_by(TrainingModule.order_index, TrainingTopic.order_index)
        .all()
    )
    ids = [t.id for t in role_topics]
    idx = ids.index(topic.id) if topic.id in ids else -1
    prev_topic_id = ids[idx - 1] if idx > 0 else None
    next_topic_id = ids[idx + 1] if idx != -1 and idx < len(ids) - 1 else None

    prog = (
        db.query(TopicProgress)
        .filter(TopicProgress.student_id == student.id, TopicProgress.topic_id == topic.id)
        .first()
    )

    content = None
    if topic.content_json:
        try:
            content = json.loads(topic.content_json)
        except json.JSONDecodeError:
            content = None

    return {
        "id": topic.id,
        "module_id": topic.module_id,
        "module_title": topic.module.title,
        "role": topic.module.role,
        "title": topic.title,
        "summary": topic.summary,
        "order_index": topic.order_index,
        "estimated_minutes": topic.estimated_minutes,
        "is_ai_generated": topic.is_ai_generated,
        "completed": bool(prog and prog.completed),
        "completed_at": prog.completed_at.isoformat() if prog and prog.completed_at else None,
        "notes": prog.notes if prog else None,
        "prev_topic_id": prev_topic_id,
        "next_topic_id": next_topic_id,
        "content": content,
    }


async def generate_topic_content(db: Session, topic_id: int, regenerate: bool = False) -> dict[str, Any]:
    topic = db.query(TrainingTopic).options(joinedload(TrainingTopic.module)).filter(TrainingTopic.id == topic_id).first()
    if not topic:
        raise ValueError("Topic not found.")

    if topic.content_json and not regenerate:
        return get_topic_detail(db, topic_id)  # type: ignore[return-value]

    system_prompt = (
        "You are an expert technical interview educator and senior software engineer. "
        "Generate comprehensive, accurate, interview-ready study material for the requested topic. "
        "Return a JSON object with these exact keys:\n"
        '{\n'
        '  "introduction": "string",\n'
        '  "concept_explanation": "string (detailed multi-paragraph explanation)",\n'
        '  "important_definitions": [{"term": "string", "definition": "string"}],\n'
        '  "key_points": ["string"],\n'
        '  "practical_examples": [{"title": "string", "scenario": "string", "takeaway": "string"}],\n'
        '  "code_examples": [{"title": "string", "language": "string", "code": "string", "explanation": "string"}],\n'
        '  "faq": [{"question": "string", "example_answer": "string"}],\n'
        '  "common_mistakes": ["string"],\n'
        '  "quick_revision_notes": ["string"]\n'
        '}'
    )
    user_prompt = (
        f"Target Job Role: {topic.module.role}\n"
        f"Module: {topic.module.title}\n"
        f"Topic: {topic.title}\n"
        f"Topic Summary: {topic.summary}\n\n"
        "Provide thorough, clear explanations, realistic practical and code examples (if applicable, otherwise conceptual pseudocode/diagrams in code block), "
        "3-5 frequently asked interview questions with strong model answers, common candidate mistakes, and concise revision bullet points."
    )

    data = await watsonx_service.chat_json(system_prompt, user_prompt, temperature=0.25, max_tokens=2800)
    if not isinstance(data, dict):
        raise ValueError("Unexpected AI payload format for topic content.")

    topic.content_json = json.dumps(data)
    topic.is_ai_generated = True
    db.commit()
    db.refresh(topic)
    return get_topic_detail(db, topic_id)  # type: ignore[return-value]


async def create_custom_role_roadmap(db: Session, role_name: str) -> list[dict[str, Any]]:
    clean_role = role_name.strip()
    existing = db.query(TrainingModule).filter(TrainingModule.role == clean_role).all()
    if existing:
        return get_modules_for_role(db, clean_role)

    system_prompt = (
        "You are a technical curriculum designer creating an interview preparation roadmap. "
        "Return ONLY JSON matching this schema:\n"
        '{"modules": [{"title": "Module 1: ...", "description": "string", "topics": [{"title": "string", "summary": "string", "estimated_minutes": 25}]}]}'
    )
    user_prompt = (
        f"Design a structured 4-to-5 module interview preparation roadmap for the job role: {clean_role}. "
        "Each module should contain 3-5 focused study topics covering fundamentals, core technical depth, applied projects, and interview rounds."
    )
    payload = await watsonx_service.chat_json(system_prompt, user_prompt, temperature=0.3, max_tokens=2000)
    modules_data = payload.get("modules") if isinstance(payload, dict) else None
    if not modules_data or not isinstance(modules_data, list):
        raise ValueError("AI did not return a valid modules list for the custom role.")

    for m_idx, mod in enumerate(modules_data, start=1):
        mod_obj = TrainingModule(
            role=clean_role,
            title=str(mod.get("title", f"Module {m_idx}"))[:200],
            description=str(mod.get("description", "")),
            order_index=m_idx,
        )
        db.add(mod_obj)
        db.flush()
        for t_idx, t in enumerate(mod.get("topics", []), start=1):
            db.add(
                TrainingTopic(
                    module_id=mod_obj.id,
                    title=str(t.get("title", f"Topic {t_idx}"))[:200],
                    summary=str(t.get("summary", "")),
                    order_index=t_idx,
                    estimated_minutes=int(t.get("estimated_minutes", 25)),
                    is_ai_generated=True,
                )
            )
    db.commit()
    return get_modules_for_role(db, clean_role)


def mark_topic_complete(db: Session, topic_id: int, completed: bool = True, notes: Optional[str] = None) -> dict[str, Any]:
    student = _get_student(db)
    topic = db.query(TrainingTopic).filter(TrainingTopic.id == topic_id).first()
    if not topic:
        raise ValueError("Topic not found.")

    prog = (
        db.query(TopicProgress)
        .filter(TopicProgress.student_id == student.id, TopicProgress.topic_id == topic_id)
        .first()
    )
    now = datetime.now(timezone.utc)
    if not prog:
        prog = TopicProgress(
            student_id=student.id,
            topic_id=topic_id,
            completed=completed,
            completed_at=now if completed else None,
            last_studied_at=now,
            notes=notes,
        )
        db.add(prog)
    else:
        prog.completed = completed
        prog.completed_at = now if completed else None
        prog.last_studied_at = now
        if notes is not None:
            prog.notes = notes

    db.commit()
    return get_topic_detail(db, topic_id)  # type: ignore[return-value]


async def ask_ai_tutor(db: Session, topic_id: int, question: str) -> dict[str, Any]:
    topic = db.query(TrainingTopic).options(joinedload(TrainingTopic.module)).filter(TrainingTopic.id == topic_id).first()
    if not topic:
        raise ValueError("Topic not found.")

    system_prompt = (
        "You are an encouraging, precise AI Interview Tutor helping a student master a technical topic. "
        "Explain clearly, include short examples when useful, and highlight what interviewers care about."
    )
    user_prompt = (
        f"Role: {topic.module.role}\n"
        f"Module: {topic.module.title}\n"
        f"Current Topic: {topic.title}\n"
        f"Topic Summary: {topic.summary}\n\n"
        f"Student Question: {question}"
    )
    answer = await watsonx_service.chat(system_prompt, user_prompt, temperature=0.35, max_tokens=1200)
    return {
        "topic_id": topic.id,
        "topic_title": topic.title,
        "question": question,
        "answer": answer,
    }
