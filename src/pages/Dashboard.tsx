import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Mic,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { IbmNoticeBanner } from '../components/IbmNoticeBanner';
import { PageHeader } from '../components/PageHeader';
import { api } from '../services/api';
import type { DashboardData } from '../types';

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    api
      .getDashboard()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-20 rounded-xl bg-slate-900/70 border border-slate-800" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-slate-900/70 border border-slate-800" />
          ))}
        </div>
        <div className="h-72 rounded-xl bg-slate-900/70 border border-slate-800" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-6 text-sm text-rose-200">
        {error || 'Unable to load dashboard data.'}
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        section={`Target Role · ${data.student.target_role} · ${data.student.experience_level}`}
        title={`Welcome back, ${data.student.name}`}
        subtitle="Track your interview readiness, structured training progress, and recent mock interview scores."
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                navigate(
                  data.continue_topic_id
                    ? `/training/topic/${data.continue_topic_id}`
                    : '/training'
                )
              }
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-4 w-4 text-violet-400" />
              Continue Learning
            </button>
            <Link
              to="/practice-interview"
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-violet-500 whitespace-nowrap shrink-0"
            >
              <Mic className="h-4 w-4" />
              Start Practice Interview
            </Link>
          </>
        }
      />

      <IbmNoticeBanner status={data.ibm_status} />

      {/* Top KPI Grid */}
      <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-5">
          <p className="text-xs font-medium text-slate-400">Overall Interview Readiness</p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-50 tabular-nums">
            {data.readiness_score}
            <span className="text-base font-normal text-slate-400">/100</span>
          </p>
          <p className="mt-1.5 text-xs text-violet-400">Weighted training &amp; mock score</p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-5">
          <p className="text-xs font-medium text-slate-400">Training Completion</p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-50 tabular-nums">
            {data.training_completion_pct}%
          </p>
          <p className="mt-1.5 text-xs text-slate-400 tabular-nums">
            {data.completed_topics_count} completed topics · {data.total_role_topics} in role
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-5">
          <p className="text-xs font-medium text-slate-400">Mock Interviews Completed</p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-50 tabular-nums">
            {data.completed_interviews_count}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">Full evaluated sessions</p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-5">
          <p className="text-xs font-medium text-slate-400">Average Interview Score</p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-50 tabular-nums">
            {data.avg_interview_score}
            <span className="text-base font-normal text-slate-400">/100</span>
          </p>
          <p className="mt-1.5 text-xs text-emerald-400">
            {data.completed_interviews_count > 0 ? 'Calculated from saved reports' : 'No completed interviews yet'}
          </p>
        </div>
      </section>

      {/* Score Trend + Recommended Study */}
      <section className="mb-8 grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Interview Score Trajectory
              </h2>
              <p className="text-xs text-slate-400">
                Performance progression across completed practice interviews
              </p>
            </div>
            <Link
              to="/performance"
              className="inline-flex items-center gap-1 text-xs font-medium text-violet-400 hover:text-violet-300 whitespace-nowrap shrink-0"
            >
              Full Analytics
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {data.score_trend.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.score_trend} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="label" stroke="#94A3B8" fontSize={12} />
                  <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B1222',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      color: '#F1F5F9',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#8B5CF6"
                    strokeWidth={2}
                    fill="url(#scoreFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 px-6 text-center">
              <TrendingUp className="mb-3 h-7 w-7 text-slate-600" />
              <p className="text-sm font-medium text-slate-300">
                Complete your first mock interview to unlock score trends
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Each evaluated session plots your overall, technical, and communication trajectory.
              </p>
              <Link
                to="/practice-interview"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
              >
                Start First Mock Interview
              </Link>
            </div>
          )}
        </div>

        {/* Recommended Topics */}
        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Recommended Topics to Study
              </h2>
              <p className="text-xs text-slate-400">Next milestones in your {data.student.target_role} track</p>
            </div>
            <Link
              to="/training"
              className="text-xs font-medium text-violet-400 hover:text-violet-300 whitespace-nowrap shrink-0"
            >
              Roadmap
            </Link>
          </div>

          {data.recommended_topics.length > 0 ? (
            <div className="divide-y divide-slate-800/70">
              {data.recommended_topics.map((topic) => (
                <div key={topic.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-400">{topic.module_title}</p>
                    <p className="mt-0.5 text-sm font-medium text-slate-100 truncate">
                      {topic.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">{topic.summary}</p>
                  </div>
                  <Link
                    to={`/training/topic/${topic.id}`}
                    className="mt-1 inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-violet-500/50 hover:text-violet-300 whitespace-nowrap"
                  >
                    Study
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto mb-2 h-7 w-7 text-emerald-400" />
              <p className="text-sm font-medium text-slate-200">
                All topics in {data.student.target_role} completed
              </p>
              <Link to="/training" className="mt-2 inline-block text-xs text-violet-400 hover:underline">
                Explore another job role
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Recent Activity Split */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">Recent Interview Sessions</h2>
            <Link to="/history" className="text-xs font-medium text-violet-400 hover:text-violet-300">
              View All
            </Link>
          </div>
          {data.recent_interviews.length > 0 ? (
            <div className="divide-y divide-slate-800/70">
              {data.recent_interviews.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-100 truncate">{item.job_role}</p>
                    <p className="text-xs text-slate-400">
                      {item.interview_type} · {item.difficulty}
                      {item.started_at ? ` · ${new Date(item.started_at).toLocaleDateString()}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-mono text-sm font-semibold text-violet-300 tabular-nums">
                      {item.overall_score !== null ? `${item.overall_score}/100` : '—'}
                    </span>
                    <Link
                      to={`/practice-interview/report/${item.id}`}
                      className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 whitespace-nowrap"
                    >
                      Report
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-6 text-sm text-slate-500">
              No completed interviews yet. Configure a mock interview to see session summaries here.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">Recent Training Activity</h2>
            <Link to="/training" className="text-xs font-medium text-violet-400 hover:text-violet-300">
              Open Training
            </Link>
          </div>
          {data.recent_training.length > 0 ? (
            <div className="divide-y divide-slate-800/70">
              {data.recent_training.map((item) => (
                <div key={item.topic_id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-100 truncate">{item.topic_title}</p>
                    <p className="text-xs text-slate-400 truncate">
                      {item.role} · {item.module_title}
                    </p>
                  </div>
                  <Link
                    to={`/training/topic/${item.topic_id}`}
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
                  >
                    <GraduationCap className="h-3.5 w-3.5" />
                    Completed
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-6 text-sm text-slate-500">
              No topics marked completed yet. Open the Training roadmap and complete your first lesson.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
