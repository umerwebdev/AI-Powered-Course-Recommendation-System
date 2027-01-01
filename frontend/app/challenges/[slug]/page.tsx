"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import Navbar from "../../components/Navbar";
import { API_BASE_URL, getAuthHeaders } from "@/lib/api";
import { loginUrl } from "@/lib/auth";
import { platformNames, priceLabel } from "@/lib/courses";

// Dynamically import Monaco Editor to avoid SSR issues
const Editor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

interface TestCase {
  input: any;
  expected: any;
  hidden?: boolean;
}

interface Example {
  input: string;
  output: string;
  explanation?: string;
}

interface ProblemDetail {
  id: number;
  slug: string;
  title: string;
  difficulty: "easy" | "medium" | "hard";
  tags: string[];
  skills: { slug: string; name: string }[];
  courses: { id: number; title: string; platform: string; price: number }[];
  description: string;
  examples: Example[];
  constraints: string[];
  starter_python: string;
  starter_javascript: string;
  entry_point: string;
  sample_test_cases: TestCase[];
  solved: boolean;
  last_solve?: {
    language: string;
    code: string;
    solved_at: string;
  } | null;
}

interface SubmissionItem {
  id: number;
  language: string;
  status: string;
  runtime_ms: number;
  passed_cases: number;
  total_cases: number;
  submitted_at: string;
}

interface RunCaseResult {
  passed: boolean;
  input: any;
  expected: any;
  actual: any;
  error?: string | null;
  hidden?: boolean;
}

interface RunResult {
  status: string;
  passed: boolean;
  passed_count: number;
  total_count: number;
  runtime_ms: number;
  stdout?: string;
  stderr?: string;
  results: RunCaseResult[];
  error?: string | null;
  is_new_solve?: boolean;
}

const diffColors = {
  easy:   { text: "#22c55e", bg: "rgba(34,197,94,0.12)", border: "rgba(34,197,94,0.25)", label: "Easy" },
  medium: { text: "#f59e0b", bg: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.25)", label: "Medium" },
  hard:   { text: "#ef4444", bg: "rgba(239,68,68,0.12)", border: "rgba(239,68,68,0.25)", label: "Hard" },
};

/** Shows `code` and **bold** in challenge descriptions. */
function formatText(text: string) {
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/).map((part, i) => {
    if (i % 2 === 0) return part;
    return part.startsWith("`")
      ? <code key={i} className="font-mono text-cyan-300 bg-blue-950/60 px-1 rounded">{part.slice(1, -1)}</code>
      : <strong key={i} className="text-white">{part.slice(2, -2)}</strong>;
  });
}

