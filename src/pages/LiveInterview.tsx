import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  SkipForward,
  UserCheck,
} from 'lucide-react';
import { api, ApiError } from '../services/api';
import type { AnswerEvaluation, InterviewReportData, InterviewSessionState } from '../types';

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function LiveInterview({ mode = 'live' }: { mode?: 'live' | 'report' }) {
  const { interviewId } = useParams<{ interviewId: string }>();
  const navigate = useNavigate();
  const sessionId = Number(interviewId);

  const [session, setSession] = useState<InterviewSessionState | null>(null);
  const [reportData, setReportData] = useState<InterviewReportData | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [latestEval, setLatestEval] = useState<AnswerEvaluation | null>(null);
  const [hasMoreQuestions, setHasMoreQuestions] = useState(true);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Interview timer & per-question timer
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [questionSeconds, setQuestionSeconds] = useState(0);

  // Optional Web Speech API voice dictation
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const speechSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    setLoading(true);
    setError(null);

    if (mode === 'report') {
      api
        .getInterviewReport(sessionId)
        .then((res) => {
          if (active) setReportData(res);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : 'Failed to load interview report.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      api
        .getInterviewSession(sessionId)
        .then((res) => {
          if (!active) return;
          if (res.status === 'completed' && res.has_report) {
            navigate(`/practice-interview/report/${sessionId}`, { replace: true });
            return;
          }
          setSession(res);
          const cur = res.current_question;
          if (cur?.evaluation) {
            setLatestEval(cur.evaluation);
          }
          setHasMoreQuestions(res.questions.length < res.total_questions);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : 'Failed to load interview session.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [sessionId, mode, navigate]);

  useEffect(() => {
    if (mode !== 'live' || !session || session.status !== 'in_progress') return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
      setQuestionSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [mode, session]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  function formatTimer(secs: number) {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  function toggleVoiceInput() {
    if (!speechSupported) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-US';
    rec.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript + ' ';
      }
      setAnswerText((prev) => (prev ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  }

  async function handleSubmitAnswer() {
    if (!session?.current_question || !answerText.trim()) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.submitAnswer({
        session_id: session.session_id,
        question_id: session.current_question.id,
        answer_text: answerText.trim(),
        time_taken_seconds: questionSeconds,
      });
      setSession(res.session);
      setLatestEval(res.evaluation);
      setHasMoreQuestions(res.has_more_questions);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to submit answer.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSkipQuestion() {
    if (!session?.current_question) return;
    setAdvancing(true);
    setError(null);
    try {
      const res = await api.skipQuestion(session.session_id, session.current_question.id);
      setSession(res.session);
      setAnswerText('');
      setLatestEval(null);
      setQuestionSeconds(0);
      if (res.has_more_questions) {
        const nextRes = await api.getNextQuestion(session.session_id);
        setSession(nextRes.session);
        setHasMoreQuestions(!nextRes.session_completed_ready);
      } else {
        await handleEndInterview();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to skip question.');
    } finally {
      setAdvancing(false);
    }
  }

  async function handleNextQuestion() {
    if (!session) return;
    setAdvancing(true);
    setError(null);
    try {
      const res = await api.getNextQuestion(session.session_id);
      if (res.session_completed_ready) {
        await handleEndInterview();
        return;
      }
      setSession(res.session);
      setAnswerText('');
      setLatestEval(null);
      setQuestionSeconds(0);
      setHasMoreQuestions(res.session.questions.length < res.session.total_questions);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load next question.');
    } finally {
      setAdvancing(false);
    }
  }

  async function handleEndInterview() {
    if (!session) return;
    setEnding(true);
    setError(null);
    try {
      const report = await api.endInterview(session.session_id);
      setReportData(report);
      navigate(`/practice-interview/report/${session.session_id}`, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to generate final report.');
    } finally {
      setEnding(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080D1A] text-sm text-slate-400">
        Loading interview workspace...
      </div>
    );
  }

  // FINAL REPORT VIEW
  if (mode === 'report' && reportData) {
    const r = reportData.report;
    return (
      <div className="min-h-screen bg-[#080D1A] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="flex flex-col gap-4 border-b border-slate-800 pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-medium text-violet-400">
                Final Interview Report · {reportData.interview_type} · {reportData.difficulty}
              </p>
              <h1 className="mt-1 text-2xl font-bold text-slate-50 sm:text-3xl">
                {reportData.job_role} Assessment
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                Experience Level: {reportData.experience_level}
                {reportData.ended_at
                  ? ` · Completed ${new Date(reportData.ended_at).toLocaleString()}`
                  : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/practice-interview"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-100 hover:bg-slate-800 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Start Another Interview
              </Link>
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 whitespace-nowrap"
              >
                Return to Dashboard
              </Link>
            </div>
          </div>

          {r ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-5">
                  <p className="text-xs text-slate-400">Overall Score</p>
                  <p className="mt-2 font-mono text-3xl font-bold text-violet-300 tabular-nums">
                    {r.overall_score}
                    <span className="text-sm text-slate-500">/100</span>
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-5">
                  <p className="text-xs text-slate-400">Technical Knowledge</p>
                  <p className="mt-2 font-mono text-3xl font-bold text-slate-50 tabular-nums">
                    {r.technical_score}
                    <span className="text-sm text-slate-500">/100</span>
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-5">
                  <p className="text-xs text-slate-400">Communication</p>
                  <p className="mt-2 font-mono text-3xl font-bold text-slate-50 tabular-nums">
                    {r.communication_score}
                    <span className="text-sm text-slate-500">/100</span>
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-5">
                  <p className="text-xs text-slate-400">Problem Solving</p>
                  <p className="mt-2 font-mono text-3xl font-bold text-slate-50 tabular-nums">
                    {r.problem_solving_score}
                    <span className="text-sm text-slate-500">/100</span>
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-6">
                <h2 className="text-base font-bold text-slate-100">Readiness Assessment</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{r.readiness_assessment}</p>
                <h3 className="mt-5 text-sm font-semibold text-slate-200">Answer Evaluation Summary</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{r.evaluation_summary}</p>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-6">
                  <h2 className="text-base font-bold text-emerald-300">Strengths</h2>
                  <ul className="mt-3 space-y-2 text-sm text-slate-300">
                    {r.strengths.map((s, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-6">
                  <h2 className="text-base font-bold text-amber-300">Areas to Strengthen</h2>
                  <ul className="mt-3 space-y-2 text-sm text-slate-300">
                    {r.weaknesses.map((w, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-6">
                  <h2 className="text-base font-bold text-slate-100">Topics Requiring Improvement</h2>
                  <ul className="mt-3 space-y-1.5 text-sm text-slate-300">
                    {r.topics_to_improve.map((t, i) => (
                      <li key={i}>· {t}</li>
                    ))}
                  </ul>
                  <h3 className="mt-5 text-sm font-bold text-slate-100">Recommended Study Topics</h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-violet-300">
                    {r.recommended_study_topics.map((t, i) => (
                      <li key={i}>· {t}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-6">
                  <h2 className="text-base font-bold text-slate-100">Personalized Preparation Plan</h2>
                  <div className="mt-3 divide-y divide-slate-800">
                    {r.preparation_plan.map((item, i) => (
                      <div key={i} className="py-2.5 first:pt-0 last:pb-0">
                        <p className="text-xs font-semibold text-violet-300">
                          {item.step} · {item.timeframe}
                        </p>
                        <p className="mt-0.5 text-sm text-slate-300">{item.action}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-6 text-sm text-slate-400">
              No final report generated for this session yet.
            </div>
          )}

          {/* Question-by-question review */}
          <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-6">
            <h2 className="mb-4 text-base font-bold text-slate-100">
              Question-by-Question Review &amp; Improved Answers
            </h2>
            <div className="space-y-6 divide-y divide-slate-800">
              {reportData.questions.map((q) => (
                <div key={q.id} className="pt-5 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-400">
                      Question {q.question_number} · {q.topic} · {q.difficulty}
                    </p>
                    {q.evaluation && (
                      <span className="font-mono text-sm font-bold text-violet-300 tabular-nums">
                        Score: {q.evaluation.score}/10
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-slate-100">{q.question_text}</p>

                  {q.answer ? (
                    <div className="mt-3 space-y-3">
                      <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-3.5">
                        <p className="text-xs font-medium text-slate-400">Your Answer</p>
                        <p className="mt-1 text-sm text-slate-200 whitespace-pre-wrap">
                          {q.answer.answer_text}
                        </p>
                      </div>
                      {q.evaluation && (
                        <div className="rounded-lg border border-emerald-500/20 bg-emerald-950/15 p-3.5">
                          <p className="text-xs font-medium text-emerald-300">
                            Suggested Improved Answer
                          </p>
                          <p className="mt-1 text-sm text-slate-200 whitespace-pre-wrap">
                            {q.evaluation.improved_answer}
                          </p>
                          <p className="mt-2 text-xs text-amber-300">
                            Tip: {q.evaluation.improvement_tip}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs italic text-slate-500">Skipped or not answered</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // LIVE FULL-SCREEN INTERVIEW WORKSPACE
  if (!session) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#080D1A] p-6 text-slate-200">
        <p className="text-sm text-rose-300">{error || 'Interview session not found.'}</p>
        <Link to="/practice-interview" className="mt-4 text-xs text-violet-400 hover:underline">
          Back to Practice Interview Setup
        </Link>
      </div>
    );
  }

  const currentQ = session.current_question;
  const progressPct = Math.round(
    (session.questions.length / Math.max(session.total_questions, 1)) * 100
  );

  return (
    <div className="min-h-screen bg-[#080D1A] text-slate-100 flex flex-col">
      {/* Top Interview Bar */}
      <header className="border-b border-slate-800 bg-[#0B1222] px-4 py-3.5 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-violet-400">
              {session.interview_type} · {session.experience_level} · {session.difficulty}
            </p>
            <h1 className="font-display text-lg font-bold text-slate-50">{session.job_role}</h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#080D1A] px-3 py-1.5 font-mono text-xs text-slate-200 tabular-nums">
              <Clock className="h-3.5 w-3.5 text-violet-400" />
              <span>{formatTimer(elapsedSeconds)}</span>
            </div>
            <button
              type="button"
              onClick={handleEndInterview}
              disabled={ending}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50 whitespace-nowrap"
            >
              <Flag className="h-3.5 w-3.5" />
              {ending ? 'Generating Report...' : 'End Interview'}
            </button>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mx-auto mt-3 max-w-6xl">
          <div className="mb-1 flex justify-between text-xs text-slate-400 tabular-nums">
            <span>
              Question {session.current_question_index} of {session.total_questions}
            </span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-violet-600 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8">
        {error && (
          <div className="mb-5 rounded-xl border border-rose-500/30 bg-rose-950/20 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: AI Interviewer Panel */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-6">
              <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-600/20 text-violet-300 border border-violet-500/30">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-100">AI Interviewer</h2>
                  <p className="text-xs text-slate-400">Powered by IBM watsonx.ai</p>
                </div>
              </div>

              {session.current_question_index === 1 && session.intro_message && (
                <p className="mt-4 text-xs leading-relaxed text-slate-400 border-b border-slate-800/70 pb-4">
                  {session.intro_message}
                </p>
              )}

              {currentQ && (
                <div className="mt-4">
                  <div className="mb-2 flex items-center gap-2 text-xs text-violet-300">
                    <span>Question {currentQ.question_number}</span>
                    <span aria-hidden="true">·</span>
                    <span>{currentQ.topic}</span>
                    <span aria-hidden="true">·</span>
                    <span>{currentQ.difficulty}</span>
                    {currentQ.is_followup && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-300">Follow-up</span>
                      </>
                    )}
                  </div>
                  <p className="text-base font-medium leading-relaxed text-slate-50">
                    {currentQ.question_text}
                  </p>
                </div>
              )}
            </div>

            {/* Question Navigator */}
            <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-5">
              <h3 className="mb-3 text-xs font-semibold tracking-wide text-slate-400">
                Session Questions
              </h3>
              <div className="space-y-2">
                {session.questions.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between text-xs text-slate-300"
                  >
                    <span className="truncate pr-2">
                      Q{q.question_number}. {q.topic}
                    </span>
                    <span className="font-mono tabular-nums shrink-0 text-slate-400">
                      {q.evaluation
                        ? `${q.evaluation.score}/10`
                        : q.is_skipped
                        ? 'Skipped'
                        : 'Active'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Candidate Answer & Evaluation */}
          <div className="space-y-5 lg:col-span-7">
            <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-6">
              <div className="mb-3 flex items-center justify-between">
                <label className="text-sm font-semibold text-slate-100">
                  Your Answer
                </label>
                {speechSupported && (
                  <button
                    type="button"
                    onClick={toggleVoiceInput}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      listening
                        ? 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                        : 'border-slate-700 bg-[#080D1A] text-slate-300 hover:text-white'
                    }`}
                  >
                    {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                    {listening ? 'Stop Voice Input' : 'Voice Input'}
                  </button>
                )}
              </div>

              <textarea
                rows={8}
                disabled={Boolean(latestEval) || submitting}
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Structure your answer clearly: define key concepts, explain trade-offs, and cite concrete examples..."
                className="w-full rounded-lg border border-slate-700 bg-[#080D1A] p-4 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none disabled:opacity-75"
              />

              {!latestEval && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleSkipQuestion}
                    disabled={advancing || submitting}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    Skip Question
                  </button>

                  <button
                    type="button"
                    onClick={handleSubmitAnswer}
                    disabled={submitting || !answerText.trim()}
                    className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {submitting ? 'Evaluating Answer...' : 'Submit Answer'}
                  </button>
                </div>
              )}
            </div>

            {/* Evaluation Feedback Card */}
            {latestEval && (
              <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-50">Answer Evaluation</h3>
                    <p className="text-xs text-slate-400">Real-time feedback from IBM watsonx.ai</p>
                  </div>
                  <div className="font-mono text-2xl font-bold text-violet-300 tabular-nums">
                    {latestEval.score}/10
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ['Technical', latestEval.technical_correctness],
                    ['Relevance', latestEval.relevance],
                    ['Clarity', latestEval.clarity],
                    ['Completeness', latestEval.completeness],
                  ].map(([label, val]) => (
                    <div key={String(label)} className="rounded-lg border border-slate-800 bg-[#080D1A] p-3">
                      <p className="text-[11px] text-slate-400">{label}</p>
                      <p className="mt-1 font-mono text-base font-bold text-slate-100 tabular-nums">
                        {val}/10
                      </p>
                    </div>
                  ))}
                </div>

                <div className="space-y-3 text-sm">
                  <div>
                    <p className="text-xs font-semibold text-emerald-400">What You Did Well</p>
                    <p className="mt-1 text-slate-300">{latestEval.did_well}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-amber-300">What Was Missing</p>
                    <p className="mt-1 text-slate-300">{latestEval.missing_points}</p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-4">
                    <p className="text-xs font-semibold text-violet-300">Suggested Improved Answer</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-200 whitespace-pre-wrap">
                      {latestEval.improved_answer}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-400">Quick Improvement Tip</p>
                    <p className="mt-0.5 text-slate-300">{latestEval.improvement_tip}</p>
                  </div>
                </div>

                <div className="flex justify-end border-t border-slate-800 pt-4">
                  {hasMoreQuestions ? (
                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      disabled={advancing}
                      className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                    >
                      {advancing ? 'Generating Next Question...' : 'Continue to Next Question'}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleEndInterview}
                      disabled={ending}
                      className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                    >
                      {ending ? 'Compiling Final Report...' : 'Finish & View Final Report'}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
