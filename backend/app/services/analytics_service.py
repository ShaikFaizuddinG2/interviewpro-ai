import json
from typing import Any

from sqlalchemy.orm import Session, joinedload

from app.models import (
    AnswerEvaluation,
    CandidateAnswer,
    InterviewQuestion,
    InterviewReport,
    InterviewSession,
    ResumeAnalysis,
    Student,
    TopicProgress,
    TrainingModule,
    TrainingTopic,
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


def get_dashboard_data(db: Session) -> dict[str, Any]:
    student = _get_student(db)

    # Training metrics for target role (fallback to all if custom role empty)
    role_topics = (
        db.query(TrainingTopic)
        .join(TrainingModule)
        .filter(TrainingModule.role == student.target_role)
        .order_by(TrainingModule.order_index, TrainingTopic.order_index)
        .all()
    )
    if not role_topics:
        role_topics = db.query(TrainingTopic).join(TrainingModule).order_by(TrainingModule.order_index, TrainingTopic.order_index).all()

    completed_progress = (
        db.query(TopicProgress)
        .options(joinedload(TopicProgress.topic).joinedload(TrainingTopic.module))
        .filter(TopicProgress.student_id == student.id, TopicProgress.completed == True)  # noqa: E712
        .order_by(TopicProgress.completed_at.desc())
        .all()
    )
    completed_ids = {p.topic_id for p in completed_progress}

    total_role_topics = len(role_topics)
    completed_role_topics = sum(1 for t in role_topics if t.id in completed_ids)
    training_completion_pct = (
        round((completed_role_topics / total_role_topics) * 100, 1) if total_role_topics else 0.0
    )

    # Interviews
    completed_sessions = (
        db.query(InterviewSession)
        .options(joinedload(InterviewSession.report))
        .filter(InterviewSession.student_id == student.id, InterviewSession.status == "completed")
        .order_by(InterviewSession.started_at.desc())
        .all()
    )
    scores = [s.report.overall_score for s in completed_sessions if s.report]
    avg_interview_score = round(sum(scores) / len(scores), 1) if scores else 0.0

    # Overall readiness: weighted blend of training progress and interview scores
    if scores and total_role_topics:
        readiness_score = round((training_completion_pct * 0.4) + (avg_interview_score * 0.6), 1)
    elif total_role_topics:
        readiness_score = round(training_completion_pct * 0.5, 1)
    else:
        readiness_score = avg_interview_score

    recent_interviews = [
        {
            "id": s.id,
            "job_role": s.job_role,
            "interview_type": s.interview_type,
            "difficulty": s.difficulty,
            "overall_score": s.report.overall_score if s.report else None,
            "started_at": s.started_at.isoformat() if s.started_at else None,
        }
        for s in completed_sessions[:5]
    ]

    recent_training = [
        {
            "topic_id": p.topic_id,
            "topic_title": p.topic.title,
            "module_title": p.topic.module.title,
            "role": p.topic.module.role,
            "completed_at": p.completed_at.isoformat() if p.completed_at else None,
        }
        for p in completed_progress[:5]
        if p.topic
    ]

    recommended_topics = [
        {
            "id": t.id,
            "title": t.title,
            "summary": t.summary,
            "module_title": t.module.title,
            "estimated_minutes": t.estimated_minutes,
        }
        for t in role_topics
        if t.id not in completed_ids
    ][:4]

    next_topic_id = recommended_topics[0]["id"] if recommended_topics else (role_topics[0].id if role_topics else None)

    score_trend = [
        {
            "label": f"#{idx + 1}",
            "score": s.report.overall_score if s.report else 0,
            "role": s.job_role,
        }
        for idx, s in enumerate(reversed(completed_sessions[:8]))
    ]

    return {
        "student": {
            "name": student.name,
            "target_role": student.target_role,
            "experience_level": student.experience_level,
        },
        "readiness_score": readiness_score,
        "training_completion_pct": training_completion_pct,
        "completed_topics_count": len(completed_ids),
        "total_role_topics": total_role_topics,
        "completed_interviews_count": len(completed_sessions),
        "avg_interview_score": avg_interview_score,
        "recent_interviews": recent_interviews,
        "recent_training": recent_training,
        "recommended_topics": recommended_topics,
        "continue_topic_id": next_topic_id,
        "score_trend": score_trend,
    }


def get_progress_analytics(db: Session) -> dict[str, Any]:
    student = _get_student(db)

    all_topics = db.query(TrainingTopic).options(joinedload(TrainingTopic.module)).all()
    completed_ids = {
        p.topic_id
        for p in db.query(TopicProgress)
        .filter(TopicProgress.student_id == student.id, TopicProgress.completed == True)  # noqa: E712
        .all()
    }

    role_topics = [t for t in all_topics if t.module.role == student.target_role] or all_topics
    total_topics = len(role_topics)
    completed_topics = sum(1 for t in role_topics if t.id in completed_ids)
    completion_pct = round((completed_topics / total_topics) * 100, 1) if total_topics else 0.0

    # Module breakdown for target role
    module_map: dict[int, dict[str, Any]] = {}
    for t in role_topics:
        m = t.module
        if m.id not in module_map:
            module_map[m.id] = {
                "module": m.title.split(": ")[-1],
                "full_title": m.title,
                "order": m.order_index,
                "total": 0,
                "completed": 0,
            }
        module_map[m.id]["total"] += 1
        if t.id in completed_ids:
            module_map[m.id]["completed"] += 1

    module_progress = []
    for item in sorted(module_map.values(), key=lambda x: x["order"]):
        pct = round((item["completed"] / item["total"]) * 100, 1) if item["total"] else 0.0
        module_progress.append({**item, "completion_pct": pct})

    # Interview analytics
    sessions = (
        db.query(InterviewSession)
        .options(
            joinedload(InterviewSession.report),
            joinedload(InterviewSession.questions)
            .joinedload(InterviewQuestion.answer)
            .joinedload(CandidateAnswer.evaluation),
        )
        .filter(InterviewSession.student_id == student.id, InterviewSession.status == "completed")
        .order_by(InterviewSession.started_at.asc())
        .all()
    )

    reports = [s.report for s in sessions if s.report]
    overall_scores = [r.overall_score for r in reports]
    avg_score = round(sum(overall_scores) / len(overall_scores), 1) if overall_scores else 0.0
    highest_score = round(max(overall_scores), 1) if overall_scores else 0.0
    avg_tech = round(sum(r.technical_score for r in reports) / len(reports), 1) if reports else 0.0
    avg_comm = round(sum(r.communication_score for r in reports) / len(reports), 1) if reports else 0.0
    avg_ps = round(sum(r.problem_solving_score for r in reports) / len(reports), 1) if reports else 0.0

    score_over_time = [
        {
            "session": f"Session {idx + 1}",
            "date": s.started_at.strftime("%b %d") if s.started_at else "",
            "overall": s.report.overall_score if s.report else 0,
            "technical": s.report.technical_score if s.report else 0,
            "communication": s.report.communication_score if s.report else 0,
            "role": s.job_role,
        }
        for idx, s in enumerate(sessions)
        if s.report
    ]

    # Topic/Subject weak areas from AnswerEvaluations
    topic_scores: dict[str, list[float]] = {}
    missed_concepts: list[str] = []
    for s in sessions:
        for q in s.questions:
            if q.answer and q.answer.evaluation:
                topic_scores.setdefault(q.topic, []).append(q.answer.evaluation.score * 10)
                if q.answer.evaluation.score < 7.0 and q.answer.evaluation.missing_points:
                    missed_concepts.append(f"{q.topic}: {q.answer.evaluation.missing_points}")

    subject_performance = [
        {
            "subject": topic,
            "avg_score": round(sum(vals) / len(vals), 1),
            "attempts": len(vals),
        }
        for topic, vals in topic_scores.items()
    ]
    subject_performance.sort(key=lambda x: x["avg_score"])
    weak_subjects = [s for s in subject_performance if s["avg_score"] < 75.0][:5]

    topics_requiring_revision = []
    for r in reports[-3:]:
        try:
            items = json.loads(r.topics_to_improve_json or "[]")
            for it in items:
                if it not in topics_requiring_revision:
                    topics_requiring_revision.append(it)
        except json.JSONDecodeError:
            pass

    latest_resume = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.student_id == student.id)
        .order_by(ResumeAnalysis.created_at.desc())
        .first()
    )

    return {
        "target_role": student.target_role,
        "training": {
            "total_topics": total_topics,
            "completed_topics": completed_topics,
            "remaining_topics": max(0, total_topics - completed_topics),
            "completion_pct": completion_pct,
            "module_progress": module_progress,
        },
        "interviews": {
            "total_interviews": len(sessions),
            "avg_score": avg_score,
            "highest_score": highest_score,
            "technical_performance": avg_tech,
            "communication_performance": avg_comm,
            "problem_solving_performance": avg_ps,
            "score_over_time": score_over_time,
        },
        "weak_areas": {
            "low_score_subjects": weak_subjects,
            "all_subjects": subject_performance,
            "missed_concepts": missed_concepts[:6],
            "topics_requiring_revision": topics_requiring_revision[:6],
        },
        "latest_resume_score": latest_resume.quality_score if latest_resume else None,
    }


