export interface IbmStatus {
  configured: boolean;
  api_key_set: boolean;
  project_id_set: boolean;
  base_url: string;
  model_id: string;
  missing_fields: string[];
  connected?: boolean;
  message?: string;
}

export interface StudentProfile {
  id: number;
  name: string;
  email: string;
  target_role: string;
  experience_level: string;
  preferred_difficulty: string;
  daily_goal_minutes: number;
  learning_style: string;
  updated_at?: string | null;
}

export interface DashboardData {
  student: {
    name: string;
    target_role: string;
    experience_level: string;
  };
  readiness_score: number;
  training_completion_pct: number;
  completed_topics_count: number;
  total_role_topics: number;
  completed_interviews_count: number;
  avg_interview_score: number;
  recent_interviews: Array<{
    id: number;
    job_role: string;
    interview_type: string;
    difficulty: string;
    overall_score: number | null;
    started_at: string | null;
  }>;
  recent_training: Array<{
    topic_id: number;
    topic_title: string;
    module_title: string;
    role: string;
    completed_at: string | null;
  }>;
  recommended_topics: Array<{
    id: number;
    title: string;
    summary: string;
    module_title: string;
    estimated_minutes: number;
  }>;
  continue_topic_id: number | null;
  score_trend: Array<{
    label: string;
    score: number;
    role: string;
  }>;
  ibm_status: IbmStatus;
}

export interface TrainingTopicSummary {
  id: number;
  module_id: number;
  title: string;
  summary: string;
  order_index: number;
  estimated_minutes: number;
  has_content: boolean;
  is_ai_generated: boolean;
  completed: boolean;
  completed_at: string | null;
}

export interface TrainingModule {
  id: number;
  role: string;
  title: string;
  description: string;
  order_index: number;
  total_topics: number;
  completed_topics: number;
  completion_pct: number;
  topics: TrainingTopicSummary[];
}

export interface TopicStudyContent {
  introduction: string;
  concept_explanation: string;
  important_definitions: Array<{ term: string; definition: string }>;
  key_points: string[];
  practical_examples: Array<{ title: string; scenario: string; takeaway: string }>;
  code_examples: Array<{ title: string; language: string; code: string; explanation: string }>;
  faq: Array<{ question: string; example_answer: string }>;
  common_mistakes: string[];
  quick_revision_notes: string[];
}

export interface TrainingTopicDetail {
  id: number;
  module_id: number;
  module_title: string;
  role: string;
  title: string;
  summary: string;
  order_index: number;
  estimated_minutes: number;
  is_ai_generated: boolean;
  completed: boolean;
  completed_at: string | null;
  notes: string | null;
  prev_topic_id: number | null;
  next_topic_id: number | null;
  content: TopicStudyContent | null;
}

export interface QuestionItem {
  id: number;
  subject: string;
  category: string;
  difficulty: string;
  question: string;
  short_answer: string;
  detailed_explanation: string;
  interview_points: string[];
  is_ai_generated: boolean;
  is_completed: boolean;
  is_favorite: boolean;
  created_at: string | null;
}

export interface AnswerEvaluation {
  score: number;
  technical_correctness: number;
  relevance: number;
  clarity: number;
  completeness: number;
  did_well: string;
  missing_points: string;
  improved_answer: string;
  improvement_tip: string;
}

export interface InterviewQuestionItem {
  id: number;
  question_number: number;
  question_text: string;
  topic: string;
  difficulty: string;
  is_followup: boolean;
  is_skipped: boolean;
  asked_at: string | null;
  answer: {
    id: number;
    answer_text: string;
    time_taken_seconds: number;
    submitted_at: string | null;
  } | null;
  evaluation: AnswerEvaluation | null;
}

export interface InterviewSessionState {
  session_id: number;
  job_role: string;
  interview_type: string;
  experience_level: string;
  difficulty: string;
  total_questions: number;
  current_question_index: number;
  status: string;
  enable_followups: boolean;
  intro_message: string;
  started_at: string | null;
  ended_at: string | null;
  current_question: InterviewQuestionItem | null;
  questions: InterviewQuestionItem[];
  has_report: boolean;
}

export interface InterviewReportData {
  session_id: number;
  job_role: string;
  interview_type: string;
  experience_level: string;
  difficulty: string;
  total_questions: number;
  status: string;
  started_at: string | null;
  ended_at: string | null;
  report: {
    overall_score: number;
    technical_score: number;
    communication_score: number;
    problem_solving_score: number;
    evaluation_summary: string;
    strengths: string[];
    weaknesses: string[];
    topics_to_improve: string[];
    recommended_study_topics: string[];
    preparation_plan: Array<{ step: string; action: string; timeframe: string }>;
    readiness_assessment: string;
    created_at: string | null;
  } | null;
  questions: InterviewQuestionItem[];
}

export interface InterviewHistoryItem {
  id: number;
  job_role: string;
  interview_type: string;
  experience_level: string;
  difficulty: string;
  total_questions: number;
  questions_asked: number;
  status: string;
  overall_score: number | null;
  technical_score: number | null;
  communication_score: number | null;
  problem_solving_score: number | null;
  started_at: string | null;
  ended_at: string | null;
}

export interface ResumeAnalysisItem {
  id: number;
  filename: string;
  target_role: string;
  extracted_text_preview: string;
  text_length: number;
  summary: string;
  quality_score: number;
  technical_skills: string[];
  programming_languages: string[];
  projects: Array<{ name: string; details: string }>;
  internships: string[];
  education: string[];
  certifications: string[];
  relevant_experience: string[];
  strengths: string[];
  missing_skills: string[];
  suggested_improvements: string[];
  role_questions: string[];
  project_questions: string[];
  analyzed: boolean;
  created_at: string | null;
}

export interface ProgressAnalytics {
  target_role: string;
  training: {
    total_topics: number;
    completed_topics: number;
    remaining_topics: number;
    completion_pct: number;
    module_progress: Array<{
      module: string;
      full_title: string;
      order: number;
      total: number;
      completed: number;
      completion_pct: number;
    }>;
  };
  interviews: {
    total_interviews: number;
    avg_score: number;
    highest_score: number;
    technical_performance: number;
    communication_performance: number;
    problem_solving_performance: number;
    score_over_time: Array<{
      session: string;
      date: string;
      overall: number;
      technical: number;
      communication: number;
      role: string;
    }>;
  };
  weak_areas: {
    low_score_subjects: Array<{ subject: string; avg_score: number; attempts: number }>;
    all_subjects: Array<{ subject: string; avg_score: number; attempts: number }>;
    missed_concepts: string[];
    topics_requiring_revision: string[];
  };
  latest_resume_score: number | null;
}

export interface RecommendationsPayload {
  suggested_training_modules: string[];
  recommended_practice_interviews: Array<{
    title: string;
    interview_type: string;
    difficulty: string;
    reason: string;
  }>;
  personalized_study_plan: Array<{
    day: string;
    focus: string;
    action: string;
  }>;
}
