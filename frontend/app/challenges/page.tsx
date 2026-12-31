"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Navbar from "../components/Navbar";
import { API_BASE_URL } from "../../lib/api";

interface ProblemItem {
  id: number;
  slug: string;
  title: string;
  difficulty: "easy" | "medium" | "hard";
  tags: string[];
  acceptance: number | null;
  solved: boolean;
}

interface ProblemStats {
  total: number;
  solved: number;
  easy_total: number;
  easy_solved: number;
  medium_total: number;
  medium_solved: number;
  hard_total: number;
  hard_solved: number;
}

const diffConfig = {
  easy:   { label: "Easy",   color: "#22c55e", bg: "rgba(34,197,94,0.12)"  },
  medium: { label: "Medium", color: "#f59e0b", bg: "rgba(245,158,11,0.12)" },
  hard:   { label: "Hard",   color: "#ef4444", bg: "rgba(239,68,68,0.12)"  },
};

export default function ChallengesPage() {
  const [problems, setProblems] = useState<ProblemItem[]>([]);
  const [stats, setStats] = useState<ProblemStats>({
    total: 0,
    solved: 0,
    easy_total: 0,
    easy_solved: 0,
    medium_total: 0,
    medium_solved: 0,
    hard_total: 0,
    hard_solved: 0,
  });
  const [loading, setLoading] = useState(true);

  const [filter, setFilter] = useState<"all" | "easy" | "medium" | "hard">("all");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "solved" | "unsolved">("all");

  useEffect(() => {
    async function loadProblems() {
      try {
        const token = typeof window !== "undefined" ? localStorage.getItem("cf_token") : null;
        const res = await fetch(`${API_BASE_URL}/api/problems`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (res.ok) {
          const data = await res.json();
          setProblems(data.problems || []);
          if (data.stats) {
            setStats(data.stats);
          }
        }
      } catch (err) {
        console.error("Failed to load problems:", err);
      } finally {
        setLoading(false);
      }
    }
    loadProblems();
  }, []);

  const filtered = problems.filter((p) => {
    if (filter !== "all" && p.difficulty !== filter) return false;
    if (status === "solved"   && !p.solved) return false;
    if (status === "unsolved" &&  p.solved) return false;
    if (search && !p.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="min-h-screen" style={{ background: "var(--blue-950)" }}>
      <div className="aurora"/>
      <Navbar/>

      <main className="relative z-10 pt-24 pb-20">
        <div className="container max-w-6xl mx-auto px-4">

          {/* Header */}
          <div className="text-center mb-10">
            <span className="badge badge-purple mb-3">Coding Challenges</span>
            <h1 className="text-4xl font-bold text-white mb-2">🧩 Practice Problems</h1>
            <p className="text-slate-400">Solve LeetCode-style algorithmic challenges in-browser, track your progress, and build your profile</p>
          </div>

          {/* Progress Summary */}
          <div className="glass rounded-2xl p-6 mb-8 border border-blue-500/15">
            <div className="flex flex-wrap items-center gap-8">
              <div className="text-center">
                <div className="text-3xl font-bold text-white">{stats.solved}/{stats.total || problems.length}</div>
                <div className="text-slate-400 text-xs mt-1">Total Solved</div>
              </div>
              {([
                { label: "Easy",   solved: stats.easy_solved,   total: stats.easy_total || 1,   color: "#22c55e" },
                { label: "Medium", solved: stats.medium_solved, total: stats.medium_total || 1, color: "#f59e0b" },
                { label: "Hard",   solved: stats.hard_solved,   total: stats.hard_total || 1,   color: "#ef4444" },
              ]).map((d) => (
                <div key={d.label} className="flex-1 min-w-32">
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: d.color }}>{d.label}</span>
                    <span className="text-slate-400">{d.solved}/{d.total}</span>
                  </div>
                  <div className="h-1.5 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.round((d.solved / (d.total || 1)) * 100))}%`,
                        background: d.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3 mb-6">
            {/* Difficulty filter */}
            <div className="flex gap-1 p-1 rounded-xl border border-blue-900/40" style={{ background: "rgba(10,22,40,0.6)" }}>
              {(["all","easy","medium","hard"] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setFilter(d)}
                  className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all capitalize ${filter===d ? "text-white" : "text-slate-400 hover:text-slate-200"}`}
                  style={filter===d ? { background: d==="all" ? "rgba(37,99,235,0.3)" : diffConfig[d as keyof typeof diffConfig]?.bg, color: d==="all" ? "#93c5fd" : diffConfig[d as keyof typeof diffConfig]?.color } : {}}
                >
                  {d === "all" ? "All" : d.charAt(0).toUpperCase() + d.slice(1)}
                </button>
              ))}
            </div>

            {/* Status filter */}
            <div className="flex gap-1 p-1 rounded-xl border border-blue-900/40" style={{ background: "rgba(10,22,40,0.6)" }}>
              {(["all","solved","unsolved"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setStatus(s)}
                  className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all capitalize ${status===s ? "bg-blue-500/20 text-blue-300" : "text-slate-400 hover:text-slate-200"}`}
                >
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="relative ml-auto">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search problems…"
                className="input-dark text-sm py-2.5 pl-9 pr-4 w-52"
                id="challenge-search"
              />
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" width="14" height="14" fill="none" viewBox="0 0 24 24">
                <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2"/>
                <path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="m21 21-4.35-4.35"/>
              </svg>
            </div>
          </div>

          {/* Problems Table */}
          <div className="glass rounded-2xl border border-blue-500/15 overflow-hidden">
            {loading ? (
              <div className="py-20 text-center">
                <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                <p className="text-slate-400 text-sm">Loading practice problems…</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: "1px solid rgba(37,99,235,0.12)", background: "rgba(37,99,235,0.04)" }}>
                    <th className="text-left px-4 py-3 text-slate-400 font-medium w-12">#</th>
                    <th className="text-left px-4 py-3 text-slate-400 font-medium">Title</th>
                    <th className="text-left px-4 py-3 text-slate-400 font-medium hidden md:table-cell">Tags</th>
                    <th className="text-center px-4 py-3 text-slate-400 font-medium">Difficulty</th>
                    <th className="text-center px-4 py-3 text-slate-400 font-medium hidden sm:table-cell">Acceptance</th>
                    <th className="text-center px-4 py-3 text-slate-400 font-medium w-16">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p, i) => {
                    const d = diffConfig[p.difficulty as keyof typeof diffConfig] || diffConfig.easy;
                    return (
                      <tr
                        key={p.id}
                        style={{ borderBottom: i < filtered.length-1 ? "1px solid rgba(37,99,235,0.07)" : "none" }}
                        className="hover:bg-blue-500/04 transition-colors group"
                      >
                        <td className="px-4 py-4 text-slate-500 font-mono">{p.id}</td>
                        <td className="px-4 py-4">
                          <Link
                            href={`/challenges/${p.slug}`}
                            id={`problem-${p.slug}`}
                            className="text-white group-hover:text-blue-300 font-medium transition-colors flex items-center gap-2"
                          >
                            <span>{p.title}</span>
                          </Link>
                        </td>
                        <td className="px-4 py-4 hidden md:table-cell">
                          <div className="flex flex-wrap gap-1">
                            {p.tags.map((t) => (
                              <span key={t} className="text-xs px-2 py-0.5 rounded-full text-slate-400 border border-blue-900/30">{t}</span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-center">
                          <span className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{ color: d.color, background: d.bg }}>
                            {d.label}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-center text-slate-400 text-xs hidden sm:table-cell">{p.acceptance === null ? "–" : `${p.acceptance}%`}</td>
                        <td className="px-4 py-4 text-center">
                          {p.solved ? (
                            <span className="text-green-400 text-base font-bold" title="Solved">✓</span>
                          ) : (
                            <span className="text-slate-600 text-lg" title="Not solved">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {!loading && filtered.length === 0 && (
              <div className="text-center py-16">
                <p className="text-4xl mb-3">🔍</p>
                <p className="text-slate-400">No problems match your filters.</p>
              </div>
            )}
          </div>

          {/* Interactive Environment Notice */}
          <div className="mt-6 glass rounded-2xl p-5 border border-blue-500/20 flex items-start gap-4"
            style={{ background: "rgba(37,99,235,0.04)" }}>
            <span className="text-2xl">⚡</span>
            <div>
              <p className="text-blue-300 font-semibold text-sm">Interactive In-Browser IDE & Runner</p>
              <p className="text-slate-400 text-xs mt-1">
                Choose any challenge above to write and run code in Python 3 or JavaScript. Test against sample cases or submit for full evaluation. Every accepted solution tracks to your profile and updates your solved statistics.
              </p>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