async def generate_recommendations(db: Session) -> dict[str, Any]:
    analytics = get_progress_analytics(db)
    student = _get_student(db)

    uncompleted_modules = [
        m["full_title"] for m in analytics["training"]["module_progress"] if m["completion_pct"] < 100
    ]

    system_prompt = (
        "You are an academic & career advisor generating a personalized interview study plan from real student analytics.\n"
        "Return ONLY valid JSON:\n"
        "{\n"
        '  "suggested_training_modules": ["string"],\n'
        '  "recommended_practice_interviews": [{"title": "string", "interview_type": "string", "difficulty": "string", "reason": "string"}],\n'
        '  "personalized_study_plan": [{"day": "string", "focus": "string", "action": "string"}]\n'
        "}"
    )
    user_prompt = (
        f"Student Role: {student.target_role} | Level: {student.experience_level} | Daily Goal: {student.daily_goal_minutes} mins\n"
        f"Training Completion: {analytics['training']['completion_pct']}% ({analytics['training']['completed_topics']}/{analytics['training']['total_topics']})\n"
        f"Uncompleted Modules: {uncompleted_modules}\n"
        f"Interviews Completed: {analytics['interviews']['total_interviews']} | Avg Score: {analytics['interviews']['avg_score']}/100\n"
        f"Technical: {analytics['interviews']['technical_performance']}, Communication: {analytics['interviews']['communication_performance']}, Problem Solving: {analytics['interviews']['problem_solving_performance']}\n"
        f"Weak Subjects: {analytics['weak_areas']['low_score_subjects']}\n"
        f"Topics Requiring Revision: {analytics['weak_areas']['topics_requiring_revision']}"
    )

    data = await watsonx_service.chat_json(system_prompt, user_prompt, temperature=0.25, max_tokens=1500)
    return data if isinstance(data, dict) else {}
