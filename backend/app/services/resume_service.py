import json
import uuid
from pathlib import Path
from typing import Any

import pymupdf
from fastapi import UploadFile
from sqlalchemy.orm import Session

from app.config import settings
from app.models import ResumeAnalysis, Student
from app.services.ibm_watsonx import watsonx_service


def _get_student(db: Session) -> Student:
    student = db.query(Student).first()
    if not student:
        student = Student()
        db.add(student)
        db.commit()
        db.refresh(student)
    return student


def _safe_json_loads(raw: str) -> list:
    try:
        val = json.loads(raw or "[]")
        return val if isinstance(val, list) else []
    except json.JSONDecodeError:
        return []


def serialize_resume(r: ResumeAnalysis) -> dict[str, Any]:
    return {
        "id": r.id,
        "filename": r.filename,
        "target_role": r.target_role,
        "extracted_text_preview": r.extracted_text[:600],
        "text_length": len(r.extracted_text),
        "summary": r.summary,
        "quality_score": r.quality_score,
        "technical_skills": _safe_json_loads(r.technical_skills_json),
        "programming_languages": _safe_json_loads(r.programming_languages_json),
        "projects": _safe_json_loads(r.projects_json),
        "internships": _safe_json_loads(r.internships_json),
        "education": _safe_json_loads(r.education_json),
        "certifications": _safe_json_loads(r.certifications_json),
        "relevant_experience": _safe_json_loads(r.relevant_experience_json),
        "strengths": _safe_json_loads(r.strengths_json),
        "missing_skills": _safe_json_loads(r.missing_skills_json),
        "suggested_improvements": _safe_json_loads(r.suggested_improvements_json),
        "role_questions": _safe_json_loads(r.role_questions_json),
        "project_questions": _safe_json_loads(r.project_questions_json),
        "analyzed": bool(r.summary),
        "created_at": r.created_at.isoformat() if r.created_at else None,
    }


async def upload_resume_pdf(db: Session, file: UploadFile, target_role: str = "AI/ML Engineer") -> dict[str, Any]:
    student = _get_student(db)
    original_name = Path(file.filename or "resume.pdf").name
    if not original_name.lower().endswith(".pdf"):
        raise ValueError("Only PDF files (.pdf) are allowed.")

    contents = await file.read()
    if not contents:
        raise ValueError("Uploaded PDF file is empty.")
    if len(contents) > settings.MAX_UPLOAD_BYTES:
        raise ValueError(f"File exceeds maximum size limit of {settings.MAX_UPLOAD_BYTES // (1024 * 1024)} MB.")
    if not contents[:5].startswith(b"%PDF-"):
        raise ValueError("Invalid PDF file signature. Please upload a valid PDF document.")

    safe_filename = f"{uuid.uuid4().hex}.pdf"
    base_dir = settings.UPLOAD_DIR.resolve()
    dest_path = (base_dir / safe_filename).resolve()
    if not str(dest_path).startswith(str(base_dir) + "/"):
        raise ValueError("Invalid upload path.")

    dest_path.write_bytes(contents)

    try:
        doc = pymupdf.open(stream=contents, filetype="pdf")
        pages_text = [page.get_text("text") for page in doc]
        doc.close()
    except Exception as exc:
        dest_path.unlink(missing_ok=True)
        raise ValueError("Could not extract text from this PDF. Ensure it is not corrupted or password-protected.") from exc

    extracted_text = "\n".join(pages_text).strip()
    if len(extracted_text) < 30:
        dest_path.unlink(missing_ok=True)
        raise ValueError("No selectable text found in PDF. Please upload a text-based PDF resume rather than a scanned image.")

    record = ResumeAnalysis(
        student_id=student.id,
        filename=original_name,
        stored_path=safe_filename,
        target_role=target_role,
        extracted_text=extracted_text[:30000],
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return serialize_resume(record)


async def analyze_resume(db: Session, resume_id: int, target_role: str) -> dict[str, Any]:
    record = db.query(ResumeAnalysis).filter(ResumeAnalysis.id == resume_id).first()
    if not record:
        raise ValueError("Uploaded resume not found.")

    system_prompt = (
        "You are an expert technical recruiter and career coach analyzing a candidate's resume.\n"
        "STRICT GROUNDING RULE: Extract ONLY qualifications, projects, internships, certifications, education, skills, "
        "and experience that are explicitly present in the provided resume text. NEVER invent, fabricate, or assume projects, "
        "internships, degrees, or work experience not stated in the resume. If a section is not found in the resume, return an empty array [].\n\n"
        "Return ONLY valid JSON matching:\n"
        "{\n"
        '  "summary": "string (objective summary grounded in resume)",\n'
        '  "quality_score": 0-100,\n'
        '  "technical_skills": ["string"],\n'
        '  "programming_languages": ["string"],\n'
        '  "projects": [{"name": "string", "details": "string"}],\n'
        '  "internships": ["string"],\n'
        '  "education": ["string"],\n'
        '  "certifications": ["string"],\n'
        '  "relevant_experience": ["string"],\n'
        '  "strengths": ["string"],\n'
        '  "missing_skills": ["string (skills expected for target role that are absent from resume)"],\n'
        '  "suggested_improvements": ["string"],\n'
        '  "role_questions": ["string (job-role-specific interview questions tailored to this candidate)"],\n'
        '  "project_questions": ["string (deep-dive questions grounded ONLY in projects found in this resume)"]\n'
        "}"
    )

    user_prompt = (
        f"Target Job Role: {target_role}\n\n"
        "RESUME TEXT:\n"
        f"{record.extracted_text[:12000]}"
    )

    data = await watsonx_service.chat_json(system_prompt, user_prompt, temperature=0.15, max_tokens=2600)
    if not isinstance(data, dict):
        raise ValueError("AI returned invalid format for resume analysis.")

    record.target_role = target_role
    record.summary = str(data.get("summary", ""))
    record.quality_score = float(min(100, max(0, float(data.get("quality_score", 0)))))
    record.technical_skills_json = json.dumps(data.get("technical_skills", []))
    record.programming_languages_json = json.dumps(data.get("programming_languages", []))
    record.projects_json = json.dumps(data.get("projects", []))
    record.internships_json = json.dumps(data.get("internships", []))
    record.education_json = json.dumps(data.get("education", []))
    record.certifications_json = json.dumps(data.get("certifications", []))
    record.relevant_experience_json = json.dumps(data.get("relevant_experience", []))
    record.strengths_json = json.dumps(data.get("strengths", []))
    record.missing_skills_json = json.dumps(data.get("missing_skills", []))
    record.suggested_improvements_json = json.dumps(data.get("suggested_improvements", []))
    record.role_questions_json = json.dumps(data.get("role_questions", []))
    record.project_questions_json = json.dumps(data.get("project_questions", []))

    db.commit()
    db.refresh(record)
    return serialize_resume(record)


def get_resume_history(db: Session) -> list[dict[str, Any]]:
    student = _get_student(db)
    rows = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.student_id == student.id)
        .order_by(ResumeAnalysis.created_at.desc())
        .all()
    )
    return [serialize_resume(r) for r in rows]
