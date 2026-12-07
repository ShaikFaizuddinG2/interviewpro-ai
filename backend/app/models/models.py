from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Student(Base):
    __tablename__ = "students"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False, default="Alex Rivera")
    email = Column(String(180), nullable=False, default="student@interviewpro.ai")
    target_role = Column(String(120), nullable=False, default="AI/ML Engineer")
    experience_level = Column(String(60), nullable=False, default="Fresher")
    preferred_difficulty = Column(String(40), nullable=False, default="Medium")
    daily_goal_minutes = Column(Integer, nullable=False, default=45)
    learning_style = Column(String(80), nullable=False, default="Hands-on & Code Examples")
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    topic_progress = relationship("TopicProgress", back_populates="student", cascade="all, delete-orphan")
    favorite_questions = relationship("FavoriteQuestion", back_populates="student", cascade="all, delete-orphan")
    interview_sessions = relationship("InterviewSession", back_populates="student", cascade="all, delete-orphan")
    resume_analyses = relationship("ResumeAnalysis", back_populates="student", cascade="all, delete-orphan")


class TrainingModule(Base):
    __tablename__ = "training_modules"

    id = Column(Integer, primary_key=True, index=True)
    role = Column(String(120), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False, default="")
    order_index = Column(Integer, nullable=False, default=1)

    topics = relationship(
        "TrainingTopic",
        back_populates="module",
        order_by="TrainingTopic.order_index",
        cascade="all, delete-orphan",
    )


