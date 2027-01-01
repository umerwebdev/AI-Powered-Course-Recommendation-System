"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import Navbar from "../../../components/Navbar";
import { api, ApiError } from "@/lib/api";
import { loginUrl, useAuth } from "@/lib/auth";
import { ChallengeLink, difficultyColors } from "@/lib/courses";

interface Test {
  kind: "quiz" | "code";
  skill: { slug: string; name: string };
  passed: boolean;
  /** Set when the challenges must be solved in one language */
  language?: "python" | "javascript" | null;
  questions?: { id: number; question: string; options: string[] }[];
  pass_mark?: number;
  best_score?: number | null;
  challenges?: ChallengeLink[];
}

interface Result {
  score: number;
  total: number;
  pass_mark: number;
  passed: boolean;
  wrong: number[];
}

export default function CourseTestPage() {
  const { id } = useParams<{ id: string }>();
  const { user, ready } = useAuth();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [test, setTest] = useState<Test | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const userId = user?.id;

  useEffect(() => {
    if (!ready) return;
    let current = true;
    api<{ course: { title: string }; test: Test }>(`/api/courses/${encodeURIComponent(id)}/test`)
      .then(data => { if (current) { setTitle(data.course.title); setTest(data.test); } })
      .catch(err => {
        if (current) setLoadError(err instanceof ApiError ? err.message : "Could not load the test. Make sure the backend is running.");
      });
    return () => { current = false; };
  }, [id, ready, userId]);

  const submit = async () => {
    if (!user) { router.push(loginUrl(`/course/${id}/test`)); return; }
    setBusy(true);
    setError("");
    try {
      const marked = await api<Result>(`/api/courses/${id}/test`, { method: "POST", body: { answers } });
      setResult(marked);
      if (marked.passed) setTest(prev => prev && { ...prev, passed: true });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reach the server. Your answers are still here, so please try again.");
    } finally {
      setBusy(false);
    }
  };

  const retry = () => {
    // Keep the right answers and clear the wrong ones
    setAnswers(prev => Object.fromEntries(Object.entries(prev).filter(([q]) => !result?.wrong.includes(Number(q)))));
    setResult(null);
  };

  const questions = test?.questions || [];
  const answered = Object.keys(answers).length;

  return (
    <div className="min-h-screen">
      <div className="aurora" />
      <Navbar />
      <main className="relative z-10 pt-24 pb-20 max-w-3xl mx-auto px-4">
        <Link href={`/course/${id}`} className="text-slate-400 hover:text-white text-sm">← Back to course</Link>
        {loadError && <p role="alert" className="text-slate-300 mt-8">{loadError}</p>}
        {!test && !loadError && <p className="text-slate-400 mt-8">Loading test…</p>}

        {test && (
          <>
            <h1 className="text-2xl md:text-3xl font-bold text-white mt-5 mb-2">{test.skill.name} test</h1>
            <p className="text-slate-400 mb-6 break-words">For {title}</p>

            {test.passed && !result && (
              <p className="rounded-xl border border-green-500/30 bg-green-500/10 text-green-300 px-4 py-3 mb-6">
                You passed this test. It counts for every course that teaches {test.skill.name}.
              </p>
            )}

            {test.kind === "code" && (
              <>
                <p className="text-slate-300 mb-5">Solve both challenges in {test.language === "python" ? "Python" : test.language === "javascript" ? "JavaScript" : "Python or JavaScript"} to pass.</p>
                <div className="space-y-3">
                  {test.challenges!.map(c => (
                    <Link key={c.slug} href={`/challenges/${c.slug}?course=${id}${test.language ? `&language=${test.language}` : ""}`}
                      className="glass glass-hover rounded-2xl p-5 flex items-center justify-between gap-4 border border-blue-500/15">
                      <span>
                        <span className="text-white font-semibold block">{c.title}</span>
                        <span className={`text-sm capitalize ${difficultyColors[c.difficulty] || "text-slate-400"}`}>{c.difficulty}</span>
                      </span>
                      <span className={c.solved ? "text-green-400 text-sm font-medium" : "text-blue-400 text-sm font-medium"}>
                        {c.solved ? "Solved ✓" : "Start"}
                      </span>
                    </Link>
                  ))}
                </div>
              </>
            )}

            {test.kind === "quiz" && (
              <>
                {result ? (
                  <div role="status" className={`rounded-2xl border p-6 mb-6 ${result.passed ? "border-green-500/30 bg-green-500/10" : "border-amber-500/30 bg-amber-500/10"}`}>
                    <h2 className="text-xl font-bold text-white mb-1">{result.passed ? "You passed" : "Not passed yet"}</h2>
                    <p className="text-slate-300">
                      {result.score} of {result.total} correct. You need {result.pass_mark} to pass.
                    </p>
                    <div className="flex flex-wrap gap-3 mt-4">
                      {result.wrong.length > 0 && (
                        <button onClick={retry} className={`${result.passed ? "btn-ghost" : "btn-primary"} px-5 py-2.5 text-sm`}><span>Try the wrong ones again</span></button>
                      )}
                      {result.passed && <Link href="/my-learning" className="btn-primary px-5 py-2.5 text-sm"><span>My Learning</span></Link>}
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-300 mb-6">
                    {questions.length} questions. Answer {test.pass_mark} correctly to pass.
                    {typeof test.best_score === "number" && ` Your best score is ${test.best_score}.`}
                  </p>
                )}

                <ol className="space-y-5">
                  {questions.map((q, i) => {
                    const wrong = result?.wrong.includes(q.id);
                    return (
                      <li key={q.id} className={`glass rounded-2xl p-5 border ${result ? (wrong ? "border-red-500/40" : "border-green-500/40") : "border-blue-500/15"}`}>
                        <fieldset disabled={Boolean(result) || busy}>
                          <legend className="text-white font-semibold mb-3">{i + 1}. {q.question}</legend>
                          {q.options.map(option => (
                            <label key={option} className="flex items-start gap-3 py-2 text-slate-300 cursor-pointer">
                              <input type="radio" name={`q${q.id}`} checked={answers[q.id] === option}
                                onChange={() => setAnswers(prev => ({ ...prev, [q.id]: option }))} className="mt-1 accent-blue-500 flex-none" />
                              <span>{option}</span>
                            </label>
                          ))}
                        </fieldset>
                        {result && <p className={`text-sm mt-2 ${wrong ? "text-red-400" : "text-green-400"}`}>{wrong ? "Not correct" : "Correct"}</p>}
                      </li>
                    );
                  })}
                </ol>

                {!result && (
                  <div className="mt-6 flex flex-wrap items-center gap-4">
                    <button onClick={submit} disabled={busy || (Boolean(user) && answered < questions.length)}
                      className="btn-primary px-8 py-3 disabled:opacity-50">
                      <span>{!user && ready ? "Sign in to take the test" : busy ? "Marking…" : "Submit answers"}</span>
                    </button>
                    <span className="text-slate-400 text-sm">{answered} of {questions.length} answered</span>
                  </div>
                )}
                {error && <p role="alert" className="text-red-400 text-sm mt-3">{error}</p>}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
