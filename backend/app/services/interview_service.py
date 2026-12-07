import json
from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy.orm import Session, joinedload

from app.models import (
    AnswerEvaluation,
    CandidateAnswer,
    InterviewQuestion,
    InterviewReport,
    InterviewSession,
    ResumeAnalysis,
    Student,
)
from app.services.ibm_watsonx import watsonx_service


def _get_student(db: Session) -> Student:
    student = db.query(Student).first()
    if not student:
        student = Student()
        db.add(student)
        db.commit()
        db.refresh(student)
    return student


def _safe_list(raw: Optional[str]) -> list:
    try:
        val = json.loads(raw or "[]")
        return val if isinstance(val, list) else []
    except json.JSONDecodeError:
        return []


def _serialize_question_item(q: InterviewQuestion) -> dict[str, Any]:
    eval_obj = q.answer.evaluation if q.answer else None
    return {
        "id": q.id,
        "question_number": q.question_number,
        "question_text": q.question_text,
        "topic": q.topic,
        "difficulty": q.difficulty,
        "is_followup": q.is_followup,
        "is_skipped": q.is_skipped,
        "asked_at": q.asked_at.isoformat() if q.asked_at else None,
        "answer": (
            {
                "id": q.answer.id,
                "answer_text": q.answer.answer_text,
                "time_taken_seconds": q.answer.time_taken_seconds,
                "submitted_at": q.answer.submitted_at.isoformat() if q.answer.submitted_at else None,
            }
            if q.answer
            else None
        ),
        "evaluation": (
            {
                "score": eval_obj.score,
                "technical_correctness": eval_obj.technical_correctness,
                "relevance": eval_obj.relevance,
                "clarity": eval_obj.clarity,
                "completeness": eval_obj.completeness,
                "did_well": eval_obj.did_well,
                "missing_points": eval_obj.missing_points,
                "improved_answer": eval_obj.improved_answer,
                "improvement_tip": eval_obj.improvement_tip,
            }
            if eval_obj
            else None
        ),
    }


def _build_context_block(session: InterviewSession) -> str:
    subjects = _safe_list(session.technical_subjects_json)
    parts = [
        f"Job Role: {session.job_role}",
        f"Interview Type: {session.interview_type}",
        f"Experience Level: {session.experience_level}",
        f"Base Difficulty: {session.difficulty}",
    ]
    if subjects:
        parts.append(f"Selected Subjects: {', '.join(subjects)}")
    if session.job_description:
        parts.append(f"Job Description Excerpt: {session.job_description[:1200]}")
    if session.resume_excerpt:
        parts.append(f"Candidate Resume Excerpt: {session.resume_excerpt[:1800]}")
    return "\n".join(parts)


async def start_interview(
    db: Session,
    *,
    job_role: str,
    interview_type: str,
    experience_level: str,
    difficulty: str,
    total_questions: int,
    job_description: Optional[str],
    technical_subjects: list[str],
    enable_followups: bool,
    resume_id: Optional[int],
) -> dict[str, Any]:
    student = _get_student(db)
    resume_excerpt = None
    if resume_id:
        resume = db.query(ResumeAnalysis).filter(ResumeAnalysis.id == resume_id).first()
        if not resume:
            raise ValueError("Selected resume was not found.")
        resume_excerpt = resume.extracted_text[:2500]

    context_lines = [
        f"Job Role: {job_role}",
        f"Interview Type: {interview_type}",
        f"Experience Level: {experience_level}",
        f"Difficulty: {difficulty}",
        f"Total Questions Planned: {total_questions}",
    ]
    if technical_subjects:
        context_lines.append(f"Focus Technical Subjects: {', '.join(technical_subjects)}")
    if job_description:
        context_lines.append(f"Job Description: {job_description[:1200]}")
    if resume_excerpt:
        context_lines.append(f"Candidate Resume:\n{resume_excerpt[:1800]}")

    system_prompt = (
        "You are an experienced, professional AI Technical & Career Interviewer conducting a realistic 1-on-1 interview. "
        "Introduce yourself professionally in 2-3 sentences and ask the first interview question. "
        "If a resume is provided, tailor the interview smoothly and reference real items from the resume when appropriate without fabricating anything.\n"
        "Return ONLY valid JSON:\n"
        '{"intro_message": "string", "question_text": "string", "topic": "string", "difficulty": "Easy|Medium|Hard"}'
    )
    user_prompt = "\n".join(context_lines) + "\n\nStart the interview with your introduction and Question 1."

    ai_resp = await watsonx_service.chat_json(system_prompt, user_prompt, temperature=0.35, max_tokens=900)
    if not isinstance(ai_resp, dict) or not ai_resp.get("question_text"):
        raise ValueError("AI failed to generate the opening interview question.")

    session = InterviewSession(
        student_id=student.id,
        job_role=job_role,
        interview_type=interview_type,
        experience_level=experience_level,
        difficulty=difficulty,
        total_questions=total_questions,
        current_question_index=1,
        status="in_progress",
        job_description=job_description,
        technical_subjects_json=json.dumps(technical_subjects),
        enable_followups=enable_followups,
        resume_id=resume_id,
        resume_excerpt=resume_excerpt,
        intro_message=str(ai_resp.get("intro_message", f"Welcome! Let's begin your {job_role} interview.")),
    )
    db.add(session)
    db.flush()

    first_q = InterviewQuestion(
        session_id=session.id,
        question_number=1,
        question_text=str(ai_resp["question_text"]).strip(),
        topic=str(ai_resp.get("topic", "Core Fundamentals"))[:120],
        difficulty=str(ai_resp.get("difficulty", difficulty))[:40],
        is_followup=False,
    )
    db.add(first_q)
    db.commit()
    db.refresh(session)
    return get_session_state(db, session.id)  # type: ignore[return-value]