class TrainingTopic(Base):
    __tablename__ = "training_topics"

    id = Column(Integer, primary_key=True, index=True)
    module_id = Column(Integer, ForeignKey("training_modules.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    summary = Column(Text, nullable=False, default="")
    order_index = Column(Integer, nullable=False, default=1)
    estimated_minutes = Column(Integer, nullable=False, default=20)
    content_json = Column(Text, nullable=True)
    is_ai_generated = Column(Boolean, nullable=False, default=False)

    module = relationship("TrainingModule", back_populates="topics")
    progress_records = relationship("TopicProgress", back_populates="topic", cascade="all, delete-orphan")


class TopicProgress(Base):
    __tablename__ = "topic_progress"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    topic_id = Column(Integer, ForeignKey("training_topics.id", ondelete="CASCADE"), nullable=False, index=True)
    completed = Column(Boolean, nullable=False, default=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    last_studied_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    notes = Column(Text, nullable=True)

    student = relationship("Student", back_populates="topic_progress")
    topic = relationship("TrainingTopic", back_populates="progress_records")


class QuestionBank(Base):
    __tablename__ = "question_bank"

    id = Column(Integer, primary_key=True, index=True)
    subject = Column(String(120), nullable=False, index=True)
    category = Column(String(80), nullable=False, index=True)
    difficulty = Column(String(40), nullable=False, index=True)
    question = Column(Text, nullable=False)
    short_answer = Column(Text, nullable=False)
    detailed_explanation = Column(Text, nullable=False)
    interview_points_json = Column(Text, nullable=False, default="[]")
    is_ai_generated = Column(Boolean, nullable=False, default=False)
    is_completed = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    favorites = relationship("FavoriteQuestion", back_populates="question", cascade="all, delete-orphan")


class FavoriteQuestion(Base):
    __tablename__ = "favorite_questions"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    question_id = Column(Integer, ForeignKey("question_bank.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    student = relationship("Student", back_populates="favorite_questions")
    question = relationship("QuestionBank", back_populates="favorites")


class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    job_role = Column(String(120), nullable=False)
    interview_type = Column(String(80), nullable=False)
    experience_level = Column(String(60), nullable=False)
    difficulty = Column(String(40), nullable=False)
    total_questions = Column(Integer, nullable=False, default=5)
    current_question_index = Column(Integer, nullable=False, default=0)
    status = Column(String(40), nullable=False, default="in_progress")
    job_description = Column(Text, nullable=True)
    technical_subjects_json = Column(Text, nullable=False, default="[]")
    enable_followups = Column(Boolean, nullable=False, default=True)
    resume_id = Column(Integer, ForeignKey("resume_analyses.id", ondelete="SET NULL"), nullable=True)
    resume_excerpt = Column(Text, nullable=True)
    intro_message = Column(Text, nullable=False, default="")
    started_at = Column(DateTime(timezone=True), default=utcnow)
    ended_at = Column(DateTime(timezone=True), nullable=True)

    student = relationship("Student", back_populates="interview_sessions")
    questions = relationship(
        "InterviewQuestion",
        back_populates="session",
        order_by="InterviewQuestion.question_number",
        cascade="all, delete-orphan",
    )
    answers = relationship("CandidateAnswer", back_populates="session", cascade="all, delete-orphan")
    report = relationship("InterviewReport", back_populates="session", uselist=False, cascade="all, delete-orphan")


class InterviewQuestion(Base):
    __tablename__ = "interview_questions"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("interview_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    question_number = Column(Integer, nullable=False)
    question_text = Column(Text, nullable=False)
    topic = Column(String(120), nullable=False, default="General")
    difficulty = Column(String(40), nullable=False, default="Medium")
    is_followup = Column(Boolean, nullable=False, default=False)
    is_skipped = Column(Boolean, nullable=False, default=False)
    asked_at = Column(DateTime(timezone=True), default=utcnow)

    session = relationship("InterviewSession", back_populates="questions")
    answer = relationship("CandidateAnswer", back_populates="question", uselist=False, cascade="all, delete-orphan")


class CandidateAnswer(Base):
    __tablename__ = "candidate_answers"

    id = Column(Integer, primary_key=True, index=True)
    question_id = Column(Integer, ForeignKey("interview_questions.id", ondelete="CASCADE"), nullable=False, unique=True)
    session_id = Column(Integer, ForeignKey("interview_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    answer_text = Column(Text, nullable=False)
    time_taken_seconds = Column(Integer, nullable=False, default=0)
    submitted_at = Column(DateTime(timezone=True), default=utcnow)

    question = relationship("InterviewQuestion", back_populates="answer")
    session = relationship("InterviewSession", back_populates="answers")
    evaluation = relationship("AnswerEvaluation", back_populates="answer", uselist=False, cascade="all, delete-orphan")


class AnswerEvaluation(Base):
    __tablename__ = "answer_evaluations"

    id = Column(Integer, primary_key=True, index=True)
    answer_id = Column(Integer, ForeignKey("candidate_answers.id", ondelete="CASCADE"), nullable=False, unique=True)
    score = Column(Float, nullable=False, default=0.0)
    technical_correctness = Column(Float, nullable=False, default=0.0)
    relevance = Column(Float, nullable=False, default=0.0)
    clarity = Column(Float, nullable=False, default=0.0)
    completeness = Column(Float, nullable=False, default=0.0)
    did_well = Column(Text, nullable=False, default="")
    missing_points = Column(Text, nullable=False, default="")
    improved_answer = Column(Text, nullable=False, default="")
    improvement_tip = Column(Text, nullable=False, default="")
    evaluated_at = Column(DateTime(timezone=True), default=utcnow)

    answer = relationship("CandidateAnswer", back_populates="evaluation")


class InterviewReport(Base):
    __tablename__ = "interview_reports"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("interview_sessions.id", ondelete="CASCADE"), nullable=False, unique=True)
    overall_score = Column(Float, nullable=False, default=0.0)
    technical_score = Column(Float, nullable=False, default=0.0)
    communication_score = Column(Float, nullable=False, default=0.0)
    problem_solving_score = Column(Float, nullable=False, default=0.0)
    evaluation_summary = Column(Text, nullable=False, default="")
    strengths_json = Column(Text, nullable=False, default="[]")
    weaknesses_json = Column(Text, nullable=False, default="[]")
    topics_to_improve_json = Column(Text, nullable=False, default="[]")
    recommended_study_topics_json = Column(Text, nullable=False, default="[]")
    preparation_plan_json = Column(Text, nullable=False, default="[]")
    readiness_assessment = Column(Text, nullable=False, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)

    session = relationship("InterviewSession", back_populates="report")


class ResumeAnalysis(Base):
    __tablename__ = "resume_analyses"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    filename = Column(String(255), nullable=False)
    stored_path = Column(String(500), nullable=False)
    target_role = Column(String(120), nullable=False, default="AI/ML Engineer")
    extracted_text = Column(Text, nullable=False)
    summary = Column(Text, nullable=False, default="")
    quality_score = Column(Float, nullable=False, default=0.0)
    technical_skills_json = Column(Text, nullable=False, default="[]")
    programming_languages_json = Column(Text, nullable=False, default="[]")
    projects_json = Column(Text, nullable=False, default="[]")
    internships_json = Column(Text, nullable=False, default="[]")
    education_json = Column(Text, nullable=False, default="[]")
    certifications_json = Column(Text, nullable=False, default="[]")
    relevant_experience_json = Column(Text, nullable=False, default="[]")
    strengths_json = Column(Text, nullable=False, default="[]")
    missing_skills_json = Column(Text, nullable=False, default="[]")
    suggested_improvements_json = Column(Text, nullable=False, default="[]")
    role_questions_json = Column(Text, nullable=False, default="[]")
    project_questions_json = Column(Text, nullable=False, default="[]")
    created_at = Column(DateTime(timezone=True), default=utcnow)

    student = relationship("Student", back_populates="resume_analyses")
