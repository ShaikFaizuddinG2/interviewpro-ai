import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  MessageSquare,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { api, ApiError } from '../services/api';
import type { TrainingTopicDetail } from '../types';

export function TopicLearning() {
  const { topicId } = useParams<{ topicId: string }>();
  const navigate = useNavigate();
  const numericId = Number(topicId);

  const [topic, setTopic] = useState<TrainingTopicDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [togglingComplete, setTogglingComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // AI Tutor panel
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorInput, setTutorInput] = useState('');
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorMessages, setTutorMessages] = useState<
    Array<{ role: 'user' | 'assistant'; text: string }>
  >([]);

  useEffect(() => {
    if (!numericId) return;
    let active = true;
    setLoading(true);
    setError(null);
    setTutorMessages([]);

    api
      .getTopicDetail(numericId)
      .then((res) => {
        if (active) setTopic(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load topic.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [numericId]);

  async function handleGenerateContent(regenerate = false) {
    if (!topic) return;
    setGenerating(true);
    setError(null);
    try {
      const updated = await api.generateTopicContent(topic.id, regenerate);
      setTopic(updated);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to generate study material from IBM watsonx.ai.'
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleToggleComplete() {
    if (!topic) return;
    setTogglingComplete(true);
    setError(null);
    try {
      const updated = await api.completeTopic(topic.id, !topic.completed);
      setTopic(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update progress.');
    } finally {
      setTogglingComplete(false);
    }
  }

  async function handleAskTutor(e: FormEvent) {
    e.preventDefault();
    if (!topic || !tutorInput.trim()) return;
    const question = tutorInput.trim();
    setTutorInput('');
    setTutorMessages((prev) => [...prev, { role: 'user', text: question }]);
    setTutorLoading(true);
    try {
      const res = await api.askTutor(topic.id, question);
      setTutorMessages((prev) => [...prev, { role: 'assistant', text: res.answer }]);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Unable to reach AI Tutor right now.';
      setTutorMessages((prev) => [...prev, { role: 'assistant', text: `Error: ${msg}` }]);
    } finally {
      setTutorLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-24 rounded-xl border border-slate-800 bg-slate-900/60" />
        <div className="h-96 rounded-xl border border-slate-800 bg-slate-900/60" />
      </div>
    );
  }

  if (!topic) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-6 text-sm text-rose-200">
        {error || 'Topic not found.'}
      </div>
    );
  }

  const c = topic.content;

  return (
    <div>
      <div className="mb-4">
        <Link
          to="/training"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {topic.role} Roadmap
        </Link>
      </div>

      <PageHeader
        section={`${topic.role} · ${topic.module_title} · ${topic.estimated_minutes} min`}
        title={topic.title}
        subtitle={topic.summary}
        actions={
          <>
            <button
              type="button"
              onClick={() => setTutorOpen((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-100 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <MessageSquare className="h-4 w-4 text-violet-400" />
              Ask AI Tutor
            </button>
            <button
              type="button"
              onClick={handleToggleComplete}
              disabled={togglingComplete}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                topic.completed
                  ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-violet-600 text-white hover:bg-violet-500'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {topic.completed ? 'Completed' : 'Mark as Completed'}
            </button>
          </>
        }
      />

      {error && (
        <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-950/20 px-5 py-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Study Workspace */}
        <div className={tutorOpen ? 'space-y-6 lg:col-span-8' : 'space-y-6 lg:col-span-12'}>
          {!c ? (
            <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-8 text-center">
              <BookOpen className="mx-auto mb-3 h-10 w-10 text-violet-400" />
              <h2 className="text-lg font-bold text-slate-100">
                Generate Structured Study Guide with IBM watsonx.ai
              </h2>
              <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">
                Create a complete 10-part lesson covering topic introduction, deep explanation,
                definitions, practical and code examples, interview FAQs, model answers, common
                mistakes, and quick revision notes.
              </p>
              <button
                type="button"
                onClick={() => handleGenerateContent(false)}
                disabled={generating}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {generating ? 'Generating with IBM watsonx.ai...' : 'Generate Topic Lesson'}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-[#0F172A] px-5 py-3">
                <span className="text-xs text-slate-400">
                  Generated with IBM watsonx.ai · Saved to your study database
                </span>
                <button
                  type="button"
                  onClick={() => handleGenerateContent(true)}
                  disabled={generating}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-400 hover:text-violet-300 disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${generating ? 'animate-spin' : ''}`} />
                  {generating ? 'Regenerating...' : 'Regenerate Lesson'}
                </button>
              </div>

              {/* 1. Topic Introduction */}
              <section className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
                <h2 className="text-base font-bold text-slate-50">01. Topic Introduction</h2>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{c.introduction}</p>
              </section>

              {/* 2. Concept Explanation */}
              <section className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
                <h2 className="text-base font-bold text-slate-50">02. Concept Explanation</h2>
                <div className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-300">
                  {c.concept_explanation}
                </div>
              </section>

              {/* 3 & 4. Definitions + Key Points */}
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
                  <h2 className="text-base font-bold text-slate-50">03. Important Definitions</h2>
                  <dl className="mt-3 divide-y divide-slate-800/70">
                    {c.important_definitions?.map((item, idx) => (
                      <div key={idx} className="py-2.5 first:pt-0 last:pb-0">
                        <dt className="text-sm font-semibold text-violet-300">{item.term}</dt>
                        <dd className="mt-0.5 text-xs leading-relaxed text-slate-300">
                          {item.definition}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>

                <section className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
                  <h2 className="text-base font-bold text-slate-50">04. Key Points</h2>
                  <ul className="mt-3 space-y-2 text-sm text-slate-300">
                    {c.key_points?.map((pt, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              {/* 5. Practical Examples */}
              <section className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
                <h2 className="text-base font-bold text-slate-50">05. Practical Examples</h2>
                <div className="mt-3 divide-y divide-slate-800/70">
                  {c.practical_examples?.map((ex, idx) => (
                    <div key={idx} className="py-3 first:pt-0 last:pb-0">
                      <h3 className="text-sm font-semibold text-slate-100">{ex.title}</h3>
                      <p className="mt-1 text-sm text-slate-300">{ex.scenario}</p>
                      <p className="mt-1 text-xs text-violet-300">Takeaway: {ex.takeaway}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* 6. Code Examples */}
              {c.code_examples && c.code_examples.length > 0 && (
                <section className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
                  <h2 className="text-base font-bold text-slate-50">06. Code Examples</h2>
                  <div className="mt-4 space-y-5">
                    {c.code_examples.map((ex, idx) => (
                      <div key={idx}>
                        <div className="mb-1.5 flex items-center justify-between text-xs text-slate-400">
                          <span className="font-semibold text-slate-200">{ex.title}</span>
                          <span className="font-mono">{ex.language}</span>
                        </div>
                        <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-[#080D1A] p-4 font-mono text-xs leading-relaxed text-slate-200">
                          <code>{ex.code}</code>
                        </pre>
                        <p className="mt-2 text-xs text-slate-400">{ex.explanation}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 7 & 8. Frequently Asked Interview Questions + Example Answers */}
              <section className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
                <h2 className="text-base font-bold text-slate-50">
                  07 &amp; 08. Frequently Asked Interview Questions &amp; Example Answers
                </h2>
                <div className="mt-4 divide-y divide-slate-800/70">
                  {c.faq?.map((item, idx) => (
                    <div key={idx} className="py-4 first:pt-0 last:pb-0">
                      <p className="text-sm font-semibold text-slate-100">
                        Q{idx + 1}. {item.question}
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-slate-300">
                        <span className="font-medium text-emerald-400">Model Answer: </span>
                        {item.example_answer}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* 9 & 10. Common Mistakes & Quick Revision Notes */}
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
                  <h2 className="text-base font-bold text-slate-50">09. Common Mistakes</h2>
                  <ul className="mt-3 space-y-2 text-sm text-slate-300">
                    {c.common_mistakes?.map((m, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                        <span>{m}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-6">
                  <h2 className="text-base font-bold text-slate-50">10. Quick Revision Notes</h2>
                  <ul className="mt-3 space-y-2 text-sm text-slate-300">
                    {c.quick_revision_notes?.map((note, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>
          )}

          {/* Footer Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#0F172A] p-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!topic.prev_topic_id}
                onClick={() =>
                  topic.prev_topic_id && navigate(`/training/topic/${topic.prev_topic_id}`)
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Previous Topic
              </button>
              <button
                type="button"
                disabled={!topic.next_topic_id}
                onClick={() =>
                  topic.next_topic_id && navigate(`/training/topic/${topic.next_topic_id}`)
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
              >
                Next Topic
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/question-bank?search=${encodeURIComponent(topic.title)}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
              >
                Practice Questions
              </Link>
              <button
                type="button"
                onClick={handleToggleComplete}
                disabled={togglingComplete}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 whitespace-nowrap"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {topic.completed ? 'Completed' : 'Mark as Completed'}
              </button>
            </div>
          </div>
        </div>

        {/* AI Tutor Drawer / Column */}
        {tutorOpen && (
          <aside className="flex h-[600px] flex-col rounded-xl border border-slate-800/80 bg-[#0F172A] lg:col-span-4 lg:sticky lg:top-6">
            <div className="border-b border-slate-800 px-5 py-4">
              <h3 className="text-sm font-bold text-slate-100">AI Tutor · {topic.title}</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Ask clarifying questions about concepts, edge cases, or interview framing.
              </p>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {tutorMessages.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-800 p-4 text-xs text-slate-400">
                  Try asking: &ldquo;Give me a real-world analogy for {topic.title}&rdquo; or
                  &ldquo;What follow-up question do interviewers ask about this?&rdquo;
                </div>
              ) : (
                tutorMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`rounded-lg px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'ml-6 bg-violet-600/20 text-violet-100 border border-violet-500/30'
                        : 'mr-4 bg-[#080D1A] text-slate-200 border border-slate-800'
                    }`}
                  >
                    {msg.text}
                  </div>
                ))
              )}
              {tutorLoading && (
                <div className="text-xs text-slate-400">AI Tutor is thinking...</div>
              )}
            </div>

            <form onSubmit={handleAskTutor} className="border-t border-slate-800 p-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tutorInput}
                  onChange={(e) => setTutorInput(e.target.value)}
                  placeholder="Ask about this topic..."
                  className="flex-1 rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={tutorLoading || !tutorInput.trim()}
                  className="inline-flex items-center justify-center rounded-lg bg-violet-600 px-3 py-2 text-white hover:bg-violet-500 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
}
