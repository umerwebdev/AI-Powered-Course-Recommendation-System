"use client";

import { useState } from "react";
import Link from "next/link";
import Navbar from "../components/Navbar";
import { api, ApiError } from "@/lib/api";
import { durationLabel, platformColors, platformNames, priceLabel } from "@/lib/courses";
import "./page.css";

const platformBarCls: Record<string, string> = {
  youtube: "platform-bar-youtube",
  coursera: "platform-bar-coursera",
  udemy: "platform-bar-udemy",
};

interface ComparedCourse {
  id: number;
  title: string;
  instructor: string;
  rating: number;
  reviews: number;
  price: number;
  match: number;
  duration: number;
  thumbnail: string;
}

interface CompareResults {
  platformA: string;
  platformB: string;
  a: ComparedCourse[];
  b: ComparedCourse[];
  winner: string | null;
  verdict: string;
}

function pickBetter(
  a: number | undefined,
  b: number | undefined,
  prefer: "higher" | "lower" = "higher"
): "a" | "b" | undefined {
  if (a === undefined && b === undefined) return undefined;
  if (a === undefined) return "b";
  if (b === undefined) return "a";
  if (a === b) return undefined;
  return prefer === "higher" ? (a > b ? "a" : "b") : (a < b ? "a" : "b");
}

function effectivePrice(course: ComparedCourse | undefined, platform: string): number | undefined {
  if (!course) return undefined;
  return platform === "youtube" ? 0 : course.price;
}

function formatCost(course: ComparedCourse | undefined, platform: string): string {
  const price = effectivePrice(course, platform);
  if (price === undefined) return "—";
  return priceLabel(price);
}

function formatDuration(course: ComparedCourse | undefined): string {
  if (!course) return "—";
  return durationLabel(course.duration) || "—";
}

