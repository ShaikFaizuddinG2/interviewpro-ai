import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageHeader } from '../components/PageHeader';
import { api, ApiError } from '../services/api';
import type { ProgressAnalytics, RecommendationsPayload } from '../types';

export function Performance() {
  const [analytics, setAnalytics] = useState<ProgressAnalytics | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendationsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recError, setRecError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getProgressAnalytics()
      .then(setAnalytics)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load analytics.'))
      .finally(() => setLoading(false));
  }, []);

  async function handleGeneratePlan() {
    setLoadingRecs(true);
    setRecError(null);
    try {
      const res = await api.getRecommendations();
      setRecommendations(res);
    } catch (err) {
      setRecError(
        err instanceof ApiError
          ? err.message
          : 'Could not generate personalized study plan.'
      );
    } finally {
      setLoadingRecs(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 rounded-xl border border-slate-800 bg-slate-900/60" />
        <div className="h-72 rounded-xl border border-slate-800 bg-slate-900/60" />
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-6 text-sm text-rose-200">
        {error || 'Unable to load performance analytics.'}
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        section={`Progress & Analytics · ${analytics.target_role}`}
        title="Performance Dashboard"
        subtitle="Real-time training coverage, interview score progression, weak-area diagnostics, and AI-guided next steps."
        actions={
          <button
            type="button"
            onClick={handleGeneratePlan}
            disabled={loadingRecs}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" />
            {loadingRecs ? 'Building Plan...' : 'Generate AI Study Plan'}
          </button>
        }
      />

      {/* Training & Interview Summary KPIs */}
      <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-5">
          <p className="text-xs text-slate-400">Training Completion</p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-50 tabular-nums">
            {analytics.training.completion_pct}%
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            {analytics.training.completed_topics} done · {analytics.training.remaining_topics} remaining
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-5">
          <p className="text-xs text-slate-400">Total Mock Interviews</p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-50 tabular-nums">
            {analytics.interviews.total_interviews}
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            Highest score: {analytics.interviews.highest_score}/100
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-5">
          <p className="text-xs text-slate-400">Average Interview Score</p>
          <p className="mt-2 font-mono text-3xl font-bold text-violet-300 tabular-nums">
            {analytics.interviews.avg_score}
            <span className="text-sm text-slate-500">/100</span>
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            Tech {analytics.interviews.technical_performance} · Comm{' '}
            {analytics.interviews.communication_performance}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-5">
          <p className="text-xs text-slate-400">Problem Solving &amp; Resume</p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-50 tabular-nums">
            {analytics.interviews.problem_solving_performance}
            <span className="text-sm text-slate-500">/100</span>
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            Latest resume score:{' '}
            {analytics.latest_resume_score !== null ? `${analytics.latest_resume_score}/100` : 'N/A'}
          </p>
        </div>
      </section>

      {/* Charts Row */}
      <section className="mb-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
          <h2 className="text-base font-bold text-slate-100">Module Learning Progress</h2>
          <p className="mb-4 text-xs text-slate-400">
            Completion percentage across modules in {analytics.target_role}
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.training.module_progress}
                margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="module" stroke="#94A3B8" fontSize={11} />
                <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1222',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    color: '#F1F5F9',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="completion_pct" name="Completed %" fill="#7C3AED" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
          <h2 className="text-base font-bold text-slate-100">Score Improvement Over Time</h2>
          <p className="mb-4 text-xs text-slate-400">
            Overall, technical, and communication scores across sessions
          </p>
          {analytics.interviews.score_over_time.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={analytics.interviews.score_over_time}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="session" stroke="#94A3B8" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B1222',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      color: '#F1F5F9',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="overall" name="Overall" stroke="#8B5CF6" strokeWidth={2} />
                  <Line type="monotone" dataKey="technical" name="Technical" stroke="#34D399" strokeWidth={2} />
                  <Line type="monotone" dataKey="communication" name="Communication" stroke="#60A5FA" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-800 text-xs text-slate-500">
              Complete at least one mock interview to plot score progression.
            </div>
          )}
        </div>
      </section>

      {/* Weak Areas & Recommended Actions */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-100">Weak Areas &amp; Missed Concepts</h2>
            <p className="text-xs text-slate-400">
              Identified from your graded interview answers
            </p>
          </div>

          {analytics.weak_areas.low_score_subjects.length > 0 ? (
            <div className="space-y-2">
              {analytics.weak_areas.low_score_subjects.map((item) => (
                <div
                  key={item.subject}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#080D1A] px-3.5 py-2.5 text-xs"
                >
                  <span className="font-medium text-slate-200">{item.subject}</span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    {item.avg_score}/100 ({item.attempts} Qs)
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              No low-scoring subjects flagged yet.
            </p>
          )}

          {analytics.weak_areas.missed_concepts.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-slate-300">Frequently Missed Concepts</h3>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-400">
                {analytics.weak_areas.missed_concepts.map((c, i) => (
                  <li key={i}>· {c}</li>
                ))}
              </ul>
            </div>
          )}

          {analytics.weak_areas.topics_requiring_revision.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-slate-300">Topics Requiring Revision</h3>
              <ul className="mt-2 space-y-1 text-xs text-violet-300">
                {analytics.weak_areas.topics_requiring_revision.map((t, i) => (
                  <li key={i}>· {t}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-100">Recommended Study Plan</h2>
              <p className="text-xs text-slate-400">
                Tailored to your real database training &amp; interview records
              </p>
            </div>
          </div>

          {recError && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-950/20 p-3 text-xs text-rose-200">
              {recError}
            </div>
          )}

          {recommendations ? (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-violet-300">Suggested Training Modules</p>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
                  {recommendations.suggested_training_modules.map((m, i) => (
                    <li key={i}>· {m}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold text-violet-300">Recommended Practice Interviews</p>
                <div className="mt-2 space-y-2">
                  {recommendations.recommended_practice_interviews.map((p, i) => (
                    <div key={i} className="rounded-lg border border-slate-800 bg-[#080D1A] p-3">
                      <p className="text-xs font-semibold text-slate-100">
                        {p.title} · {p.interview_type} · {p.difficulty}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">{p.reason}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold text-violet-300">Action Schedule</p>
                <div className="mt-2 divide-y divide-slate-800">
                  {recommendations.personalized_study_plan.map((step, i) => (
                    <div key={i} className="py-2 first:pt-0 last:pb-0 text-xs">
                      <span className="font-semibold text-slate-200">
                        {step.day} — {step.focus}:{' '}
                      </span>
                      <span className="text-slate-400">{step.action}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center">
              <p className="text-xs text-slate-400">
                Click &ldquo;Generate AI Study Plan&rdquo; to let IBM watsonx.ai synthesize a
                personalized schedule from your training progress and interview performance.
              </p>
              <div className="mt-4 flex justify-center gap-3">
                <Link
                  to="/training"
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  Open Training
                </Link>
                <Link
                  to="/practice-interview"
                  className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
                >
                  Start Practice
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