def get_session_state(db: Session, session_id: int) -> Optional[dict[str, Any]]:
    session = (
        db.query(InterviewSession)
        .options(
            joinedload(InterviewSession.questions)
            .joinedload(InterviewQuestion.answer)
            .joinedload(CandidateAnswer.evaluation),
            joinedload(InterviewSession.report),
        )
        .filter(InterviewSession.id == session_id)
        .first()
    )
    if not session:
        return None
    questions = sorted(session.questions, key=lambda x: x.question_number)
    current_q = questions[-1] if questions else None
    return {
        "session_id": session.id,
        "job_role": session.job_role,
        "interview_type": session.interview_type,
        "experience_level": session.experience_level,
        "difficulty": session.difficulty,
        "total_questions": session.total_questions,
        "current_question_index": session.current_question_index,
        "status": session.status,
        "enable_followups": session.enable_followups,
        "intro_message": session.intro_message,
        "started_at": session.started_at.isoformat() if session.started_at else None,
        "ended_at": session.ended_at.isoformat() if session.ended_at else None,
        "current_question": _serialize_question_item(current_q) if current_q else None,
        "questions": [_serialize_question_item(q) for q in questions],
        "has_report": bool(session.report),
    }


async def generate_next_question(db: Session, session_id: int) -> dict[str, Any]:
    session = (
        db.query(InterviewSession)
        .options(
            joinedload(InterviewSession.questions)
            .joinedload(InterviewQuestion.answer)
            .joinedload(CandidateAnswer.evaluation)
        )
        .filter(InterviewSession.id == session_id)
        .first()
    )
    if not session:
        raise ValueError("Interview session not found.")
    if session.status != "in_progress":
        raise ValueError("This interview session has already ended.")

    asked_questions = sorted(session.questions, key=lambda x: x.question_number)
    if len(asked_questions) >= session.total_questions:
        return {
            "session_completed_ready": True,
            "session": get_session_state(db, session.id),
        }

    # Ensure current latest question is answered or skipped before generating next
    if asked_questions:
        latest = asked_questions[-1]
        if not latest.answer and not latest.is_skipped:
            return {
                "session_completed_ready": False,
                "session": get_session_state(db, session.id),
            }

    history_summary = []
    last_score: Optional[float] = None
    for q in asked_questions:
        ans_text = q.answer.answer_text if q.answer else "[SKIPPED]"
        score = q.answer.evaluation.score if (q.answer and q.answer.evaluation) else None
        if score is not None:
            last_score = score
        history_summary.append(
            f"Q{q.question_number} ({q.topic}, {q.difficulty}): {q.question_text}\n"
            f"Candidate Answer: {ans_text[:500]}\n"
            f"Score: {score if score is not None else 'N/A'}/10"
        )

    adaptive_note = ""
    if last_score is not None:
        if last_score >= 8.0:
            adaptive_note = "The candidate answered strongly on the last question; slightly increase depth or challenge level."
        elif last_score <= 4.5:
            adaptive_note = "The candidate struggled on the last question; calibrate to a clear foundational or clarifying question."

    followup_note = (
        "You MAY ask a targeted follow-up question to the previous answer if deeper probing is valuable, OR move to a fresh topic."
        if session.enable_followups
        else "Move to a distinct new question (do NOT ask a follow-up)."
    )

    next_num = len(asked_questions) + 1
    system_prompt = (
        "You are conducting a live structured interview. Ask ONE clear question at a time. "
        "NEVER repeat any previously asked question. Maintain full interview context. "
        "Return ONLY valid JSON:\n"
        '{"question_text": "string", "topic": "string", "difficulty": "Easy|Medium|Hard", "is_followup": false}'
    )
    user_prompt = (
        f"{_build_context_block(session)}\n\n"
        f"Next Question Number: {next_num} of {session.total_questions}\n"
        f"{adaptive_note}\n{followup_note}\n\n"
        "PREVIOUS CONVERSATION HISTORY:\n"
        + "\n---\n".join(history_summary)
    )

    ai_resp = await watsonx_service.chat_json(system_prompt, user_prompt, temperature=0.4, max_tokens=800)
    if not isinstance(ai_resp, dict) or not ai_resp.get("question_text"):
        raise ValueError("AI failed to generate the next interview question.")

    new_q = InterviewQuestion(
        session_id=session.id,
        question_number=next_num,
        question_text=str(ai_resp["question_text"]).strip(),
        topic=str(ai_resp.get("topic", "General"))[:120],
        difficulty=str(ai_resp.get("difficulty", session.difficulty))[:40],
        is_followup=bool(ai_resp.get("is_followup", False)) if session.enable_followups else False,
    )
    session.current_question_index = next_num
    db.add(new_q)
    db.commit()
    return {
        "session_completed_ready": False,
        "session": get_session_state(db, session.id),
    }