export default function ProblemSolvingPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = use(params);
  const slug = resolvedParams.slug;

  const [problem, setProblem] = useState<ProblemDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [language, setLanguage] = useState<"python" | "javascript">("python");
  const [code, setCode] = useState<string>("");
  const [activeLeftTab, setActiveLeftTab] = useState<"description" | "submissions">("description");
  const [outputTab, setOutputTab] = useState<"testcases" | "results">("testcases");
  const [selectedCaseIdx, setSelectedCaseIdx] = useState(0);

  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [runResult, setRunResult] = useState<RunResult | null>(null);

  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [celebration, setCelebration] = useState(false);
  const [loginPrompt, setLoginPrompt] = useState(false);

  // Set when the learner came from a course, so they can go back to it
  const [courseId, setCourseId] = useState<string | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("course");
    setCourseId(id && /^\d+$/.test(id) ? id : null);
  }, []);
  const back = courseId ? { href: `/course/${courseId}`, label: "Course" } : { href: "/challenges", label: "Problems" };

  // Fetch problem details
  useEffect(() => {
    async function loadProblem() {
      setLoading(true);
      try {
        const token = typeof window !== "undefined" ? localStorage.getItem("cf_token") : null;
        const res = await fetch(`${API_BASE_URL}/api/problems/${slug}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) {
          throw new Error("Failed to load problem");
        }
        const data: ProblemDetail = await res.json();
        setProblem(data);

        // Start with the last answer, unless a course test asks for the other language
        const asked = new URLSearchParams(window.location.search).get("language");
        const solvedIn = data.last_solve?.code ? data.last_solve.language.toLowerCase() : null;
        const lang = (asked || solvedIn) === "javascript" ? "javascript" : "python";
        setLanguage(lang);
        setCode(data.last_solve && solvedIn === lang ? data.last_solve.code
          : lang === "javascript" ? data.starter_javascript : data.starter_python);
      } catch (err: any) {
        setError(err.message || "Problem not found");
      } finally {
        setLoading(false);
      }
    }
    loadProblem();
  }, [slug]);

  // Update starter code when language toggles if code hasn't been heavily customized
  const handleLanguageChange = (newLang: "python" | "javascript") => {
    setLanguage(newLang);
    if (!problem) return;
    if (newLang === "python") {
      setCode(problem.starter_python);
    } else {
      setCode(problem.starter_javascript);
    }
  };

  // Reset code to starter template
  const handleResetCode = () => {
    if (!problem) return;
    if (confirm("Reset editor to initial starter code?")) {
      setCode(language === "python" ? problem.starter_python : problem.starter_javascript);
    }
  };

  // Fetch submissions tab
  const fetchSubmissions = async () => {
    setLoadingSubs(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/problems/${slug}/submissions`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setSubmissions(data.submissions || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSubs(false);
    }
  };

  useEffect(() => {
    if (activeLeftTab === "submissions") {
      fetchSubmissions();
    }
  }, [activeLeftTab]);

  // Run code against sample test cases
  const handleRunCode = async () => {
    if (!code.trim()) return;
    if (!localStorage.getItem("cf_token")) {
      setLoginPrompt(true);
      return;
    }
    setIsRunning(true);
    setOutputTab("results");
    setRunResult(null);

    try {
      const res = await fetch(`${API_BASE_URL}/api/problems/${slug}/run`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ code, language }),
      });
      if (res.status === 401) {
        setLoginPrompt(true);
        return;
      }
      const data = await res.json();
      setRunResult(data);
      setSelectedCaseIdx(0);
    } catch (err: any) {
      setRunResult({
        status: "Network Error",
        passed: false,
        passed_count: 0,
        total_count: 0,
        runtime_ms: 0,
        results: [],
        error: err.message || "Failed to reach code execution server.",
      });
    } finally {
      setIsRunning(false);
    }
  };

  // Submit code against all test cases
  const handleSubmitCode = async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("cf_token") : null;
    if (!token) {
      setLoginPrompt(true);
      return;
    }

    if (!code.trim()) return;
    setIsSubmitting(true);
    setOutputTab("results");
    setRunResult(null);

    try {
      const res = await fetch(`${API_BASE_URL}/api/problems/${slug}/submit`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ code, language }),
      });

      if (res.status === 401) {
        setLoginPrompt(true);
        return;
      }

      const data = await res.json();
      setRunResult(data);
      setSelectedCaseIdx(0);

      if (data.status === "Accepted") {
        setCelebration(true);
        if (problem) {
          setProblem({ ...problem, solved: true });
        }
      }
    } catch (err: any) {
      setRunResult({
        status: "Network Error",
        passed: false,
        passed_count: 0,
        total_count: 0,
        runtime_ms: 0,
        results: [],
        error: err.message || "Failed to submit code.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: "var(--blue-950)" }}>
        <Navbar />
        <div className="flex-1 flex items-center justify-center pt-16">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-slate-400 text-sm">Loading challenge environment…</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !problem) {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: "var(--blue-950)" }}>
        <Navbar />
        <div className="flex-1 flex items-center justify-center pt-16 px-4">
          <div className="glass max-w-md w-full p-8 rounded-2xl text-center border border-red-500/20">
            <span className="text-5xl block mb-4">⚠️</span>
            <h2 className="text-xl font-bold text-white mb-2">Problem Not Found</h2>
            <p className="text-slate-400 text-sm mb-6">{error || "The requested problem does not exist."}</p>
            <Link href="/challenges" className="btn-primary inline-flex items-center gap-2">
              ← Return to Problems
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const diff = diffColors[problem.difficulty] || diffColors.easy;
  const sampleCases = problem.sample_test_cases || [];

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--blue-950)" }}>
      <Navbar />

      {/* Login Prompt Modal */}
      {loginPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="glass max-w-sm w-full p-6 rounded-2xl border border-blue-500/30 text-center shadow-2xl">
            <span className="text-4xl mb-3 block">🔐</span>
            <h3 className="text-lg font-bold text-white mb-2">Sign In to Run Code</h3>
            <p className="text-slate-300 text-xs mb-6">
              Sign in to run your code and save your solutions to your profile.
            </p>
            <div className="flex gap-3">
              <Link href={loginUrl(`/challenges/${slug}${courseId ? `?course=${courseId}` : ""}`)} className="btn-primary flex-1 text-xs py-2 text-center">
                Sign In
              </Link>
              <button
                onClick={() => setLoginPrompt(false)}
                className="btn-ghost justify-center flex-1 text-xs py-2"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {celebration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="glass max-w-md w-full p-8 rounded-3xl border border-green-500/40 text-center shadow-2xl relative overflow-hidden"
            style={{ background: "linear-gradient(180deg, rgba(16,185,129,0.15) 0%, rgba(10,22,40,0.95) 100%)" }}>
            <div className="text-6xl mb-3 animate-bounce">🎉</div>
            <span className="badge badge-green mb-2">Problem Solved</span>
            <h2 className="text-2xl font-extrabold text-white mb-2">Accepted!</h2>
            <p className="text-slate-300 text-sm mb-4">
              Outstanding work! Your solution passed all test cases and has been recorded on your profile.
            </p>

            <div className="glass rounded-xl p-4 mb-6 grid grid-cols-2 gap-4 border border-green-500/20">
              <div>
                <span className="text-slate-400 text-xs block">Runtime</span>
                <span className="text-green-400 font-bold text-lg">{runResult?.runtime_ms || 0} ms</span>
              </div>
              <div>
                <span className="text-slate-400 text-xs block">Test Cases</span>
                <span className="text-white font-bold text-lg">{runResult?.passed_count}/{runResult?.total_count} Passed</span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setCelebration(false)}
                className="btn-primary justify-center flex-1 py-2.5 text-xs font-semibold"
              >
                Keep Coding
              </button>
              <Link
                href={courseId ? `/course/${courseId}/test` : "/challenges"}
                className="btn-ghost justify-center flex-1 py-2.5 text-xs font-semibold text-center"
              >
                {courseId ? "Back to course test" : "More problems"}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main IDE Container */}
      <div className="flex-1 flex flex-col pt-16 h-[calc(100vh)] overflow-hidden">
        
        {/* Top Control Bar */}
        <header className="min-h-14 py-2 border-b border-blue-900/30 px-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 shrink-0"
          style={{ background: "rgba(10,22,40,0.85)", backdropFilter: "blur(12px)" }}>
          
          {/* Breadcrumb + Problem Title */}
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href={back.href}
              className="text-slate-400 hover:text-white text-xs flex items-center gap-1 font-medium transition-colors shrink-0"
            >
              <span>←</span> {back.label}
            </Link>
            <div className="h-4 w-px bg-blue-900/50 shrink-0" />
            <span className="text-slate-200 font-bold text-sm truncate">{problem.title}</span>
            <span
              className="text-xs px-2 py-0.5 rounded-full font-semibold shrink-0"
              style={{ color: diff.text, background: diff.bg, border: `1px solid ${diff.border}` }}
            >
              {diff.label}
            </span>
            {problem.solved && (
              <span className="text-green-400 text-xs flex items-center gap-1 font-medium shrink-0 bg-green-500/10 px-2 py-0.5 rounded-full border border-green-500/20">
                <span>✓</span> Solved
              </span>
            )}
          </div>

          {/* Center / Right controls */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Language Selector */}
            <div className="relative">
              <select
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value as any)}
                aria-label="Language"
                className="input-dark !w-28 sm:!w-44 text-xs py-1.5 pl-3 pr-8 rounded-lg cursor-pointer font-medium"
                style={{ background: "rgba(15,31,56,0.9)", border: "1px solid rgba(56,189,248,0.2)" }}
              >
                <option value="python">Python 3</option>
                <option value="javascript">JavaScript (Node)</option>
              </select>
            </div>

            {/* Reset Code */}
            <button
              onClick={handleResetCode}
              title="Reset Code"
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-blue-900/40 transition-colors"
            >
              <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>

            {/* Run Code Button */}
            <button
              onClick={handleRunCode}
              disabled={isRunning || isSubmitting}
              className="btn-ghost justify-center text-xs !px-3.5 !py-1.5 flex items-center gap-1.5 font-medium disabled:opacity-50"
            >
              {isRunning ? (
                <>
                  <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Running…</span>
                </>
              ) : (
                <>
                  <span className="text-blue-400">▶</span>
                  <span>Run</span>
                </>
              )}
            </button>

            {/* Submit Button */}
            <button
              onClick={handleSubmitCode}
              disabled={isRunning || isSubmitting}
              className="text-xs px-4 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 text-white transition-all shadow-lg hover:shadow-green-500/20 disabled:opacity-50"
              style={{
                background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                border: "1px solid rgba(16,185,129,0.4)"
              }}
            >
              {isSubmitting ? (
                <>
                  <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Submitting…</span>
                </>
              ) : (
                <>
                  <span>Submit</span>
                  <span className="hidden sm:inline">🚀</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Split Screen Workspace */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          
          {/* Left Panel: Description & Submissions */}
          <div className="w-full lg:w-1/2 flex flex-col border-b lg:border-b-0 lg:border-r border-blue-900/30 overflow-hidden"
            style={{ background: "rgba(10,22,40,0.5)" }}>
            
            {/* Tabs Bar */}
            <div className="flex border-b border-blue-900/30 px-4 shrink-0" style={{ background: "rgba(15,31,56,0.5)" }}>
              <button
                onClick={() => setActiveLeftTab("description")}
                className={`py-2.5 px-3 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
                  activeLeftTab === "description"
                    ? "border-blue-400 text-blue-300"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <span>📄</span> Description
              </button>
              <button
                onClick={() => setActiveLeftTab("submissions")}
                className={`py-2.5 px-3 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
                  activeLeftTab === "submissions"
                    ? "border-blue-400 text-blue-300"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <span>⏱️</span> Submissions
              </button>
            </div>

            {/* Left Content Area (Scrollable) */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {activeLeftTab === "description" ? (
                <>
                  {/* Problem Title & Meta */}
                  <div>
                    <h1 className="text-2xl font-bold text-white mb-2">{problem.title}</h1>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="text-xs px-2.5 py-0.5 rounded-full font-semibold"
                        style={{ color: diff.text, background: diff.bg, border: `1px solid ${diff.border}` }}
                      >
                        {diff.label}
                      </span>
                      <div className="flex flex-wrap gap-1 ml-auto">
                        {problem.tags.map((t) => (
                          <span
                            key={t}
                            className="text-xs px-2 py-0.5 rounded-md bg-blue-950/70 border border-blue-900/40 text-slate-400"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Problem Description */}
                  <div className="text-slate-300 text-sm leading-relaxed whitespace-pre-line">
                    {formatText(problem.description)}
                  </div>

                  {/* Examples */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Examples</h3>
                    {problem.examples.map((ex, i) => (
                      <div
                        key={i}
                        className="glass rounded-xl p-4 border border-blue-900/30 text-xs space-y-1.5"
                        style={{ background: "rgba(15,31,56,0.6)" }}
                      >
                        <div className="font-semibold text-slate-200 mb-1">Example {i + 1}:</div>
                        <div>
                          <span className="text-slate-400 font-medium">Input: </span>
                          <code className="text-cyan-300 font-mono">{ex.input}</code>
                        </div>
                        <div>
                          <span className="text-slate-400 font-medium">Output: </span>
                          <code className="text-emerald-300 font-mono">{ex.output}</code>
                        </div>
                        {ex.explanation && (
                          <div className="text-slate-400 pt-1">
                            <span className="font-medium text-slate-300">Explanation: </span>
                            {ex.explanation}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Constraints */}
                  {problem.constraints && problem.constraints.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Constraints</h3>
                      <ul className="space-y-1.5 text-xs text-slate-300">
                        {problem.constraints.map((c, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="text-blue-400 font-mono">•</span>
                            <code className="font-mono text-slate-300 bg-blue-950/60 px-1.5 py-0.5 rounded border border-blue-900/30">
                              {c}
                            </code>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Courses that teach this */}
                  {problem.courses.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Courses that teach this</h3>
                      {problem.courses.map(c => (
                        <Link key={c.id} href={`/course/${c.id}`}
                          className="glass glass-hover rounded-xl p-3 border border-blue-900/30 flex items-center justify-between gap-3 text-xs">
                          <span className="text-slate-200 font-medium">{c.title}</span>
                          <span className="text-slate-400 shrink-0">{platformNames[c.platform] || c.platform} · {priceLabel(c.price)}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                /* Submissions History */
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">Your Past Submissions</h3>
                    <button
                      onClick={fetchSubmissions}
                      className="text-xs text-blue-400 hover:text-blue-300"
                    >
                      Refresh
                    </button>
                  </div>

                  {loadingSubs ? (
                    <div className="text-center py-10">
                      <div className="w-6 h-6 border-2 border-blue-400 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                      <span className="text-xs text-slate-400">Loading submissions…</span>
                    </div>
                  ) : submissions.length === 0 ? (
                    <div className="text-center py-12 text-slate-400 text-xs glass rounded-xl border border-blue-900/20 p-6">
                      <p className="text-3xl mb-2">📋</p>
                      <p>No submissions recorded for this problem yet.</p>
                      <p className="text-slate-500 mt-1">Submit your code to see results here.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {submissions.map((sub) => {
                        const isAcc = sub.status === "Accepted";
                        return (
                          <div
                            key={sub.id}
                            className="glass rounded-xl p-3.5 border text-xs flex items-center justify-between transition-all"
                            style={{
                              borderColor: isAcc ? "rgba(34,197,94,0.25)" : "rgba(239,68,68,0.2)",
                              background: isAcc ? "rgba(34,197,94,0.04)" : "rgba(239,68,68,0.03)",
                            }}
                          >
                            <div className="flex items-center gap-3">
                              <span className={`text-base font-bold ${isAcc ? "text-green-400" : "text-red-400"}`}>
                                {isAcc ? "✓" : "✗"}
                              </span>
                              <div>
                                <span className={`font-semibold ${isAcc ? "text-green-400" : "text-red-400"}`}>
                                  {sub.status}
                                </span>
                                <div className="text-slate-500 text-[10px] mt-0.5 capitalize">
                                  {sub.language} • {new Date(sub.submitted_at).toLocaleDateString()} at {new Date(sub.submitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </div>
                              </div>
                            </div>

                            <div className="text-right">
                              <span className="font-mono text-slate-300 font-medium">{sub.runtime_ms} ms</span>
                              <div className="text-slate-400 text-[10px]">
                                {sub.passed_cases}/{sub.total_cases} passed
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Panel: Code Editor + Test Runner Console */}
          <div className="w-full lg:w-1/2 flex flex-col overflow-hidden bg-[#1e1e1e]">
            
            {/* Top Editor Window */}
            <div className="flex-1 relative overflow-hidden min-h-[300px]">
              <Editor
                height="100%"
                language={language === "python" ? "python" : "javascript"}
                value={code}
                onChange={(val) => setCode(val || "")}
                theme="vs-dark"
                options={{
                  fontSize: 14,
                  fontFamily: "'Fira Code', 'Consolas', 'Courier New', monospace",
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  lineNumbers: "on",
                  roundedSelection: false,
                  automaticLayout: true,
                  tabSize: language === "python" ? 4 : 2,
                  padding: { top: 12, bottom: 12 },
                  renderLineHighlight: "all",
                }}
              />
            </div>

            {/* Bottom Console / Test Results Panel */}
            <div className="h-64 border-t border-blue-900/40 flex flex-col shrink-0"
              style={{ background: "rgba(10,22,40,0.95)" }}>
              
              {/* Console Tabs Header */}
              <div className="flex items-center justify-between border-b border-blue-900/30 px-4 shrink-0"
                style={{ background: "rgba(15,31,56,0.6)" }}>
                <div className="flex">
                  <button
                    onClick={() => setOutputTab("testcases")}
                    className={`py-2 px-3 text-xs font-semibold border-b-2 transition-all ${
                      outputTab === "testcases"
                        ? "border-blue-400 text-blue-300"
                        : "border-transparent text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Test Cases
                  </button>
                  <button
                    onClick={() => setOutputTab("results")}
                    className={`py-2 px-3 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
                      outputTab === "results"
                        ? "border-blue-400 text-blue-300"
                        : "border-transparent text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <span>Test Result</span>
                    {runResult && (
                      <span className={`w-2 h-2 rounded-full ${runResult.passed ? "bg-green-400" : "bg-red-400"}`} />
                    )}
                  </button>
                </div>

                {runResult && (
                  <div className="text-[11px] text-slate-400 flex items-center gap-2">
                    <span>Runtime: <strong className="text-slate-200 font-mono">{runResult.runtime_ms} ms</strong></span>
                  </div>
                )}
              </div>

              {/* Console Body */}
              <div className="flex-1 overflow-y-auto p-4 text-xs">
                {outputTab === "testcases" ? (
                  /* Test Cases Viewer */
                  <div className="space-y-3">
                    {/* Case Pills */}
                    <div className="flex gap-2">
                      {sampleCases.map((_, i) => (
                        <button
                          key={i}
                          onClick={() => setSelectedCaseIdx(i)}
                          className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                            selectedCaseIdx === i
                              ? "bg-blue-600/30 text-blue-300 border border-blue-500/40"
                              : "bg-blue-950/40 text-slate-400 hover:text-slate-200 border border-blue-900/20"
                          }`}
                        >
                          Case {i + 1}
                        </button>
                      ))}
                    </div>

                    {sampleCases[selectedCaseIdx] && (
                      <div className="glass rounded-xl p-3 border border-blue-900/30 space-y-2 font-mono text-[11px]"
                        style={{ background: "rgba(15,31,56,0.4)" }}>
                        <div>
                          <span className="text-slate-400 block mb-1">Input:</span>
                          <div className="bg-slate-950/70 p-2 rounded-lg text-cyan-300 border border-blue-900/30">
                            {JSON.stringify(sampleCases[selectedCaseIdx].input)}
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-400 block mb-1">Expected Output:</span>
                          <div className="bg-slate-950/70 p-2 rounded-lg text-emerald-300 border border-blue-900/30">
                            {JSON.stringify(sampleCases[selectedCaseIdx].expected)}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Test Results Viewer */
                  <div>
                    {!runResult ? (
                      <div className="text-center py-8 text-slate-400">
                        <p className="text-2xl mb-1">⚡</p>
                        <p>Click <strong>Run</strong> to test your code against sample cases.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {/* Status Header Banner */}
                        <div className="flex items-center justify-between pb-2 border-b border-blue-900/30">
                          <div className="flex items-center gap-2">
                            <span className={`text-base font-bold ${runResult.passed ? "text-green-400" : "text-red-400"}`}>
                              {runResult.status === "Accepted" ? "✓" : "✗"}
                            </span>
                            <span className={`text-sm font-bold ${runResult.passed ? "text-green-400" : "text-red-400"}`}>
                              {runResult.status}
                            </span>
                          </div>
                          <span className="text-slate-400 text-xs font-mono">
                            {runResult.passed_count} / {runResult.total_count} test cases passed
                          </span>
                        </div>

                        {/* Top-level Error if any */}
                        {runResult.error && (
                          <div className="p-2.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 font-mono text-[11px] whitespace-pre-wrap">
                            {runResult.error}
                          </div>
                        )}

                        {/* Per-case Pills */}
                        {runResult.results && runResult.results.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex gap-2">
                              {runResult.results.map((r, i) => (
                                <button
                                  key={i}
                                  onClick={() => setSelectedCaseIdx(i)}
                                  className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
                                    selectedCaseIdx === i
                                      ? "bg-blue-600/30 text-blue-300 border border-blue-500/40"
                                      : "bg-blue-950/40 text-slate-400 hover:text-slate-200 border border-blue-900/20"
                                  }`}
                                >
                                  <span className={r.passed ? "text-green-400" : "text-red-400"}>
                                    {r.passed ? "✓" : "✗"}
                                  </span>
                                  <span>Case {i + 1}</span>
                                </button>
                              ))}
                            </div>

                            {runResult.results[selectedCaseIdx]?.hidden ? (
                              <p className="text-slate-300">
                                This case is hidden. {runResult.results[selectedCaseIdx].error || (runResult.results[selectedCaseIdx].passed ? "Your code passed it." : "Your code returned the wrong answer. Check empty, very large and unusual inputs.")}
                              </p>
                            ) : runResult.results[selectedCaseIdx] && (
                              <div className="glass rounded-xl p-3 border border-blue-900/30 space-y-2 font-mono text-[11px]"
                                style={{ background: "rgba(15,31,56,0.4)" }}>
                                <div>
                                  <span className="text-slate-400 block mb-1">Input:</span>
                                  <div className="bg-slate-950/70 p-2 rounded-lg text-cyan-300 border border-blue-900/30">
                                    {JSON.stringify(runResult.results[selectedCaseIdx].input)}
                                  </div>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <span className="text-slate-400 block mb-1">Your Output:</span>
                                    <div className={`p-2 rounded-lg border ${
                                      runResult.results[selectedCaseIdx].passed
                                        ? "bg-green-950/30 text-green-300 border-green-500/30"
                                        : "bg-red-950/30 text-red-300 border-red-500/30"
                                    }`}>
                                      {JSON.stringify(runResult.results[selectedCaseIdx].actual)}
                                    </div>
                                  </div>
                                  <div>
                                    <span className="text-slate-400 block mb-1">Expected Output:</span>
                                    <div className="bg-slate-950/70 p-2 rounded-lg text-emerald-300 border border-blue-900/30">
                                      {JSON.stringify(runResult.results[selectedCaseIdx].expected)}
                                    </div>
                                  </div>
                                </div>
                                {runResult.results[selectedCaseIdx].error && (
                                  <div className="text-red-400 text-[10px] mt-1">
                                    Error: {runResult.results[selectedCaseIdx].error}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* User stdout (debug prints) */}
                        {runResult.stdout && (
                          <div className="mt-2">
                            <span className="text-slate-400 block text-[10px] uppercase font-semibold mb-1">Console Output</span>
                            <pre className="p-2 rounded-lg bg-black/60 text-slate-300 font-mono text-[10px] max-h-24 overflow-y-auto whitespace-pre-wrap border border-blue-900/20">
                              {runResult.stdout}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
