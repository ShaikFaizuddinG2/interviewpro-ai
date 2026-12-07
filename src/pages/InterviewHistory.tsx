import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, GitCompare, Trash2 } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { api } from '../services/api';
import type { InterviewHistoryItem } from '../types';

export function InterviewHistory() {
  const [interviews, setInterviews] = useState<InterviewHistoryItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getInterviewHistory()
      .then((res) => setInterviews(res.interviews))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load history.'))
      .finally(() => setLoading(false));
  }, []);

  function toggleSelect(id: number) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }

  async function handleDelete(id: number) {
    try {
      await api.deleteInterview(id);
      setInterviews((prev) => prev.filter((item) => item.id !== id));
      setSelectedIds((prev) => prev.filter((x) => x !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete session.');
    }
  }

  const compared = interviews.filter((i) => selectedIds.includes(i.id));

  return (
    <div>
      <PageHeader
        section="Session Archive"
        title="Interview History"
        subtitle="Review past mock interview reports, compare scores across sessions, or resume an in-progress session."
        actions={
          <Link
            to="/practice-interview"
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 whitespace-nowrap shrink-0"
          >
            New Mock Interview
          </Link>
        }
      />

      {error && (
        <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-950/20 px-5 py-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Score Comparison Drawer when 2+ sessions checked */}
      {compared.length >= 2 && (
        <div className="mb-6 rounded-xl border border-violet-500/30 bg-[#0F172A] p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <GitCompare className="h-4 w-4 text-violet-400" />
              <span>Side-by-Side Score Comparison ({compared.length} Sessions)</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs text-slate-400 hover:text-slate-200"
            >
              Clear Selection
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {compared.map((c) => (
              <div key={c.id} className="rounded-lg border border-slate-800 bg-[#080D1A] p-4">
                <p className="text-xs font-semibold text-violet-300">{c.job_role}</p>
                <p className="text-[11px] text-slate-400">
                  {c.interview_type} · {c.difficulty}
                </p>
                <div className="mt-3 space-y-1 text-xs tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Overall</span>
                    <span className="font-mono font-bold text-slate-100">
                      {c.overall_score ?? '—'}/100
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Technical</span>
                    <span className="font-mono text-slate-200">
                      {c.technical_score ?? '—'}/100
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Communication</span>
                    <span className="font-mono text-slate-200">
                      {c.communication_score ?? '—'}/100
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Problem Solving</span>
                    <span className="font-mono text-slate-200">
                      {c.problem_solving_score ?? '—'}/100
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="h-64 rounded-xl border border-slate-800 bg-slate-900/60 animate-pulse" />
      ) : interviews.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-[#0F172A]/60 p-12 text-center">
          <p className="text-sm font-medium text-slate-300">No interview sessions recorded yet.</p>
          <p className="mt-1 text-xs text-slate-500">
            Start a practice interview to track your transcripts, scores, and improvement reports.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800/80 bg-[#0F172A]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 text-xs text-slate-400">
              <tr>
                <th className="px-4 py-3.5 font-medium">Compare</th>
                <th className="px-4 py-3.5 font-medium">Date</th>
                <th className="px-4 py-3.5 font-medium">Job Role</th>
                <th className="px-4 py-3.5 font-medium">Type</th>
                <th className="px-4 py-3.5 font-medium">Difficulty</th>
                <th className="px-4 py-3.5 font-medium text-right">Questions</th>
                <th className="px-4 py-3.5 font-medium text-right">Overall Score</th>
                <th className="px-4 py-3.5 font-medium">Status</th>
                <th className="px-4 py-3.5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {interviews.map((item) => (
                <tr key={item.id} className="hover:bg-slate-900/50">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item.id)}
                      onChange={() => toggleSelect(item.id)}
                      aria-label={`Compare session ${item.id}`}
                      className="h-4 w-4 accent-violet-600"
                    />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400 tabular-nums whitespace-nowrap">
                    {item.started_at ? new Date(item.started_at).toLocaleDateString() : '—'}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-100">{item.job_role}</td>
                  <td className="px-4 py-3 text-xs text-slate-300">{item.interview_type}</td>
                  <td className="px-4 py-3 text-xs text-slate-300">{item.difficulty}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-300 tabular-nums">
                    {item.questions_asked}/{item.total_questions}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-violet-300 tabular-nums">
                    {item.overall_score !== null ? `${item.overall_score}/100` : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span
                      className={
                        item.status === 'completed' ? 'text-emerald-400' : 'text-amber-300'
                      }
                    >
                      {item.status === 'completed' ? 'Completed' : 'In Progress'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <Link
                        to={
                          item.status === 'completed'
                            ? `/practice-interview/report/${item.id}`
                            : `/practice-interview/live/${item.id}`
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
                      >
                        {item.status === 'completed' ? 'Open Report' : 'Resume'}
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        aria-label="Delete interview"
                        className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