export default function ComparePage() {
  const [query, setQuery] = useState("");
  const [platformA, setPlatformA] = useState("youtube");
  const [platformB, setPlatformB] = useState("coursera");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<CompareResults | null>(null);

  const handleCompare = async () => {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      setError("Please enter a topic or learning goal to compare.");
      return;
    }
    if (platformA === platformB) {
      setError("Please select two different platforms.");
      return;
    }

    const selectedA = platformA;
    const selectedB = platformB;

    setError("");
    setLoading(true);
    setResults(null);

    try {
      const data = await api("/api/compare", {
        method: "POST",
        body: {
          query: trimmedQuery,
          platform_a: selectedA,
          platform_b: selectedB,
        },
      });

      const mapCourse = (c: any): ComparedCourse => ({
        id: parseInt(c.id, 10) || 0,
        title: c.title || "Untitled course",
        instructor: c.instructor || "Unknown instructor",
        price: parseFloat(c.price) || 0,
        rating: parseFloat(c.rating) || 0,
        reviews: parseInt(c.reviews, 10) || 0,
        match: parseFloat(c.match) || 0,
        duration: parseFloat(c.duration) || 0,
        thumbnail: c.thumbnail || "",
      });

      const listA: ComparedCourse[] = (data.platform_a?.results || []).map(mapCourse);
      const listB: ComparedCourse[] = (data.platform_b?.results || []).map(mapCourse);

      const hasAnyResults = listA.length > 0 || listB.length > 0;
      const normWinner = (data.winner || "").toLowerCase();
      let displayWinner: string | null = null;
      if (hasAnyResults) {
        if (listA.length > 0 && listB.length === 0) {
          displayWinner = platformNames[selectedA] || selectedA;
        } else if (listB.length > 0 && listA.length === 0) {
          displayWinner = platformNames[selectedB] || selectedB;
        } else if (normWinner in platformNames) {
          displayWinner = platformNames[normWinner];
        }
      }

      const verdict = hasAnyResults
        ? data.verdict || "No verdict generated."
        : "Neither platform returned matching courses for this topic. Try a broader search query.";

      setResults({
        platformA: selectedA,
        platformB: selectedB,
        a: listA,
        b: listB,
        winner: displayWinner,
        verdict,
      });
    } catch (err) {
      console.error("Error comparing courses:", err);
      setError(
        err instanceof ApiError
          ? err.message
          : "Error fetching comparison results from the server. Make sure the backend is running."
      );
    } finally {
      setLoading(false);
    }
  };

  const topA = results?.a[0];
  const topB = results?.b[0];

  return (
    <div className="bg-grid min-h-screen">
      <div className="aurora"></div>

      <Navbar />

      <main className="pt-24 pb-16 relative z-10">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-10" style={{ animation: 'fadeUp 0.5s ease forwards' }}>
            <span className="badge badge-blue mb-4">Platform Comparator</span>
            <h1 className="font-display text-4xl font-bold text-white mb-3">
              <span className="gradient-text">{platformNames[platformA]} vs {platformNames[platformB]}</span> — Which Wins?
            </h1>
            <p className="text-slate-400 max-w-xl mx-auto text-sm">Enter a topic and pick two platforms. We&apos;ll search both simultaneously and rank results side by side so you can make the smartest choice.</p>
          </div>

          <div className="glass rounded-2xl p-6 border border-blue-500/15 mb-8" style={{ animation: 'fadeUp 0.5s 0.1s ease both' }}>
            <div className="mb-6">
              <label className="text-slate-300 text-xs font-semibold uppercase tracking-widest mb-2 block">Your Learning Goal</label>
              <textarea
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (error) setError("");
                }}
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
                  {['youtube', 'coursera', 'udemy'].map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setPlatformA(p);
                        if (error) setError("");
                      }}
                      className={`platform-selector-btn ${platformA === p ? (p === 'youtube' ? 'active-left' : p === 'coursera' ? 'active-right' : 'active-left2') : ''}`}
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
                  {['youtube', 'coursera', 'udemy'].map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setPlatformB(p);
                        if (error) setError("");
                      }}
                      className={`platform-selector-btn ${platformB === p ? (p === 'youtube' ? 'active-left' : p === 'coursera' ? 'active-right' : 'active-left2') : ''}`}
                    >
                      <PlatformIcon platform={p} />
                      <span>{platformNames[p]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-red-400 text-sm mb-4">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={handleCompare}
              disabled={loading}
              className="btn-primary w-full justify-center py-4 text-base disabled:opacity-60 disabled:cursor-not-allowed"
            >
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

          {!loading && results && (
            <div className="space-y-6">
              <div className="glass rounded-2xl p-5 border border-blue-500/15 mb-6">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-slate-400 text-xs mb-1">{platformNames[results.platformA]} Results</p>
                    <p className="text-white font-bold text-xl">{results.a.length} {results.a.length === 1 ? "course" : "courses"}</p>
                  </div>
                  <div className="border-x border-blue-900/40">
                    <p className="text-slate-400 text-xs mb-1">Recommended</p>
                    <p className="text-yellow-400 font-bold text-xl">{results.winner ?? "No Match"}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-xs mb-1">{platformNames[results.platformB]} Results</p>
                    <p className="text-white font-bold text-xl">{results.b.length} {results.b.length === 1 ? "course" : "courses"}</p>
                  </div>
                </div>
              </div>

              <div className="relative grid md:grid-cols-2 gap-0">
                <div className="vs-line hidden md:block"></div>
                <div className="vs-badge hidden md:flex">VS</div>

                <div className="p-3 space-y-4">
                  <div className={`py-3 px-4 ${platformBarCls[results.platformA]} rounded-xl mb-1 text-sm font-bold text-white`}>{platformNames[results.platformA]} Results</div>
                  {results.a.length > 0 ? (
                    results.a.map((c, i) => (
                      <CourseCompareCard
                        key={`${results.platformA}-${c.id}-${i}`}
                        course={c}
                        platform={results.platformA}
                        isWinner={i === 0 && results.winner === platformNames[results.platformA]}
                      />
                    ))
                  ) : (
                    <div className="glass rounded-xl p-6 border border-blue-500/10 text-center text-slate-400 text-sm">
                      No matching {platformNames[results.platformA]} courses found for this query.
                    </div>
                  )}
                </div>
                <div className="p-3 space-y-4">
                  <div className={`py-3 px-4 ${platformBarCls[results.platformB]} rounded-xl mb-1 text-sm font-bold text-white`}>{platformNames[results.platformB]} Results</div>
                  {results.b.length > 0 ? (
                    results.b.map((c, i) => (
                      <CourseCompareCard
                        key={`${results.platformB}-${c.id}-${i}`}
                        course={c}
                        platform={results.platformB}
                        isWinner={i === 0 && results.winner === platformNames[results.platformB]}
                      />
                    ))
                  ) : (
                    <div className="glass rounded-xl p-6 border border-blue-500/10 text-center text-slate-400 text-sm">
                      No matching {platformNames[results.platformB]} courses found for this query.
                    </div>
                  )}
                </div>
              </div>

              {(topA || topB) && (
                <div className="glass rounded-2xl border border-blue-500/15 mt-6 overflow-hidden">
                  <div className="px-6 py-4 border-b border-blue-900/30">
                    <h3 className="text-white font-bold flex items-center gap-2">
                      <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><path stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" d="M9 19v-6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2zm0 0V9a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v10m-6 0a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2m0 0V5a2 2 0 0 1 2-2h2a2 2 0 0 0 2 2v14a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z" /></svg>
                      Head-to-Head Breakdown
                    </h3>
                  </div>
                  <div className="px-6 py-2">
                    <AttrRow
                      label="Top Match Score"
                      a={topA ? `${topA.match}%` : "—"}
                      b={topB ? `${topB.match}%` : "—"}
                      better={pickBetter(topA?.match, topB?.match, "higher")}
                    />
                    <AttrRow
                      label="Best Rating"
                      a={topA ? `${topA.rating}★` : "—"}
                      b={topB ? `${topB.rating}★` : "—"}
                      better={pickBetter(topA?.rating, topB?.rating, "higher")}
                    />
                    <AttrRow
                      label="Cost"
                      a={formatCost(topA, results.platformA)}
                      b={formatCost(topB, results.platformB)}
                      better={pickBetter(
                        effectivePrice(topA, results.platformA),
                        effectivePrice(topB, results.platformB),
                        "lower"
                      )}
                    />
                    <AttrRow
                      label="Duration"
                      a={formatDuration(topA)}
                      b={formatDuration(topB)}
                    />
                  </div>
                </div>
              )}

              <div className="glass rounded-2xl p-8 border border-yellow-500/20 mt-6 text-center relative overflow-hidden">
                <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, rgba(251,191,36,0.06) 0%,transparent 70%)', pointerEvents: 'none' }}></div>
                <p className="text-yellow-400 text-xs font-semibold uppercase tracking-widest mb-2">🏆 AI Verdict</p>
                <h3 className="text-white text-xl font-bold mb-2">
                  {results.winner ? `${results.winner} Wins` : "No Matching Courses Found"}
                </h3>
                <p className="text-slate-400 text-sm">{results.verdict}</p>
              </div>
            </div>
          )}

          {!loading && !results && (
            <div className="glass rounded-2xl p-12 border border-blue-500/15 text-center">
              <div className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-5" style={{ background: 'linear-gradient(135deg,rgba(29,78,216,0.15),rgba(14,165,233,0.1) )', border: '1px solid rgba(37,99,235,0.2)' }}>
                <svg width="36" height="36" fill="none" viewBox="0 0 24 24"><path stroke="#60a5fa" strokeWidth="1.5" strokeLinecap="round" d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18" /></svg>
              </div>
              <h3 className="text-white font-bold text-xl mb-2">Compare Two Platforms</h3>
              <p className="text-slate-400 text-sm max-w-sm mx-auto">Enter your learning goal above, choose Platform A and B, then hit Compare. AI will search both and tell you which one wins for your topic.</p>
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

function CourseCompareCard({ course, platform, isWinner }: { course: ComparedCourse, platform: string, isWinner: boolean }) {
  const isFree = course.price === 0 || platform === 'youtube';
  const durationText = durationLabel(course.duration);
  const content = (
    <>
      {isWinner && <div className="winner-crown">👑</div>}
      {course.thumbnail && (
        <img src={course.thumbnail} alt={course.title} className="w-full h-32 object-cover"/>
      )}
      <div className="p-4">
        <div className="flex items-center gap-2 mb-2">
          <span className={`badge ${platformColors[platform] || 'badge-blue'}`}>{platformNames[platform] || platform}</span>
          {isFree ? <span className="badge badge-green">Free</span> : <span className="badge badge-yellow">Paid</span>}
          <span className="badge badge-blue ml-auto">{course.match}% match</span>
        </div>
        <h3 className="text-white font-semibold text-sm leading-snug mb-2 group-hover:text-blue-300 transition-colors">{course.title}</h3>
        <p className="text-slate-400 text-xs mb-2">by {course.instructor}</p>
        <div className="flex items-center gap-2 mb-2">
          <span className="stars text-sm">{'★'.repeat(Math.round(course.rating))}</span>
          <span className="text-slate-400 text-xs">{course.rating}</span>
        </div>
        <div className="score-bar mb-3"><div className="score-bar-fill" style={{ width: `${course.match}%` }}></div></div>
        <div className="flex items-center justify-between">
          <span className="font-bold text-sm">{isFree ? <span className="text-green-400">Free</span> : <span className="text-white">${course.price}</span>}</span>
          {durationText && <span className="text-slate-400 text-xs">⏱ {durationText}</span>}
        </div>
      </div>
    </>
  );

  const className = `course-card block group ${isWinner ? 'winner' : ''} relative`;
  if (course.id > 0) {
    return (
      <Link href={`/course/${course.id}`} className={className}>
        {content}
      </Link>
    );
  }
  return <div className={className}>{content}</div>;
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
