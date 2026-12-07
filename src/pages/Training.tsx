import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  Layers,
  Plus,
} from 'lucide-react';
import { IbmNoticeBanner } from '../components/IbmNoticeBanner';
import { PageHeader } from '../components/PageHeader';
import { api, ApiError } from '../services/api';
import type { IbmStatus, TrainingModule } from '../types';

export function Training() {
  const [roles, setRoles] = useState<string[]>([]);
  const [selectedRole, setSelectedRole] = useState('AI/ML Engineer');
  const [modules, setModules] = useState<TrainingModule[]>([]);
  const [ibmStatus, setIbmStatus] = useState<IbmStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [customRoleInput, setCustomRoleInput] = useState('');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getTrainingRoles(), api.getIbmStatus(), api.getSettings()])
      .then(([rolesRes, statusRes, settingsRes]) => {
        setRoles(rolesRes.roles);
        setIbmStatus(statusRes);
        const preferred = settingsRes.profile.target_role;
        if (preferred && rolesRes.roles.includes(preferred)) {
          setSelectedRole(preferred);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getTrainingModules(selectedRole)
      .then((res) => {
        if (active) setModules(res.modules);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load training roadmap.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedRole]);

  async function handleCreateCustomRole(e: FormEvent) {
    e.preventDefault();
    const roleName = customRoleInput.trim();
    if (!roleName) return;
    setCreatingCustom(true);
    setError(null);
    try {
      const res = await api.createCustomRole(roleName);
      if (!roles.includes(res.role)) {
        setRoles((prev) => [...prev, res.role]);
      }
      setSelectedRole(res.role);
      setModules(res.modules);
      setCustomRoleInput('');
      setShowCustomForm(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to generate custom job role roadmap.'
      );
    } finally {
      setCreatingCustom(false);
    }
  }

  const totalTopics = modules.reduce((acc, m) => acc + m.total_topics, 0);
  const completedTopics = modules.reduce((acc, m) => acc + m.completed_topics, 0);
  const overallPct = totalTopics ? Math.round((completedTopics / totalTopics) * 100) : 0;

  return (
    <div>
      <PageHeader
        section="Structured Learning"
        title="Training Roadmap"
        subtitle="Master core concepts, code patterns, and interview expectations topic by topic before stepping into live mock interviews."
        actions={
          <button
            type="button"
            onClick={() => setShowCustomForm((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-100 hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4 text-violet-400" />
            Custom Job Role
          </button>
        }
      />

      <IbmNoticeBanner status={ibmStatus} />

      {/* Role Selector */}
      <div className="mb-6 rounded-xl border border-slate-800/80 bg-[#0F172A] p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {roles.map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setSelectedRole(role)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedRole === role
                    ? 'bg-violet-600 text-white'
                    : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-white'
                }`}
              >
                {role}
              </button>
            ))}
          </div>
          <div className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
            {completedTopics} of {totalTopics} topics completed · {overallPct}%
          </div>
        </div>

        {showCustomForm && (
          <form onSubmit={handleCreateCustomRole} className="mt-4 flex flex-col gap-3 border-t border-slate-800 pt-4 sm:flex-row">
            <input
              type="text"
              value={customRoleInput}
              onChange={(e) => setCustomRoleInput(e.target.value)}
              placeholder="Enter custom job role (e.g., Cloud DevOps Engineer, Cybersecurity Analyst)"
              className="flex-1 rounded-lg border border-slate-700 bg-[#080D1A] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={creatingCustom || !customRoleInput.trim()}
              className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {creatingCustom ? 'Generating Roadmap...' : 'Generate AI Roadmap'}
            </button>
          </form>
        )}
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-950/20 px-5 py-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Modules & Topics */}
      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-xl border border-slate-800 bg-slate-900/60" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {modules.map((mod) => (
            <section
              key={mod.id}
              className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6"
            >
              <div className="mb-5 flex flex-col gap-3 border-b border-slate-800/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-violet-400">
                    <Layers className="h-3.5 w-3.5" />
                    <span>Module {mod.order_index}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {mod.completed_topics}/{mod.total_topics} completed
                    </span>
                  </div>
                  <h2 className="mt-1 text-lg font-bold text-slate-50">{mod.title}</h2>
                  <p className="mt-0.5 text-sm text-slate-400">{mod.description}</p>
                </div>

                <div className="w-full sm:w-44 shrink-0">
                  <div className="mb-1 flex justify-between text-xs text-slate-400 tabular-nums">
                    <span>Progress</span>
                    <span>{mod.completion_pct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-violet-600 transition-all"
                      style={{ width: `${mod.completion_pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {mod.topics.map((topic) => (
                  <Link
                    key={topic.id}
                    to={`/training/topic/${topic.id}`}
                    className="group flex items-start justify-between gap-4 rounded-lg border border-slate-800 bg-[#0B1222] p-4 transition-colors hover:border-violet-500/40 hover:bg-slate-900/80"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {topic.completed ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-600 group-hover:text-violet-400" />
                      )}
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-100 group-hover:text-violet-300">
                          {topic.title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-400 line-clamp-2">
                          {topic.summary}
                        </p>
                        <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                          <Clock className="h-3 w-3" />
                          <span>{topic.estimated_minutes} min</span>
                          {topic.has_content && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-violet-400">Study guide ready</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-violet-400" />
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
