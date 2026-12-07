import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Search,
  Sparkles,
} from 'lucide-react';
import { IbmNoticeBanner } from '../components/IbmNoticeBanner';
import { PageHeader } from '../components/PageHeader';
import { api, ApiError } from '../services/api';
import type { IbmStatus, QuestionItem } from '../types';

export function QuestionBank() {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [subject, setSubject] = useState('All');
  const [category, setCategory] = useState('All');
  const [difficulty, setDifficulty] = useState('All');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [subjects, setSubjects] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [ibmStatus, setIbmStatus] = useState<IbmStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [practiceDrafts, setPracticeDrafts] = useState<Record<number, string>>({});

  // AI Question Generator panel
  const [showGenerator, setShowGenerator] = useState(false);
  const [genSubject, setGenSubject] = useState('Python');
  const [genCategory, setGenCategory] = useState('Technical');
  const [genDifficulty, setGenDifficulty] = useState('Medium');
  const [genTopic, setGenTopic] = useState('');
  const [generating, setGenerating] = useState(false);

  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getQuestions({
        search: search.trim() || undefined,
        subject,
        category,
        difficulty,
        favorites_only: favoritesOnly,
      });
      setSubjects(res.subjects);
      setCategories(res.categories);
      setQuestions(res.questions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load questions.');
    } finally {
      setLoading(false);
    }
  }, [search, subject, category, difficulty, favoritesOnly]);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  useEffect(() => {
    api.getIbmStatus().then(setIbmStatus).catch(() => {});
  }, []);

  async function handleToggleFavorite(id: number) {
    try {
      const res = await api.toggleFavoriteQuestion(id);
      setQuestions((prev) =>
        prev.map((q) => (q.id === id ? { ...q, is_favorite: res.is_favorite } : q))
      );
    } catch {
      // ignore transient error
    }
  }

  async function handleToggleComplete(id: number, current: boolean) {
    try {
      const res = await api.toggleCompleteQuestion(id, !current);
      setQuestions((prev) =>
        prev.map((q) => (q.id === id ? { ...q, is_completed: res.is_completed } : q))
      );
    } catch {
      // ignore transient error
    }
  }

  async function handleGenerateQuestions(e: FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    try {
      const res = await api.generateQuestions({
        subject: genSubject,
        category: genCategory,
        difficulty: genDifficulty,
        count: 3,
        focus_topic: genTopic.trim() || undefined,
      });
      setQuestions((prev) => [...res.questions, ...prev]);
      setShowGenerator(false);
      setGenTopic('');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to generate questions via IBM watsonx.ai.'
      );
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div>
      <PageHeader
        section="Searchable Knowledge Repository"
        title="Question Bank"
        subtitle="Browse curated and AI-generated interview questions across core CS subjects, AI/ML, data analytics, and behavioral rounds."
        actions={
          <button
            type="button"
            onClick={() => setShowGenerator((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" />
            Generate AI Questions
          </button>
        }
      />

      <IbmNoticeBanner status={ibmStatus} />

      {showGenerator && (
        <form
          onSubmit={handleGenerateQuestions}
          className="mb-6 rounded-xl border border-violet-500/30 bg-[#0F172A] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-100">
              Generate New Interview Questions with IBM watsonx.ai
            </h2>
            <button
              type="button"
              onClick={() => setShowGenerator(false)}
              className="text-xs text-slate-400 hover:text-slate-200"
            >
              Close
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <select
              value={genSubject}
              onChange={(e) => setGenSubject(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2 text-xs text-slate-100"
            >
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={genCategory}
              onChange={(e) => setGenCategory(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2 text-xs text-slate-100"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={genDifficulty}
              onChange={(e) => setGenDifficulty(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2 text-xs text-slate-100"
            >
              {['Easy', 'Medium', 'Hard'].map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={genTopic}
              onChange={(e) => setGenTopic(e.target.value)}
              placeholder="Optional subtopic (e.g. Decorators)"
              className="rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={generating}
              className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {generating ? 'Generating 3 Questions...' : 'Generate & Save 3 Questions'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="mb-6 rounded-xl border border-slate-800/80 bg-[#0F172A] p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions or keywords..."
              className="w-full rounded-lg border border-slate-700 bg-[#080D1A] py-2 pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2 text-xs text-slate-100 md:col-span-3"
          >
            <option value="All">All Subjects</option>
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2 text-xs text-slate-100 md:col-span-2"
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2 text-xs text-slate-100 md:col-span-1"
          >
            <option value="All">Level</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>

          <button
            type="button"
            onClick={() => setFavoritesOnly((v) => !v)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium md:col-span-2 whitespace-nowrap ${
              favoritesOnly
                ? 'border-violet-500 bg-violet-600/20 text-violet-200'
                : 'border-slate-700 bg-[#080D1A] text-slate-300 hover:text-white'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            Favorites Only
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-950/20 px-5 py-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-xl border border-slate-800 bg-slate-900/60" />
          ))}
        </div>
      ) : questions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-[#0F172A]/60 p-10 text-center">
          <p className="text-sm font-medium text-slate-300">
            No questions match your current filters.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Clear your search filters or generate new questions using IBM watsonx.ai.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q) => {
            const isExpanded = expandedId === q.id;
            return (
              <div
                key={q.id}
                className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-400">
                      {q.subject} · {q.category} · {q.difficulty}
                      {q.is_ai_generated ? ' · AI Generated' : ''}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-slate-100">
                      {q.question}
                    </h3>
                    <p className="mt-2 text-sm text-slate-300">{q.short_answer}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(q.id)}
                      aria-label="Save to favorites"
                      className={`rounded-lg border p-2 transition-colors ${
                        q.is_favorite
                          ? 'border-violet-500/50 bg-violet-600/20 text-violet-300'
                          : 'border-slate-800 bg-[#080D1A] text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      <Bookmark className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleComplete(q.id, q.is_completed)}
                      aria-label="Mark completed"
                      className={`rounded-lg border p-2 transition-colors ${
                        q.is_completed
                          ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                          : 'border-slate-800 bg-[#080D1A] text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : q.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
                    >
                      {isExpanded ? 'Hide Details' : 'Study & Practice'}
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-4 space-y-4 border-t border-slate-800 pt-4">
                    <div>
                      <p className="text-xs font-semibold text-violet-300">
                        Detailed Explanation
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-slate-300">
                        {q.detailed_explanation}
                      </p>
                    </div>

                    {q.interview_points.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-slate-200">
                          Important Interview Points
                        </p>
                        <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
                          {q.interview_points.map((pt, i) => (
                            <li key={i}>· {pt}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                        Practice Your Own Response
                      </label>
                      <textarea
                        rows={3}
                        value={practiceDrafts[q.id] || ''}
                        onChange={(e) =>
                          setPracticeDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Draft your spoken explanation here and compare against the key interview points..."
                        className="w-full rounded-lg border border-slate-700 bg-[#080D1A] p-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
