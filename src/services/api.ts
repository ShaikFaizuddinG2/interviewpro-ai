import type {
  DashboardData,
  IbmStatus,
  InterviewHistoryItem,
  InterviewReportData,
  InterviewSessionState,
  ProgressAnalytics,
  QuestionItem,
  RecommendationsPayload,
  ResumeAnalysisItem,
  StudentProfile,
  TrainingModule,
  TrainingTopicDetail,
} from '../types';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}
const API_BASE_URL = 'https://interviewpro-ai-backend-cg85.onrender.com';
async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = isFormData
    ? {}
    : { 'Content-Type': 'application/json' };
const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers as Record<string, string> | undefined),
    },
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }

  if (!res.ok) {
    const detail =
      typeof data.detail === 'string'
        ? data.detail
        : `Request failed with status ${res.status}`;
    const code = typeof data.code === 'string' ? data.code : undefined;
    throw new ApiError(detail, res.status, code);
  }

  return data as T;
}

export const api = {
  // General
  getHealth: () => request<{ status: string; service: string }>('/api/health'),
  getIbmStatus: () => request<IbmStatus>('/api/ibm/status'),
  testIbmConnection: () => request<IbmStatus>('/api/ibm/test', { method: 'POST' }),
  getDashboard: () => request<DashboardData>('/api/dashboard'),

  // Settings
  getSettings: () =>
    request<{
      profile: StudentProfile;
      ibm_status: IbmStatus;
      app_info: { name: string; version: string; backend: string; ai_provider: string };
    }>('/api/settings'),
  updateSettings: (payload: Omit<StudentProfile, 'id' | 'updated_at'>) =>
    request<{ message: string; profile: StudentProfile }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Training
  getTrainingRoles: () => request<{ roles: string[] }>('/api/training/roles'),
  getTrainingModules: (role?: string) =>
    request<{ modules: TrainingModule[] }>(
      role ? `/api/training/modules?role=${encodeURIComponent(role)}` : '/api/training/modules'
    ),
  createCustomRole: (roleName: string) =>
    request<{ role: string; modules: TrainingModule[] }>('/api/training/custom-role', {
      method: 'POST',
      body: JSON.stringify({ role_name: roleName }),
    }),
  getTopicDetail: (topicId: number) =>
    request<TrainingTopicDetail>(`/api/training/topic/${topicId}`),
  generateTopicContent: (topicId: number, regenerate = false) =>
    request<TrainingTopicDetail>('/api/training/generate', {
      method: 'POST',
      body: JSON.stringify({ topic_id: topicId, regenerate }),
    }),
  completeTopic: (topicId: number, completed = true, notes?: string) =>
    request<TrainingTopicDetail>('/api/training/complete', {
      method: 'POST',
      body: JSON.stringify({ topic_id: topicId, completed, notes }),
    }),
  askTutor: (topicId: number, question: string) =>
    request<{ topic_id: number; topic_title: string; question: string; answer: string }>(
      '/api/training/ask-tutor',
      {
        method: 'POST',
        body: JSON.stringify({ topic_id: topicId, question }),
      }
    ),

  // Question Bank
  getQuestions: (params: {
    search?: string;
    subject?: string;
    category?: string;
    difficulty?: string;
    favorites_only?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.subject && params.subject !== 'All') qs.set('subject', params.subject);
    if (params.category && params.category !== 'All') qs.set('category', params.category);
    if (params.difficulty && params.difficulty !== 'All') qs.set('difficulty', params.difficulty);
    if (params.favorites_only) qs.set('favorites_only', 'true');
    const query = qs.toString();
    return request<{
      subjects: string[];
      categories: string[];
      total: number;
      questions: QuestionItem[];
    }>(`/api/questions${query ? `?${query}` : ''}`);
  },
  generateQuestions: (payload: {
    subject: string;
    category: string;
    difficulty: string;
    count: number;
    focus_topic?: string;
  }) =>
    request<{ created_count: number; questions: QuestionItem[] }>('/api/questions/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleFavoriteQuestion: (questionId: number) =>
    request<{ question_id: number; is_favorite: boolean }>('/api/questions/favorite', {
      method: 'POST',
      body: JSON.stringify({ question_id: questionId }),
    }),
  toggleCompleteQuestion: (questionId: number, completed: boolean) =>
    request<{ question_id: number; is_completed: boolean }>('/api/questions/complete', {
      method: 'POST',
      body: JSON.stringify({ question_id: questionId, completed }),
    }),

  // Practice Interview
  startInterview: (payload: {
    job_role: string;
    interview_type: string;
    experience_level: string;
    difficulty: string;
    total_questions: number;
    job_description?: string;
    technical_subjects: string[];
    enable_followups: boolean;
    resume_id?: number | null;
  }) =>
    request<InterviewSessionState>('/api/interview/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getInterviewSession: (sessionId: number) =>
    request<InterviewSessionState>(`/api/interview/session/${sessionId}`),
  getNextQuestion: (sessionId: number) =>
    request<{ session_completed_ready: boolean; session: InterviewSessionState }>(
      '/api/interview/question',
      {
        method: 'POST',
        body: JSON.stringify({ session_id: sessionId }),
      }
    ),
  submitAnswer: (payload: {
    session_id: number;
    question_id: number;
    answer_text: string;
    time_taken_seconds: number;
  }) =>
    request<{
      session: InterviewSessionState;
      evaluation: InterviewSessionState['questions'][0]['evaluation'];
      has_more_questions: boolean;
    }>('/api/interview/answer', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  skipQuestion: (sessionId: number, questionId: number) =>
    request<{ session: InterviewSessionState; has_more_questions: boolean }>(
      '/api/interview/skip',
      {
        method: 'POST',
        body: JSON.stringify({ session_id: sessionId, question_id: questionId }),
      }
    ),
  endInterview: (sessionId: number) =>
    request<InterviewReportData>('/api/interview/end', {
      method: 'POST',
      body: JSON.stringify({ session_id: sessionId }),
    }),
  getInterviewHistory: () =>
    request<{ interviews: InterviewHistoryItem[] }>('/api/interview/history'),
  getInterviewReport: (interviewId: number) =>
    request<InterviewReportData>(`/api/interview/report/${interviewId}`),
  deleteInterview: (interviewId: number) =>
    request<{ deleted: boolean; interview_id: number }>(`/api/interview/${interviewId}`, {
      method: 'DELETE',
    }),

  // Resume
  uploadResume: (file: File, targetRole: string) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('target_role', targetRole);
    return request<ResumeAnalysisItem>('/api/resume/upload', {
      method: 'POST',
      body: formData,
    });
  },
  analyzeResume: (resumeId: number, targetRole: string) =>
    request<ResumeAnalysisItem>('/api/resume/analyze', {
      method: 'POST',
      body: JSON.stringify({ resume_id: resumeId, target_role: targetRole }),
    }),
  getResumeHistory: () =>
    request<{ resumes: ResumeAnalysisItem[] }>('/api/resume/history'),

  // Analytics
  getProgressAnalytics: () => request<ProgressAnalytics>('/api/progress/analytics'),
  getRecommendations: () => request<RecommendationsPayload>('/api/progress/recommendations'),
};
