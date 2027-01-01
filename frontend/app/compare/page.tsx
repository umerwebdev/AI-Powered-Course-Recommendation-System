"use client";

import { useState } from "react";
import Link from "next/link";
import CourseMatch from "../components/CourseMatch";
import Navbar from "../components/Navbar";
import { api } from "@/lib/api";
import { Course, lengthLabel, platformColors, platformNames, priceLabel } from "@/lib/courses";
import "./page.css";

const platformBarCls: Record<string, string> = { youtube: 'platform-bar-youtube', ocw: 'platform-bar-ocw', coursera: 'platform-bar-coursera', udemy: 'platform-bar-udemy' };

const activeCls: Record<string, string> = { youtube: 'active-left', ocw: 'active-ocw', coursera: 'active-right', udemy: 'active-left2' };

interface Side { platform: string; results: Course[]; found: number; avg_match: number | null; free: number }
interface Comparison { platform_a: Side; platform_b: Side; winner: string | null; reason: string }

export default function ComparePage() {
  const [query, setQuery] = useState("");
  const [platformA, setPlatformA] = useState("youtube");
  const [platformB, setPlatformB] = useState("coursera");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Comparison | null>(null);
  const [error, setError] = useState("");

  const handleCompare = async () => {
    if (!query.trim()) return;
    if (platformA === platformB) {
      setError("Choose two different platforms.");
      return;
    }

    setLoading(true);
    setResults(null);
    setError("");

    try {
      setResults(await api<Comparison>("/api/compare", { method: "POST", body: { query, platform_a: platformA, platform_b: platformB } }));
    } catch {
      setError("The comparison could not be loaded. Check that the server is running and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-grid min-h-screen">
      <div className="aurora"></div>

      <Navbar />

      <main className="pt-24 pb-16 relative z-10">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-10" style={{ animation: 'fadeUp 0.5s ease forwards' }}>
            <span className="badge badge-blue mb-4">Platform Comparator</span>
            <h1 className="font-display text-4xl font-bold text-white mb-3">
              <span className="gradient-text">{platformNames[platformA]} vs {platformNames[platformB]}</span> — Which Suits Your Goal?
            </h1>
            <p className="text-slate-400 max-w-xl mx-auto text-sm">Enter a topic and pick two platforms. We search each one separately and compare its five best courses.</p>
          </div>

          <div className="glass rounded-2xl p-6 border border-blue-500/15 mb-8" style={{ animation: 'fadeUp 0.5s 0.1s ease both' }}>
            <div className="mb-6">
              <label className="text-slate-300 text-xs font-semibold uppercase tracking-widest mb-2 block">Your Learning Goal</label>
              <textarea
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="search-input pr-14"
                rows={2}
                placeholder="e.g. I want to learn machine learning from scratch"
              ></textarea>
            </div>

            <div className="grid md:grid-cols-2 gap-6 mb-6">
              <div>
                <label className="text-slate-300 text-xs font-semibold uppercase tracking-widest mb-3 block flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 text-xs font-bold">A</span>
                  Platform A
                </label>
                <div className="flex gap-2 flex-wrap">
                  {['youtube', 'ocw', 'coursera', 'udemy'].map(p => (
                    <button
                      key={p}
                      onClick={() => setPlatformA(p)}
                      className={`platform-selector-btn ${platformA === p ? activeCls[p] : ''}`}
                    >
                      <PlatformIcon platform={p} />
                      <span>{platformNames[p]}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-slate-300 text-xs font-semibold uppercase tracking-widest mb-3 block flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-cyan-500/20 flex items-center justify-center text-cyan-400 text-xs font-bold">B</span>
                  Platform B
                </label>
                <div className="flex gap-2 flex-wrap">
                  {['youtube', 'ocw', 'coursera', 'udemy'].map(p => (
                    <button
                      key={p}
                      onClick={() => setPlatformB(p)}
                      className={`platform-selector-btn ${platformB === p ? activeCls[p] : ''}`}
                    >
                      <PlatformIcon platform={p} />
                      <span>{platformNames[p]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button onClick={handleCompare} className="btn-primary w-full justify-center py-4 text-base">
              <svg width="20" height="20" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/></svg>
              <span>{loading ? "Comparing..." : "Compare Platforms Now"}</span>
            </button>
          </div>

          {loading && (
            <div className="glass rounded-2xl p-10 border border-blue-500/15 text-center mb-8">
              <div className="flex items-center justify-center gap-8 mb-4">
                <div>
                  <div className="mini-ring mb-2"></div>
                  <p className="text-slate-400 text-xs">{platformNames[platformA]}</p>
                </div>
                <div className="text-2xl font-black text-slate-600">VS</div>
                <div>
                  <div className="mini-ring mb-2" style={{ borderTopColor: '#0ea5e9' }}></div>
                  <p className="text-slate-400 text-xs">{platformNames[platformB]}</p>
                </div>
              </div>
              <p className="text-white font-semibold text-sm">Running parallel AI search…</p>
            </div>
          )}

          {error && <p role="alert" className="glass rounded-2xl p-5 border border-red-500/30 text-red-300 text-sm mb-6">{error}</p>}

          {!loading && results && (
            <div className="space-y-6">
              <div className="glass rounded-2xl p-5 border border-blue-500/15 mb-6">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-slate-400 text-xs mb-1">{platformNames[results.platform_a.platform]} matches</p>
                    <p className="text-white font-bold text-xl">{results.platform_a.found} courses</p>
                  </div>
                  <div className="border-x border-blue-900/40">
                    <p className="text-slate-400 text-xs mb-1">Recommended</p>
                    <p className="text-yellow-400 font-bold text-xl">{results.winner ? platformNames[results.winner] : "No clear winner"}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-xs mb-1">{platformNames[results.platform_b.platform]} matches</p>
                    <p className="text-white font-bold text-xl">{results.platform_b.found} courses</p>
                  </div>
                </div>
              </div>

              <div className="relative grid md:grid-cols-2 gap-0">
                <div className="vs-line hidden md:block"></div>
                <div className="vs-badge hidden md:flex">VS</div>

                {[results.platform_a, results.platform_b].map(side => (
                  <div key={side.platform} className="p-3 space-y-4">
                    <div className={`py-3 px-4 ${platformBarCls[side.platform]} rounded-xl mb-1 text-sm font-bold text-white`}>Top {platformNames[side.platform]} courses</div>
                    {side.results.length === 0 && <p className="text-slate-400 text-sm px-1">No closely matching courses.</p>}
                    {side.results.map(c => <CourseCompareCard key={c.id} course={c} isWinner={results.winner === side.platform && c === side.results[0]} />)}
                  </div>
                ))}
              </div>

              <div className="glass rounded-2xl border border-blue-500/15 mt-6 overflow-hidden">
                <div className="px-6 py-4 border-b border-blue-900/30">
                  <h3 className="text-white font-bold flex items-center gap-2">
                    <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><path stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" d="M9 19v-6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2zm0 0V9a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v10m-6 0a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2m0 0V5a2 2 0 0 1 2-2h2a2 2 0 0 0 2 2v14a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z" /></svg>
                    Head-to-Head Breakdown
                  </h3>
                </div>
                <div className="px-6 py-2">
                  {breakdown(results).map(row => <AttrRow key={row.label} {...row} />)}
                </div>
              </div>

              <div className="glass rounded-2xl p-8 border border-yellow-500/20 mt-6 text-center relative overflow-hidden">
                <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, rgba(251,191,36,0.06) 0%,transparent 70%)', pointerEvents: 'none' }}></div>
                <p className="text-yellow-400 text-xs font-semibold uppercase tracking-widest mb-2">Verdict</p>
                <h3 className="text-white text-xl font-bold mb-2">{results.winner ? `${platformNames[results.winner]} suits this goal better` : "No clear winner"}</h3>
                <p className="text-slate-400 text-sm">{results.reason}</p>
              </div>
            </div>
          )}

          {!loading && !results && (
            <div className="glass rounded-2xl p-12 border border-blue-500/15 text-center">
              <div className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-5" style={{ background: 'linear-gradient(135deg,rgba(29,78,216,0.15),rgba(14,165,233,0.1) )', border: '1px solid rgba(37,99,235,0.2)' }}>
                <svg width="36" height="36" fill="none" viewBox="0 0 24 24"><path stroke="#60a5fa" strokeWidth="1.5" strokeLinecap="round" d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18" /></svg>
              </div>
              <h3 className="text-white font-bold text-xl mb-2">Compare Two Platforms</h3>
              <p className="text-slate-400 text-sm max-w-sm mx-auto">Enter your learning goal above, choose Platform A and B, then hit Compare. We will tell you which one suits your topic better, or if it is too close to call.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function PlatformIcon({ platform }: { platform: string }) {
  if (platform === 'youtube') return (
    <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
      <rect width="32" height="32" rx="7" fill="#FF0000" opacity="0.85" />
      <path d="M22.7 11.9c-.3-1-1.1-1.8-2.1-2.1C18.8 9.3 14 9.3 14 9.3s-4.8 0-6.6.5c-1 .3-1.8 1.1-2.1 2.1C5 13.7 5 16 5 16s0 2.3.5 4.1c.3 1 1.1 1.8 2.1 2.1 1.8.5 6.6.5 6.6.5s4.8 0 6.6-.5c1-.3 1.8-1.1 2.1-2.1.5-1.8.5-4.1.5-4.1s0-2.3-.7-4.1z" fill="white" />
      <path d="M13 19.5V12.5l6 3.5-6 3.5z" fill="#FF0000" />
    </svg>
  );
  if (platform === 'ocw') return (
    <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
      <rect width="32" height="32" rx="7" fill="#0F766E" /><path d="M7 10c3.5-1 6.5-.5 9 1.5 2.5-2 5.5-2.5 9-1.5v12c-3.5-1-6.5-.5-9 1.5-2.5-2-5.5-2.5-9-1.5V10zm9 1.5v12" stroke="white" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
  if (platform === 'coursera') return (
    <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
      <rect width="32" height="32" rx="7" fill="#0056D2" opacity="0.85" /><text x="50%" y="55%" dominantBaseline="middle" textAnchor="middle" fill="white" fontSize="18" fontWeight="bold" fontFamily="Arial">C</text>
    </svg>
  );
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
      <rect width="32" height="32" rx="7" fill="#A435F0" opacity="0.85" /><text x="50%" y="55%" dominantBaseline="middle" textAnchor="middle" fill="white" fontSize="18" fontWeight="bold" fontFamily="Arial">U</text>
    </svg>
  );
}

/** Facts about each platform's top courses. Only numbers we really have are compared. */
function breakdown({ platform_a: a, platform_b: b }: Comparison) {
  const better = (x: number, y: number) => (x === y ? undefined : x > y ? "a" as const : "b" as const);
  const top = (side: Side) => side.results[0];
  const hasPrices = (side: Side) => side.results.some(c => c.price !== null);
  return [
    { label: "Average match, top 5", a: a.avg_match === null ? "—" : `${a.avg_match} / 100`, b: b.avg_match === null ? "—" : `${b.avg_match} / 100`, better: better(a.avg_match ?? 0, b.avg_match ?? 0) },
    { label: "Free in the top 5", a: hasPrices(a) ? `${a.free}` : "Not known", b: hasPrices(b) ? `${b.free}` : "Not known", better: hasPrices(a) && hasPrices(b) ? better(a.free, b.free) : undefined },
    { label: "Best course: cost", a: top(a) ? priceLabel(top(a).price) : "—", b: top(b) ? priceLabel(top(b).price) : "—" },
    { label: "Best course: length", a: lengthLabel(top(a)) || "Not known", b: lengthLabel(top(b)) || "Not known" },
  ];
}

function CourseCompareCard({ course, isWinner }: { course: Course, isWinner: boolean }) {
  return (
    <div className={`course-card ${isWinner ? 'winner' : ''} relative`}>
      {isWinner && <div className="winner-crown">👑</div>}
      <img src={course.thumbnail} alt="" className="w-full h-32 object-cover"/>
      <div className="p-4">
        <span className={`badge ${platformColors[course.platform]} mb-2`}>{platformNames[course.platform]}</span>
        <h3 className="text-white font-semibold text-sm leading-snug mb-2"><Link href={`/course/${course.id}`} className="hover:text-blue-300">{course.title}</Link></h3>
        {course.instructor && <p className="text-slate-400 text-xs mb-2">by {course.instructor}</p>}
        <CourseMatch course={course} />
        <div className="flex items-center justify-between text-sm">
          <span className={course.price === 0 ? "text-green-400 font-bold" : "text-white"}>{priceLabel(course.price)}</span>
          <span className="text-slate-400 text-xs">{lengthLabel(course)}</span>
        </div>
      </div>
    </div>
  );
}

function AttrRow({ label, a, b, better }: { label: string, a: string, b: string, better?: 'a' | 'b' }) {
  return (
    <div className="attr-row">
      <div className={`attr-val text-right ${better === 'a' ? 'attr-best' : ''}`}>{a}</div>
      <div className="attr-label">{label}</div>
      <div className={`attr-val ${better === 'b' ? 'attr-best' : ''}`}>{b}</div>
    </div>
  );
}
