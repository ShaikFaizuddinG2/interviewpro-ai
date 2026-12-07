import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, ExternalLink, RefreshCw, Save, XCircle } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { api } from '../services/api';
import type { IbmStatus, StudentProfile } from '../types';

const ROLE_OPTIONS = [
  'AI/ML Engineer',
  'Python Developer',
  'Data Analyst',
  'Full Stack Developer',
  'Software Developer',
  'Java Developer',
];

export function Settings() {
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [ibmStatus, setIbmStatus] = useState<IbmStatus | null>(null);
  const [appInfo, setAppInfo] = useState<{
    name: string;
    version: string;
    backend: string;
    ai_provider: string;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingIbm, setTestingIbm] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getSettings()
      .then((res) => {
        setProfile(res.profile);
        setIbmStatus(res.ibm_status);
        setAppInfo(res.app_info);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load settings.'))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setSaveMessage(null);
    setError(null);
    try {
      const res = await api.updateSettings({
        name: profile.name,
        email: profile.email,
        target_role: profile.target_role,
        experience_level: profile.experience_level,
        preferred_difficulty: profile.preferred_difficulty,
        daily_goal_minutes: profile.daily_goal_minutes,
        learning_style: profile.learning_style,
      });
      setProfile(res.profile);
      setSaveMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  }

  async function handleTestIbm() {
    setTestingIbm(true);
    try {
      const res = await api.testIbmConnection();
      setIbmStatus(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection probe failed.');
    } finally {
      setTestingIbm(false);
    }
  }

  if (loading || !profile) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-24 rounded-xl border border-slate-800 bg-slate-900/60" />
        <div className="h-80 rounded-xl border border-slate-800 bg-slate-900/60" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        section="Preferences & Integration"
        title="Settings"
        subtitle="Manage your student profile, target job role, study preferences, and IBM watsonx.ai connectivity."
      />

      {error && (
        <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-950/20 px-5 py-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {saveMessage && (
        <div className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-5 py-4 text-sm text-emerald-200">
          {saveMessage}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Student Profile & Preferences */}
        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-xl border border-slate-800/80 bg-[#0F172A] p-6 lg:col-span-7"
        >
          <h2 className="text-base font-bold text-slate-100">
            Student Profile &amp; Learning Preferences
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Full Name</label>
              <input
                type="text"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3.5 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Email</label>
              <input
                type="email"
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3.5 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Target Job Role
              </label>
              <select
                value={profile.target_role}
                onChange={(e) => setProfile({ ...profile, target_role: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3.5 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Experience Level
              </label>
              <select
                value={profile.experience_level}
                onChange={(e) => setProfile({ ...profile, experience_level: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3.5 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {['Fresher', 'Intermediate', 'Experienced'].map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Preferred Difficulty
              </label>
              <select
                value={profile.preferred_difficulty}
                onChange={(e) => setProfile({ ...profile, preferred_difficulty: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3.5 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {['Easy', 'Medium', 'Hard'].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Daily Study Goal (Minutes)
              </label>
              <input
                type="number"
                min={10}
                max={480}
                value={profile.daily_goal_minutes}
                onChange={(e) =>
                  setProfile({ ...profile, daily_goal_minutes: Number(e.target.value) || 30 })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3.5 py-2 font-mono text-sm text-slate-100 tabular-nums focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Learning Preference
            </label>
            <select
              value={profile.learning_style}
              onChange={(e) => setProfile({ ...profile, learning_style: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3.5 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
            >
              {[
                'Hands-on & Code Examples',
                'Conceptual Deep Dive',
                'Rapid Interview Drills',
                'Balanced Theory & Practice',
              ].map((style) => (
                <option key={style} value={style}>
                  {style}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </form>

        {/* IBM watsonx.ai Status & App Info */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-100">IBM watsonx.ai Connection</h2>
              <button
                type="button"
                onClick={handleTestIbm}
                disabled={testingIbm}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${testingIbm ? 'animate-spin' : ''}`} />
                {testingIbm ? 'Testing...' : 'Test Connection'}
              </button>
            </div>

            {ibmStatus && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center gap-2">
                  {ibmStatus.configured ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-amber-400 shrink-0" />
                  )}
                  <span className={ibmStatus.configured ? 'text-emerald-300' : 'text-amber-200'}>
                    {ibmStatus.configured
                      ? 'Server environment variables configured'
                      : `Configuration incomplete (${ibmStatus.missing_fields.join(', ')})`}
                  </span>
                </div>

                <dl className="space-y-2 rounded-lg border border-slate-800 bg-[#080D1A] p-4">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">API Key</dt>
                    <dd className="font-mono text-slate-200">
                      {ibmStatus.api_key_set ? 'Configured on server (hidden)' : 'Not set'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Project ID</dt>
                    <dd className="font-mono text-slate-200">
                      {ibmStatus.project_id_set ? 'Configured on server' : 'Not set'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Endpoint</dt>
                    <dd className="font-mono text-slate-200 truncate">{ibmStatus.base_url}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Model ID</dt>
                    <dd className="font-mono text-violet-300 truncate">{ibmStatus.model_id}</dd>
                  </div>
                </dl>

                {ibmStatus.message && (
                  <p
                    className={`rounded-lg border p-3 ${
                      ibmStatus.connected
                        ? 'border-emerald-500/30 bg-emerald-950/20 text-emerald-200'
                        : 'border-amber-500/30 bg-amber-950/20 text-amber-200'
                    }`}
                  >
                    {ibmStatus.message}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-100">Application Information</h2>
            {appInfo && (
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-400">Platform</dt>
                  <dd className="text-slate-200">{appInfo.name}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Version</dt>
                  <dd className="font-mono text-slate-200">{appInfo.version}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Backend Stack</dt>
                  <dd className="text-slate-200">{appInfo.backend}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">AI Engine</dt>
                  <dd className="text-violet-300">{appInfo.ai_provider}</dd>
                </div>
              </dl>
            )}
            <div className="pt-2">
              <a
                href="/docs"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-400 hover:text-violet-300"
              >
                Open FastAPI Interactive Docs (/docs)
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