async def submit_answer(
    db: Session,
    *,
    session_id: int,
    question_id: int,
    answer_text: str,
    time_taken_seconds: int,
) -> dict[str, Any]:
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise ValueError("Interview session not found.")
    if session.status != "in_progress":
        raise ValueError("Interview session is already completed.")

    question = (
        db.query(InterviewQuestion)
        .filter(InterviewQuestion.id == question_id, InterviewQuestion.session_id == session_id)
        .first()
    )
    if not question:
        raise ValueError("Interview question not found for this session.")

    if question.answer is not None:
        raise PermissionError("An answer has already been submitted for this question.")
    if question.is_skipped:
        raise PermissionError("This question was already skipped.")

    system_prompt = (
        "You are an objective senior interviewer evaluating a candidate's response. "
        "Grade fairly on a 0-10 scale (decimals allowed, e.g., 7.5). "
        "Return ONLY valid JSON:\n"
        "{\n"
        '  "score": 0-10,\n'
        '  "technical_correctness": 0-10,\n'
        '  "relevance": 0-10,\n'
        '  "clarity": 0-10,\n'
        '  "completeness": 0-10,\n'
        '  "did_well": "string",\n'
        '  "missing_points": "string",\n'
        '  "improved_answer": "string (concise model answer the candidate can learn from)",\n'
        '  "improvement_tip": "string (one short actionable tip)"\n'
        "}"
    )
    user_prompt = (
        f"Job Role: {session.job_role}\n"
        f"Interview Type: {session.interview_type}\n"
        f"Experience Level: {session.experience_level}\n"
        f"Question Topic: {question.topic} | Difficulty: {question.difficulty}\n"
        f"Question: {question.question_text}\n\n"
        f"Candidate Answer: {answer_text}"
    )

    eval_data = await watsonx_service.chat_json(system_prompt, user_prompt, temperature=0.2, max_tokens=1300)
    if not isinstance(eval_data, dict):
        raise ValueError("AI returned invalid evaluation format.")

    def _clamp10(val: Any) -> float:
        try:
            return round(min(10.0, max(0.0, float(val))), 1)
        except (TypeError, ValueError):
            return 5.0

    ans = CandidateAnswer(
        question_id=question.id,
        session_id=session.id,
        answer_text=answer_text.strip(),
        time_taken_seconds=time_taken_seconds,
    )
    db.add(ans)
    db.flush()

    ev = AnswerEvaluation(
        answer_id=ans.id,
        score=_clamp10(eval_data.get("score", 5.0)),
        technical_correctness=_clamp10(eval_data.get("technical_correctness", 5.0)),
        relevance=_clamp10(eval_data.get("relevance", 5.0)),
        clarity=_clamp10(eval_data.get("clarity", 5.0)),
        completeness=_clamp10(eval_data.get("completeness", 5.0)),
        did_well=str(eval_data.get("did_well", "")),
        missing_points=str(eval_data.get("missing_points", "")),
        improved_answer=str(eval_data.get("improved_answer", "")),
        improvement_tip=str(eval_data.get("improvement_tip", "")),
    )
    db.add(ev)
    db.commit()

    return {
        "session": get_session_state(db, session.id),
        "evaluation": {
            "score": ev.score,
            "technical_correctness": ev.technical_correctness,
            "relevance": ev.relevance,
            "clarity": ev.clarity,
            "completeness": ev.completeness,
            "did_well": ev.did_well,
            "missing_points": ev.missing_points,
            "improved_answer": ev.improved_answer,
            "improvement_tip": ev.improvement_tip,
        },
        "has_more_questions": len(session.questions) < session.total_questions,
    }


