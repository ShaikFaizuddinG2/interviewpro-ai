import { useEffect, useState, type ChangeEvent } from 'react';
import {
  CheckCircle2,
  FileSearch,
  Sparkles,
  Upload,
} from 'lucide-react';
import { IbmNoticeBanner } from '../components/IbmNoticeBanner';
import { PageHeader } from '../components/PageHeader';
import { api, ApiError } from '../services/api';
import type { IbmStatus, ResumeAnalysisItem } from '../types';

const ROLES = [
  'AI/ML Engineer',
  'Python Developer',
  'Data Analyst',
  'Full Stack Developer',
  'Software Developer',
  'Java Developer',
];

export function ResumeAnalyzer() {
  const [targetRole, setTargetRole] = useState('AI/ML Engineer');
  const [resumes, setResumes] = useState<ResumeAnalysisItem[]>([]);
  const [activeResume, setActiveResume] = useState<ResumeAnalysisItem | null>(null);
  const [ibmStatus, setIbmStatus] = useState<IbmStatus | null>(null);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getResumeHistory(), api.getIbmStatus(), api.getSettings()])
      .then(([hist, status, settings]) => {
        setResumes(hist.resumes);
        if (hist.resumes.length > 0) setActiveResume(hist.resumes[0]);
        setIbmStatus(status);
        if (settings.profile.target_role) setTargetRole(settings.profile.target_role);
      })
      .catch(() => {});
  }, []);

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const uploaded = await api.uploadResume(file, targetRole);
      setResumes((prev) => [uploaded, ...prev]);
      setActiveResume(uploaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleAnalyze() {
    if (!activeResume) return;
    setAnalyzing(true);
    setError(null);
    try {
      const analyzed = await api.analyzeResume(activeResume.id, targetRole);
      setActiveResume(analyzed);
      setResumes((prev) => prev.map((r) => (r.id === analyzed.id ? analyzed : r)));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to analyze resume with IBM watsonx.ai.'
      );
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div>
      <PageHeader
        section="PDF Resume Intelligence"
        title="Resume Analyzer"
        subtitle="Upload a PDF resume for PyMuPDF text extraction, role-fit scoring, skill gap detection, and grounded project-based interview questions."
      />

      <IbmNoticeBanner status={ibmStatus} />

      {error && (
        <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-950/20 px-5 py-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upload & History Column */}
        <div className="space-y-6 lg:col-span-4">
          <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Target Job Role
              </label>
              <select
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-[#080D1A] px-4 py-8 text-center transition-colors hover:border-violet-500/60">
              <Upload className="mb-2 h-7 w-7 text-violet-400" />
              <span className="text-sm font-medium text-slate-200">
                {uploading ? 'Extracting PDF text...' : 'Upload PDF Resume'}
              </span>
              <span className="mt-1 text-xs text-slate-500">PDF only · Max 5 MB</span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            {activeResume && (
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={analyzing}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {analyzing
                  ? 'Analyzing with IBM watsonx.ai...'
                  : activeResume.analyzed
                  ? 'Re-Analyze for Selected Role'
                  : 'Analyze Resume'}
              </button>
            )}
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
            <h2 className="mb-3 text-sm font-bold text-slate-100">Saved Resumes</h2>
            {resumes.length === 0 ? (
              <p className="text-xs text-slate-500">No resumes uploaded yet.</p>
            ) : (
              <div className="space-y-2">
                {resumes.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setActiveResume(r)}
                    className={`w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                      activeResume?.id === r.id
                        ? 'border-violet-500/50 bg-violet-600/15'
                        : 'border-slate-800 bg-[#080D1A] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-100">
                        {r.filename}
                      </span>
                      {r.analyzed && (
                        <span className="font-mono text-xs font-bold text-violet-300 tabular-nums shrink-0">
                          {r.quality_score}/100
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {r.target_role} · {r.analyzed ? 'Analyzed' : 'Extracted'}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Analysis Results Column */}
        <div className="space-y-6 lg:col-span-8">
          {!activeResume ? (
            <div className="flex h-80 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#0F172A]/60 p-8 text-center">
              <FileSearch className="mb-3 h-9 w-9 text-slate-600" />
              <p className="text-sm font-medium text-slate-300">
                Upload a PDF resume to inspect extracted skills and interview questions
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                All extracted projects, internships, certifications, and questions remain strictly
                grounded in your uploaded resume text.
              </p>
            </div>
          ) : !activeResume.analyzed ? (
            <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-100">{activeResume.filename}</h2>
                  <p className="text-xs text-slate-400 tabular-nums">
                    {activeResume.text_length} characters extracted via PyMuPDF
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAnalyze}
                  disabled={analyzing}
                  className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {analyzing ? 'Analyzing...' : 'Run AI Analysis'}
                </button>
              </div>
              <pre className="max-h-80 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-800 bg-[#080D1A] p-4 font-mono text-xs text-slate-300">
                {activeResume.extracted_text_preview}
                {activeResume.text_length > 600 ? '\n...' : ''}
              </pre>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Summary & Score */}
              <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
                  <div>
                    <p className="text-xs text-violet-400">
                      {activeResume.filename} · Target: {activeResume.target_role}
                    </p>
                    <h2 className="mt-1 text-lg font-bold text-slate-50">Resume Summary</h2>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400">Quality Score</p>
                    <p className="font-mono text-3xl font-bold text-violet-300 tabular-nums">
                      {activeResume.quality_score}
                      <span className="text-sm text-slate-500">/100</span>
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-slate-300">
                  {activeResume.summary}
                </p>
              </div>

              {/* Skills & Languages */}
              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
                  <h3 className="text-sm font-bold text-slate-100">Technical Skills Detected</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    {activeResume.technical_skills.length > 0
                      ? activeResume.technical_skills.join(' · ')
                      : 'None explicitly listed'}
                  </p>
                  <h3 className="mt-4 text-sm font-bold text-slate-100">Programming Languages</h3>
                  <p className="mt-1.5 text-sm text-violet-300">
                    {activeResume.programming_languages.length > 0
                      ? activeResume.programming_languages.join(' · ')
                      : 'None explicitly listed'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
                  <h3 className="text-sm font-bold text-slate-100">Education &amp; Certifications</h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
                    {activeResume.education.map((ed, i) => (
                      <li key={i}>· {ed}</li>
                    ))}
                    {activeResume.certifications.map((cert, i) => (
                      <li key={`c-${i}`} className="text-emerald-300">
                        · {cert}
                      </li>
                    ))}
                    {activeResume.education.length === 0 &&
                      activeResume.certifications.length === 0 && (
                        <li className="text-slate-500">Not found in uploaded resume</li>
                      )}
                  </ul>
                </div>
              </div>

              {/* Projects, Internships, Experience */}
              <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6 space-y-4">
                <h3 className="text-sm font-bold text-slate-100">
                  Projects, Internships &amp; Relevant Experience
                </h3>
                {activeResume.projects.length > 0 && (
                  <div className="divide-y divide-slate-800">
                    {activeResume.projects.map((p, i) => (
                      <div key={i} className="py-2.5 first:pt-0 last:pb-0">
                        <p className="text-sm font-semibold text-slate-100">{p.name}</p>
                        <p className="mt-0.5 text-xs text-slate-400">{p.details}</p>
                      </div>
                    ))}
                  </div>
                )}
                {activeResume.internships.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-violet-300">Internships</p>
                    <ul className="mt-1 space-y-1 text-sm text-slate-300">
                      {activeResume.internships.map((it, i) => (
                        <li key={i}>· {it}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {activeResume.relevant_experience.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-violet-300">Relevant Experience</p>
                    <ul className="mt-1 space-y-1 text-sm text-slate-300">
                      {activeResume.relevant_experience.map((ex, i) => (
                        <li key={i}>· {ex}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Strengths, Missing Skills, Improvements */}
              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
                  <h3 className="text-sm font-bold text-emerald-300">Strengths</h3>
                  <ul className="mt-2.5 space-y-2 text-sm text-slate-300">
                    {activeResume.strengths.map((s, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
                  <h3 className="text-sm font-bold text-amber-300">
                    Missing Skills for {activeResume.target_role}
                  </h3>
                  <p className="mt-2 text-sm text-slate-300">
                    {activeResume.missing_skills.length > 0
                      ? activeResume.missing_skills.join(' · ')
                      : 'No major skill gaps detected'}
                  </p>
                  <h4 className="mt-4 text-xs font-semibold text-slate-200">
                    Suggested Resume Improvements
                  </h4>
                  <ul className="mt-1.5 space-y-1.5 text-xs text-slate-300">
                    {activeResume.suggested_improvements.map((imp, i) => (
                      <li key={i}>· {imp}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Interview Questions */}
              <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6 space-y-5">
                <div>
                  <h3 className="text-sm font-bold text-slate-100">
                    Job-Role-Specific Interview Questions
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-sm text-slate-300">
                    {activeResume.role_questions.map((q, i) => (
                      <li key={i}>
                        {i + 1}. {q}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-slate-800 pt-4">
                  <h3 className="text-sm font-bold text-slate-100">
                    Project-Based Interview Questions
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-sm text-slate-300">
                    {activeResume.project_questions.length > 0 ? (
                      activeResume.project_questions.map((q, i) => (
                        <li key={i}>
                          {i + 1}. {q}
                        </li>
                      ))
                    ) : (
                      <li className="text-slate-500">
                        No projects detected in resume to generate project-specific questions.
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
