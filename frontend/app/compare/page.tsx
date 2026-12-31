"use client";

import { useState } from "react";
import Link from "next/link";
import "./page.css";

const platformNames: Record<string, string> = { youtube: 'YouTube', coursera: 'Coursera', udemy: 'Udemy' };
const platformColors: Record<string, string> = { youtube: 'platform-youtube', coursera: 'platform-coursera', udemy: 'platform-udemy' };
const platformBarCls: Record<string, string> = { youtube: 'platform-bar-youtube', coursera: 'platform-bar-coursera', udemy: 'platform-bar-udemy' };

const MOCK = {
  youtube: [
    { id: 101, title: 'Python Full Course for Beginners 2024', instructor: 'freeCodeCamp', rating: 4.9, reviews: 89000, price: 0, match: 94, duration: 12, thumbnail: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=400&h=225&fit=crop', tags: ['Python', 'Free'] },
    { id: 102, title: 'Machine Learning Full Course', instructor: 'Simplilearn', rating: 4.7, reviews: 52000, price: 0, match: 91, duration: 10, thumbnail: 'https://images.unsplash.com/photo-1504868584819-f8e8b4b6d7e3?w=400&h=225&fit=crop', tags: ['ML', 'AI'] },
  ],
  coursera: [
    { id: 201, title: 'IBM Data Science Professional Certificate', instructor: 'IBM', rating: 4.6, reviews: 97000, price: 49, match: 93, duration: 180, thumbnail: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=400&h=225&fit=crop', tags: ['Data Science', 'Certificate'] },
    { id: 202, title: 'Machine Learning Specialization', instructor: 'Andrew Ng', rating: 4.9, reviews: 180000, price: 49, match: 96, duration: 90, thumbnail: 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?w=400&h=225&fit=crop', tags: ['ML', 'AI'] },
  ],
  udemy: [
    { id: 301, title: 'Python Bootcamp: Go from Zero to Hero', instructor: 'Jose Portilla', rating: 4.7, reviews: 135000, price: 14.99, match: 95, duration: 25, thumbnail: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=400&h=225&fit=crop', tags: ['Python', 'Bootcamp'] },
    { id: 302, title: 'Machine Learning A-Z', instructor: 'Kirill Eremenko', rating: 4.5, reviews: 175000, price: 12.99, match: 91, duration: 44, thumbnail: 'https://images.unsplash.com/photo-1504868584819-f8e8b4b6d7e3?w=400&h=225&fit=crop', tags: ['ML', 'Python'] },
  ],
};

export default function ComparePage() {
  const [query, setQuery] = useState("");
  const [platformA, setPlatformA] = useState("youtube");
  const [platformB, setPlatformB] = useState("coursera");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{ a: any[], b: any[], winner: string, verdict: string } | null>(null);

  const handleCompare = async () => {
    if (!query.trim()) return;
    if (platformA === platformB) {
      alert("Please select two different platforms.");
      return;
    }

    setLoading(true);
    setResults(null);

    try {
      const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5002';
      const response = await fetch(`${apiBaseUrl}/api/compare`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: query,
          platform_a: platformA,
          platform_b: platformB,
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch comparison: ${response.statusText}`);
      }

      const data = await response.json();
      
      // Map courses to format numeric types robustly
      const mapCourse = (c: any) => ({
        ...c,
        id: parseInt(c.id) || 0,
        price: parseFloat(c.price) || 0,
        rating: parseFloat(c.rating) || 0,
        reviews: parseInt(c.reviews) || 0,
        duration: parseInt(c.duration) || 0,
      });

      // Normalize winner to match platformNames keys/values
      const normWinner = (data.winner || '').toLowerCase();
      let displayWinner = 'Tie';
      if (normWinner === 'youtube') displayWinner = 'YouTube';
      else if (normWinner === 'coursera') displayWinner = 'Coursera';
      else if (normWinner === 'udemy') displayWinner = 'Udemy';

      setResults({
        a: (data.platform_a?.results || []).map(mapCourse),
        b: (data.platform_b?.results || []).map(mapCourse),
        winner: displayWinner,
        verdict: data.verdict || 'No verdict generated.',
      });
    } catch (err) {
      console.error("Error comparing courses:", err);
      alert("Error fetching comparison results from the server. Make sure the backend is running.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-grid min-h-screen">
      <div className="aurora"></div>

      <nav className="nav">
        <div className="container flex items-center justify-between w-full max-w-7xl mx-auto">
          <Link href="/" className="nav-logo gradient-text flex items-center gap-2">
            <svg width="24" height="24" viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="14" fill="url(#lnc)"/><path d="M10 16l4 4 8-8" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/><defs><linearGradient id="lnc" x1="0" y1="0" x2="32" y2="32"><stop stopColor="#1d4ed8"/><stop offset="1" stopColor="#0ea5e9"/></linearGradient></defs></svg>
            CourseFusion
          </Link>
          <div className="hidden md:flex items-center gap-1">
            <Link href="/" className="nav-link">Home</Link>
            <Link href="/search" className="nav-link">Search</Link>
            <Link href="/compare" className="nav-link active">Compare</Link>
            <Link href="/bookmarks" className="nav-link">Bookmarks</Link>
            <Link href="/dashboard" className="nav-link">Dashboard</Link>
          </div>
          <div className="flex gap-3">
            <Link href="/login" className="btn-ghost text-sm px-4 py-2">Sign In</Link>
            <Link href="/register" className="btn-primary text-sm px-4 py-2"><span>Get Started</span></Link>
          </div>
        </div>
      </nav>

      <main className="pt-24 pb-16 relative z-10">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-10" style={{ animation: 'fadeUp 0.5s ease forwards' }}>
            <span className="badge badge-blue mb-4">Platform Comparator</span>
            <h1 className="font-display text-4xl font-bold text-white mb-3">
              <span className="gradient-text">{platformNames[platformA]} vs {platformNames[platformB]}</span> — Which Wins?
            </h1>
            <p className="text-slate-400 max-w-xl mx-auto text-sm">Enter a topic and pick two platforms. We'll search both simultaneously and rank results side by side so you can make the smartest choice.</p>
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
                  {['youtube', 'coursera', 'udemy'].map(p => (
                    <button
                      key={p}
                      onClick={() => setPlatformA(p)}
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
                      onClick={() => setPlatformB(p)}
                      className={`platform-selector-btn ${platformB === p ? (p === 'youtube' ? 'active-left' : p === 'coursera' ? 'active-right' : 'active-left2') : ''}`}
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

          {!loading && results && (
            <div className="space-y-6">
              <div className="glass rounded-2xl p-5 border border-blue-500/15 mb-6">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-slate-400 text-xs mb-1">Platform A Results</p>
                    <p className="text-white font-bold text-xl">{results.a.length} courses</p>
                  </div>
                  <div className="border-x border-blue-900/40">
                    <p className="text-slate-400 text-xs mb-1">Recommended</p>
                    <p className="text-yellow-400 font-bold text-xl">{results.winner}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-xs mb-1">Platform B Results</p>
                    <p className="text-white font-bold text-xl">{results.b.length} courses</p>
                  </div>
                </div>
              </div>

              <div className="relative grid md:grid-cols-2 gap-0">
                <div className="vs-line hidden md:block"></div>
                <div className="vs-badge hidden md:flex">VS</div>

                <div className="p-3 space-y-4">
                  <div className={`py-3 px-4 ${platformBarCls[platformA]} rounded-xl mb-1 text-sm font-bold text-white`}>{platformNames[platformA]} Results</div>
                  {results.a.map((c, i) => (
                    <CourseCompareCard key={c.id} course={c} platform={platformA} isWinner={i === 0 && results.winner === platformNames[platformA]} />
                  ))}
                </div>
                <div className="p-3 space-y-4">
                  <div className={`py-3 px-4 ${platformBarCls[platformB]} rounded-xl mb-1 text-sm font-bold text-white`}>{platformNames[platformB]} Results</div>
                  {results.b.map((c, i) => (
                    <CourseCompareCard key={c.id} course={c} platform={platformB} isWinner={i === 0 && results.winner === platformNames[platformB]} />
                  ))}
                </div>
              </div>

              <div className="glass rounded-2xl border border-blue-500/15 mt-6 overflow-hidden">
                <div className="px-6 py-4 border-b border-blue-900/30">
                  <h3 className="text-white font-bold flex items-center gap-2">
                    <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><path stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" d="M9 19v-6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2zm0 0V9a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v10m-6 0a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2m0 0V5a2 2 0 0 1 2-2h2a2 2 0 0 0 2 2v14a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z" /></svg>
                    Head-to-Head Breakdown
                  </h3>
                </div>
                <div className="px-6 py-2">
                  <AttrRow label="Top Match Score" a={results.a[0]?.match + "%"} b={results.b[0]?.match + "%"} better={results.a[0]?.match >= results.b[0]?.match ? 'a' : 'b'} />
                  <AttrRow label="Best Rating" a={results.a[0]?.rating + "★"} b={results.b[0]?.rating + "★"} better={results.a[0]?.rating >= results.b[0]?.rating ? 'a' : 'b'} />
                  <AttrRow label="Cost" a={results.a[0]?.price === 0 ? "Free" : "$" + results.a[0]?.price} b={results.b[0]?.price === 0 ? "Free" : "$" + results.b[0]?.price} better={results.a[0]?.price <= results.b[0]?.price ? 'a' : 'b'} />
                  <AttrRow label="Duration" a={results.a[0]?.duration + "h"} b={results.b[0]?.duration + "h"} />
                </div>
              </div>

              <div className="glass rounded-2xl p-8 border border-yellow-500/20 mt-6 text-center relative overflow-hidden">
                <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, rgba(251,191,36,0.06) 0%,transparent 70%)', pointerEvents: 'none' }}></div>
                <p className="text-yellow-400 text-xs font-semibold uppercase tracking-widest mb-2">🏆 AI Verdict</p>
                <h3 className="text-white text-xl font-bold mb-2">{results.winner} Wins</h3>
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

function CourseCompareCard({ course, platform, isWinner }: { course: any, platform: string, isWinner: boolean }) {
  const isFree = course.price === 0 || platform === 'youtube';
  return (
    <div className={`course-card ${isWinner ? 'winner' : ''} relative`}>
      {isWinner && <div className="winner-crown">👑</div>}
      <img src={course.thumbnail} alt={course.title} className="w-full h-32 object-cover"/>
      <div className="p-4">
        <div className="flex items-center gap-2 mb-2">
          <span className={`badge ${platformColors[platform]}`}>{platformNames[platform]}</span>
          {isFree ? <span className="badge badge-green">Free</span> : <span className="badge badge-yellow">Paid</span>}
          <span className="badge badge-blue ml-auto">{course.match}% match</span>
        </div>
        <h3 className="text-white font-semibold text-sm leading-snug mb-2">{course.title}</h3>
        <p className="text-slate-400 text-xs mb-2">by {course.instructor}</p>
        <div className="flex items-center gap-2 mb-2">
          <span className="stars text-sm">{'★'.repeat(Math.round(course.rating))}</span>
          <span className="text-slate-400 text-xs">{course.rating}</span>
        </div>
        <div className="score-bar mb-3"><div className="score-bar-fill" style={{ width: `${course.match}%` }}></div></div>
        <div className="flex items-center justify-between">
          <span className="font-bold text-sm">{isFree ? <span className="text-green-400">Free</span> : <span className="text-white">${course.price}</span>}</span>
          <span className="text-slate-400 text-xs">⏱ {course.duration}h</span>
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