def skip_question(db: Session, session_id: int, question_id: int) -> dict[str, Any]:
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise ValueError("Interview session not found.")
    question = (
        db.query(InterviewQuestion)
        .filter(InterviewQuestion.id == question_id, InterviewQuestion.session_id == session_id)
        .first()
    )
    if not question:
        raise ValueError("Question not found.")
    if question.answer is not None:
        raise PermissionError("Cannot skip a question that already has a submitted answer.")

    question.is_skipped = True
    db.commit()
    return {
        "session": get_session_state(db, session.id),
        "has_more_questions": len(session.questions) < session.total_questions,
    }


async def end_interview(db: Session, session_id: int) -> dict[str, Any]:
    session = (
        db.query(InterviewSession)
        .options(
            joinedload(InterviewSession.questions)
            .joinedload(InterviewQuestion.answer)
            .joinedload(CandidateAnswer.evaluation),
            joinedload(InterviewSession.report),
        )
        .filter(InterviewSession.id == session_id)
        .first()
    )
    if not session:
        raise ValueError("Interview session not found.")

    if session.report and session.status == "completed":
        return get_interview_report(db, session.id)  # type: ignore[return-value]

    questions = sorted(session.questions, key=lambda x: x.question_number)
    scored_evals = [q.answer.evaluation for q in questions if q.answer and q.answer.evaluation]

    if scored_evals:
        avg_overall = round(sum(e.score for e in scored_evals) / len(scored_evals) * 10, 1)
        avg_tech = round(sum(e.technical_correctness for e in scored_evals) / len(scored_evals) * 10, 1)
        avg_comm = round(sum(e.clarity for e in scored_evals) / len(scored_evals) * 10, 1)
        avg_ps = round(sum(((e.relevance + e.completeness) / 2) for e in scored_evals) / len(scored_evals) * 10, 1)
    else:
        avg_overall = avg_tech = avg_comm = avg_ps = 0.0

    transcript_lines = []
    for q in questions:
        if q.answer and q.answer.evaluation:
            e = q.answer.evaluation
            transcript_lines.append(
                f"Q{q.question_number} [{q.topic} | {q.difficulty}]: {q.question_text}\n"
                f"Answer: {q.answer.answer_text[:600]}\n"
                f"Score: {e.score}/10 (Tech {e.technical_correctness}, Clarity {e.clarity}, Missing: {e.missing_points})"
            )
        else:
            transcript_lines.append(
                f"Q{q.question_number} [{q.topic}]: {q.question_text}\nAnswer: [Skipped or unanswered]"
            )

    system_prompt = (
        "You are an executive interview coach writing a personalized final interview evaluation report. "
        "Base all observations strictly on the interview transcript and scores provided.\n"
        "Return ONLY valid JSON:\n"
        "{\n"
        '  "evaluation_summary": "string",\n'
        '  "strengths": ["string"],\n'
        '  "weaknesses": ["string"],\n'
        '  "topics_to_improve": ["string"],\n'
        '  "recommended_study_topics": ["string"],\n'
        '  "preparation_plan": [{"step": "string", "action": "string", "timeframe": "string"}],\n'
        '  "readiness_assessment": "string (clear assessment of current readiness for this role)"\n'
        "}"
    )
    user_prompt = (
        f"Role: {session.job_role} | Type: {session.interview_type} | Level: {session.experience_level} | Difficulty: {session.difficulty}\n"
        f"Computed Scores -> Overall: {avg_overall}/100, Technical: {avg_tech}/100, Communication: {avg_comm}/100, Problem Solving: {avg_ps}/100\n\n"
        "INTERVIEW TRANSCRIPT:\n" + "\n---\n".join(transcript_lines)
    )

    ai_report = await watsonx_service.chat_json(system_prompt, user_prompt, temperature=0.25, max_tokens=2000)
    if not isinstance(ai_report, dict):
        raise ValueError("AI returned invalid format for final report.")

    session.status = "completed"
    session.ended_at = datetime.now(timezone.utc)

    report = InterviewReport(
        session_id=session.id,
        overall_score=avg_overall,
        technical_score=avg_tech,
        communication_score=avg_comm,
        problem_solving_score=avg_ps,
        evaluation_summary=str(ai_report.get("evaluation_summary", "")),
        strengths_json=json.dumps(ai_report.get("strengths", [])),
        weaknesses_json=json.dumps(ai_report.get("weaknesses", [])),
        topics_to_improve_json=json.dumps(ai_report.get("topics_to_improve", [])),
        recommended_study_topics_json=json.dumps(ai_report.get("recommended_study_topics", [])),
        preparation_plan_json=json.dumps(ai_report.get("preparation_plan", [])),
        readiness_assessment=str(ai_report.get("readiness_assessment", "")),
    )
    db.add(report)
    db.commit()
    return get_interview_report(db, session.id)  # type: ignore[return-value]


