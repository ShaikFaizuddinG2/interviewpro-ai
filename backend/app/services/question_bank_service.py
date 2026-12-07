import json
from typing import Any, Optional

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models import FavoriteQuestion, QuestionBank, Student
from app.services.ibm_watsonx import watsonx_service

TECHNICAL_SUBJECTS = [
    "Python",
    "Java",
    "SQL",
    "Data Structures and Algorithms",
    "Operating Systems",
    "Computer Networks",
    "Database Management Systems",
    "Machine Learning",
    "Deep Learning",
    "Artificial Intelligence",
    "Data Analytics",
    "Web Development",
]

INTERVIEW_CATEGORIES = [
    "Technical",
    "HR",
    "Behavioral",
    "Project-Based",
    "Scenario-Based",
]


def _get_student(db: Session) -> Student:
    student = db.query(Student).first()
    if not student:
        student = Student()
        db.add(student)
        db.commit()
        db.refresh(student)
    return student


def _serialize_question(q: QuestionBank, favorite_ids: set[int]) -> dict[str, Any]:
    try:
        points = json.loads(q.interview_points_json or "[]")
    except json.JSONDecodeError:
        points = []
    return {
        "id": q.id,
        "subject": q.subject,
        "category": q.category,
        "difficulty": q.difficulty,
        "question": q.question,
        "short_answer": q.short_answer,
        "detailed_explanation": q.detailed_explanation,
        "interview_points": points,
        "is_ai_generated": q.is_ai_generated,
        "is_completed": q.is_completed,
        "is_favorite": q.id in favorite_ids,
        "created_at": q.created_at.isoformat() if q.created_at else None,
    }


def list_questions(
    db: Session,
    search: Optional[str] = None,
    subject: Optional[str] = None,
    category: Optional[str] = None,
    difficulty: Optional[str] = None,
    favorites_only: bool = False,
) -> dict[str, Any]:
    student = _get_student(db)
    fav_ids = {
        f.question_id
        for f in db.query(FavoriteQuestion).filter(FavoriteQuestion.student_id == student.id).all()
    }

    query = db.query(QuestionBank)
    if subject and subject != "All":
        query = query.filter(QuestionBank.subject == subject)
    if category and category != "All":
        query = query.filter(QuestionBank.category == category)
    if difficulty and difficulty != "All":
        query = query.filter(QuestionBank.difficulty == difficulty)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                QuestionBank.question.ilike(pattern),
                QuestionBank.short_answer.ilike(pattern),
                QuestionBank.subject.ilike(pattern),
            )
        )

    rows = query.order_by(QuestionBank.id.desc()).all()
    items = [_serialize_question(q, fav_ids) for q in rows]
    if favorites_only:
        items = [item for item in items if item["is_favorite"]]

    return {
        "subjects": TECHNICAL_SUBJECTS,
        "categories": INTERVIEW_CATEGORIES,
        "total": len(items),
        "questions": items,
    }


def get_question(db: Session, question_id: int) -> Optional[dict[str, Any]]:
    student = _get_student(db)
    q = db.query(QuestionBank).filter(QuestionBank.id == question_id).first()
    if not q:
        return None
    fav_ids = {
        f.question_id
        for f in db.query(FavoriteQuestion).filter(FavoriteQuestion.student_id == student.id).all()
    }
    return _serialize_question(q, fav_ids)


async def generate_questions(
    db: Session,
    subject: str,
    category: str,
    difficulty: str,
    count: int = 3,
    focus_topic: Optional[str] = None,
) -> list[dict[str, Any]]:
    student = _get_student(db)
    fav_ids = {
        f.question_id
        for f in db.query(FavoriteQuestion).filter(FavoriteQuestion.student_id == student.id).all()
    }

    system_prompt = (
        "You are a senior technical interviewer creating high-value interview bank entries. "
        "Return ONLY JSON matching:\n"
        '{"questions": [{"question": "string", "short_answer": "string", "detailed_explanation": "string", "interview_points": ["string"]}]}'
    )
    focus_note = f"\nFocus specifically on topic: {focus_topic}" if focus_topic else ""
    user_prompt = (
        f"Generate {count} distinct interview questions for:\n"
        f"Subject: {subject}\n"
        f"Category: {category}\n"
        f"Difficulty: {difficulty}{focus_note}\n"
        "Include crisp short answers, thorough explanations, and 3 actionable interview talking points per question."
    )

    payload = await watsonx_service.chat_json(system_prompt, user_prompt, temperature=0.35, max_tokens=2500)
    raw_questions = payload.get("questions") if isinstance(payload, dict) else None
    if not raw_questions or not isinstance(raw_questions, list):
        raise ValueError("AI response did not include a valid questions array.")

    created = []
    for item in raw_questions[:count]:
        q = QuestionBank(
            subject=subject,
            category=category,
            difficulty=difficulty,
            question=str(item.get("question", "")).strip(),
            short_answer=str(item.get("short_answer", "")).strip(),
            detailed_explanation=str(item.get("detailed_explanation", "")).strip(),
            interview_points_json=json.dumps(item.get("interview_points", [])),
            is_ai_generated=True,
            is_completed=False,
        )
        if q.question:
            db.add(q)
            db.flush()
            created.append(_serialize_question(q, fav_ids))
    db.commit()
    return created


def toggle_favorite(db: Session, question_id: int) -> dict[str, Any]:
    student = _get_student(db)
    q = db.query(QuestionBank).filter(QuestionBank.id == question_id).first()
    if not q:
        raise ValueError("Question not found.")

    existing = (
        db.query(FavoriteQuestion)
        .filter(FavoriteQuestion.student_id == student.id, FavoriteQuestion.question_id == question_id)
        .first()
    )
    if existing:
        db.delete(existing)
        is_favorite = False
    else:
        db.add(FavoriteQuestion(student_id=student.id, question_id=question_id))
        is_favorite = True
    db.commit()
    return {"question_id": question_id, "is_favorite": is_favorite}


def toggle_completed(db: Session, question_id: int, completed: bool = True) -> dict[str, Any]:
    q = db.query(QuestionBank).filter(QuestionBank.id == question_id).first()
    if not q:
        raise ValueError("Question not found.")
    q.is_completed = completed
    db.commit()
    return {"question_id": question_id, "is_completed": q.is_completed}
