from typing import Optional
from pydantic import BaseModel, Field


class GenerateTopicRequest(BaseModel):
    topic_id: int
    regenerate: bool = False


class TopicCompleteRequest(BaseModel):
    topic_id: int
    completed: bool = True
    notes: Optional[str] = None


class AskTutorRequest(BaseModel):
    topic_id: int
    question: str = Field(..., min_length=2, max_length=2000)


class CustomRoadmapRequest(BaseModel):
    role_name: str = Field(..., min_length=2, max_length=100)


class GenerateQuestionBankRequest(BaseModel):
    subject: str = Field(..., min_length=2, max_length=100)
    category: str = Field(default="Technical", max_length=60)
    difficulty: str = Field(default="Medium", max_length=40)
    count: int = Field(default=3, ge=1, le=8)
    focus_topic: Optional[str] = Field(default=None, max_length=200)


class QuestionFavoriteRequest(BaseModel):
    question_id: int


class QuestionCompleteRequest(BaseModel):
    question_id: int
    completed: bool = True


class InterviewStartRequest(BaseModel):
    job_role: str = Field(..., min_length=2, max_length=120)
    interview_type: str = Field(..., min_length=2, max_length=80)
    experience_level: str = Field(..., min_length=2, max_length=60)
    difficulty: str = Field(..., min_length=2, max_length=40)
    total_questions: int = Field(default=5, ge=1, le=20)
    job_description: Optional[str] = Field(default=None, max_length=6000)
    technical_subjects: list[str] = Field(default_factory=list)
    enable_followups: bool = True
    resume_id: Optional[int] = None


class NextQuestionRequest(BaseModel):
    session_id: int


class InterviewAnswerRequest(BaseModel):
    session_id: int
    question_id: int
    answer_text: str = Field(..., min_length=1, max_length=12000)
    time_taken_seconds: int = Field(default=0, ge=0, le=7200)


class InterviewSkipRequest(BaseModel):
    session_id: int
    question_id: int


class EndInterviewRequest(BaseModel):
    session_id: int


class ResumeAnalyzeRequest(BaseModel):
    resume_id: int
    target_role: str = Field(..., min_length=2, max_length=120)


class SettingsUpdateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    email: str = Field(..., min_length=3, max_length=180)
    target_role: str = Field(..., min_length=2, max_length=120)
    experience_level: str = Field(..., min_length=2, max_length=60)
    preferred_difficulty: str = Field(..., min_length=2, max_length=40)
    daily_goal_minutes: int = Field(default=45, ge=10, le=480)
    learning_style: str = Field(default="Hands-on & Code Examples", max_length=120)