def get_interview_history(db: Session) -> list[dict[str, Any]]:
    student = _get_student(db)
    sessions = (
        db.query(InterviewSession)
        .options(joinedload(InterviewSession.report), joinedload(InterviewSession.questions))
        .filter(InterviewSession.student_id == student.id)
        .order_by(InterviewSession.started_at.desc())
        .all()
    )
    items = []
    for s in sessions:
        items.append(
            {
                "id": s.id,
                "job_role": s.job_role,
                "interview_type": s.interview_type,
                "experience_level": s.experience_level,
                "difficulty": s.difficulty,
                "total_questions": s.total_questions,
                "questions_asked": len(s.questions),
                "status": s.status,
                "overall_score": s.report.overall_score if s.report else None,
                "technical_score": s.report.technical_score if s.report else None,
                "communication_score": s.report.communication_score if s.report else None,
                "problem_solving_score": s.report.problem_solving_score if s.report else None,
                "started_at": s.started_at.isoformat() if s.started_at else None,
                "ended_at": s.ended_at.isoformat() if s.ended_at else None,
            }
        )
    return items


def get_interview_report(db: Session, interview_id: int) -> Optional[dict[str, Any]]:
    session = (
        db.query(InterviewSession)
        .options(
            joinedload(InterviewSession.questions)
            .joinedload(InterviewQuestion.answer)
            .joinedload(CandidateAnswer.evaluation),
            joinedload(InterviewSession.report),
        )
        .filter(InterviewSession.id == interview_id)
        .first()
    )
    if not session:
        return None
    questions = sorted(session.questions, key=lambda x: x.question_number)
    report = session.report
    return {
        "session_id": session.id,
        "job_role": session.job_role,
        "interview_type": session.interview_type,
        "experience_level": session.experience_level,
        "difficulty": session.difficulty,
        "total_questions": session.total_questions,
        "status": session.status,
        "started_at": session.started_at.isoformat() if session.started_at else None,
        "ended_at": session.ended_at.isoformat() if session.ended_at else None,
        "report": (
            {
                "overall_score": report.overall_score,
                "technical_score": report.technical_score,
                "communication_score": report.communication_score,
                "problem_solving_score": report.problem_solving_score,
                "evaluation_summary": report.evaluation_summary,
                "strengths": _safe_list(report.strengths_json),
                "weaknesses": _safe_list(report.weaknesses_json),
                "topics_to_improve": _safe_list(report.topics_to_improve_json),
                "recommended_study_topics": _safe_list(report.recommended_study_topics_json),
                "preparation_plan": _safe_list(report.preparation_plan_json),
                "readiness_assessment": report.readiness_assessment,
                "created_at": report.created_at.isoformat() if report.created_at else None,
            }
            if report
            else None
        ),
        "questions": [_serialize_question_item(q) for q in questions],
    }


def delete_interview(db: Session, interview_id: int) -> bool:
    session = db.query(InterviewSession).filter(InterviewSession.id == interview_id).first()
    if not session:
        return False
    db.delete(session)
    db.commit()
    return True
