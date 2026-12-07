import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Mic, Play, Upload } from 'lucide-react';
import { IbmNoticeBanner } from '../components/IbmNoticeBanner';
import { PageHeader } from '../components/PageHeader';
import { api, ApiError } from '../services/api';
import type { IbmStatus, ResumeAnalysisItem } from '../types';

const JOB_ROLES = [
  'Python Developer',
  'AI/ML Engineer',
  'Data Analyst',
  'Full Stack Developer',
  'Software Developer',
  'Custom Role',
];

const INTERVIEW_TYPES = [
  'Technical Interview',
  'HR Interview',
  'Behavioral Interview',
  'Project-Based Interview',
  'Mixed Interview',
];

const EXPERIENCE_LEVELS = ['Fresher', 'Intermediate', 'Experienced'];
const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const QUESTION_COUNTS = [5, 10, 15];
const SUBJECT_OPTIONS = [
  'Python',
  'Java',
  'SQL',
  'Data Structures and Algorithms',
  'Machine Learning',
  'Deep Learning',
  'Operating Systems',
  'Computer Networks',
  'DBMS',
  'Web Development',
];

export function PracticeInterview() {
  const navigate = useNavigate();
  const [jobRole, setJobRole] = useState('AI/ML Engineer');
  const [customRole, setCustomRole] = useState('');
  const [interviewType, setInterviewType] = useState('Technical Interview');
  const [experienceLevel, setExperienceLevel] = useState('Fresher');
  const [difficulty, setDifficulty] = useState('Medium');
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [jobDescription, setJobDescription] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [enableFollowups, setEnableFollowups] = useState(true);
  const [resumes, setResumes] = useState<ResumeAnalysisItem[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<number | null>(null);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [ibmStatus, setIbmStatus] = useState<IbmStatus | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getResumeHistory(), api.getIbmStatus(), api.getSettings()])
      .then(([resHist, status, settings]) => {
        setResumes(resHist.resumes);
        setIbmStatus(status);
        if (settings.profile.target_role) {
          if (JOB_ROLES.includes(settings.profile.target_role)) {
            setJobRole(settings.profile.target_role);
          } else {
            setJobRole('Custom Role');
            setCustomRole(settings.profile.target_role);
          }
        }
        if (EXPERIENCE_LEVELS.includes(settings.profile.experience_level)) {
          setExperienceLevel(settings.profile.experience_level);
        }
      })
      .catch(() => {});
  }, []);

  function toggleSubject(subject: string) {
    setSelectedSubjects((prev) =>
      prev.includes(subject) ? prev.filter((s) => s !== subject) : [...prev, subject]
    );
  }

  async function handleResumeUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingResume(true);
    setError(null);
    try {
      const effectiveRole = jobRole === 'Custom Role' ? customRole || 'Software Engineer' : jobRole;
      const uploaded = await api.uploadResume(file, effectiveRole);
      setResumes((prev) => [uploaded, ...prev]);
      setSelectedResumeId(uploaded.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload resume PDF.');
    } finally {
      setUploadingResume(false);
      e.target.value = '';
    }
  }

  async function handleStart(e: FormEvent) {
    e.preventDefault();
    const effectiveRole = jobRole === 'Custom Role' ? customRole.trim() : jobRole;
    if (!effectiveRole) {
      setError('Please enter a custom job role.');
      return;
    }

    setStarting(true);
    setError(null);
    try {
      const session = await api.startInterview({
        job_role: effectiveRole,
        interview_type: interviewType,
        experience_level: experienceLevel,
        difficulty,
        total_questions: totalQuestions,
        job_description: jobDescription.trim() || undefined,
        technical_subjects: selectedSubjects,
        enable_followups: enableFollowups,
        resume_id: selectedResumeId,
      });
      navigate(`/practice-interview/live/${session.session_id}`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to start mock interview session.'
      );
    } finally {
      setStarting(false);
    }
  }

  return (
    <div>
      <PageHeader
        section="AI Mock Interview"
        title="Configure Practice Interview"
        subtitle="Customize the role, difficulty, technical scope, and optional resume context before launching a full-screen live interview."
      />

      <IbmNoticeBanner status={ibmStatus} />

      {error && (
        <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-950/20 px-5 py-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleStart} className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 rounded-xl border border-slate-800/80 bg-[#0F172A] p-6 lg:col-span-8">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Job Role
              </label>
              <select
                value={jobRole}
                onChange={(e) => setJobRole(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3.5 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {JOB_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Interview Type
              </label>
              <select
                value={interviewType}
                onChange={(e) => setInterviewType(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3.5 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {INTERVIEW_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {jobRole === 'Custom Role' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Specify Custom Role
              </label>
              <input
                type="text"
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value)}
                placeholder="e.g., Backend Engineer, MLOps Engineer, Product Analyst"
                className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Experience Level
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {EXPERIENCE_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setExperienceLevel(lvl)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                      experienceLevel === lvl
                        ? 'border-violet-500 bg-violet-600/20 text-violet-200'
                        : 'border-slate-800 bg-[#080D1A] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Difficulty
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {DIFFICULTIES.map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setDifficulty(diff)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                      difficulty === diff
                        ? 'border-violet-500 bg-violet-600/20 text-violet-200'
                        : 'border-slate-800 bg-[#080D1A] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Number of Questions
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {QUESTION_COUNTS.map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setTotalQuestions(cnt)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs font-medium tabular-nums transition-colors ${
                      totalQuestions === cnt
                        ? 'border-violet-500 bg-violet-600/20 text-violet-200'
                        : 'border-slate-800 bg-[#080D1A] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {cnt} Questions
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-slate-300">
              Focus Technical Subjects (Optional)
            </label>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_OPTIONS.map((subj) => {
                const active = selectedSubjects.includes(subj);
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => toggleSubject(subj)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-violet-500 bg-violet-600/20 text-violet-200'
                        : 'border-slate-800 bg-[#080D1A] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {subj}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Job Description (Optional)
            </label>
            <textarea
              rows={4}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste a target job description to tailor questions to exact role requirements..."
              className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Right Column: Resume & Launch */}
        <div className="space-y-6 lg:col-span-4">
          <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
            <h2 className="text-sm font-bold text-slate-100">Resume Context (Optional)</h2>
            <p className="mt-1 text-xs text-slate-400">
              Attach a PDF resume so the AI interviewer asks tailored questions about your real
              projects and skills.
            </p>

            <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-700 bg-[#080D1A] px-4 py-3 text-xs font-medium text-slate-300 hover:border-violet-500/60 hover:text-white">
              <Upload className="h-4 w-4 text-violet-400" />
              <span>{uploadingResume ? 'Extracting PDF...' : 'Upload New PDF Resume'}</span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleResumeUpload}
                className="hidden"
              />
            </label>

            {resumes.length > 0 && (
              <div className="mt-4">
                <label className="mb-1.5 block text-xs font-medium text-slate-400">
                  Or choose uploaded resume
                </label>
                <select
                  value={selectedResumeId ?? ''}
                  onChange={(e) =>
                    setSelectedResumeId(e.target.value ? Number(e.target.value) : null)
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  <option value="">No resume attached</option>
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.filename} ({r.target_role})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {selectedResumeId && (
              <div className="mt-3 flex items-center gap-2 text-xs text-emerald-400">
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span>Resume attached to this interview session</span>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
            <label className="flex cursor-pointer items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-100">Adaptive Follow-Up Questions</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Allow the AI interviewer to probe deeper based on your previous answer.
                </p>
              </div>
              <input
                type="checkbox"
                checked={enableFollowups}
                onChange={(e) => setEnableFollowups(e.target.checked)}
                className="mt-1 h-4 w-4 accent-violet-600"
              />
            </label>

            <div className="mt-6 border-t border-slate-800 pt-5">
              <div className="mb-4 space-y-1.5 text-xs text-slate-400">
                <div className="flex justify-between">
                  <span>Role</span>
                  <span className="font-medium text-slate-200">
                    {jobRole === 'Custom Role' ? customRole || 'Custom' : jobRole}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Format</span>
                  <span className="font-medium text-slate-200">{interviewType}</span>
                </div>
                <div className="flex justify-between tabular-nums">
                  <span>Length</span>
                  <span className="font-medium text-slate-200">{totalQuestions} questions</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={starting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-50"
              >
                {starting ? (
                  <>
                    <Mic className="h-4 w-4 animate-pulse" />
                    Preparing Interview Room...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Start Interview
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
