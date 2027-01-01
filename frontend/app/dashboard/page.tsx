"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ContinueCard from "../components/ContinueCard";
import Navbar from "../components/Navbar";
import Recommended from "../components/Recommended";
import ActivityHeatmap from "../components/ActivityHeatmap";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";

const diffColor: Record<string, string> = {
  easy:   "#22c55e",
  medium: "#f59e0b",
  hard:   "#ef4444",
};

export default function DashboardPage() {
  const user = useRequireAuth();
  const userId = user?.id;
  const username = user?.username;
  const [learning, setLearning] = useState<any[] | null>(null);
  const [liveStats, setLiveStats] = useState<any>(null);
  const [rank, setRank] = useState<number | null>(null);
  const [time, setTime] = useState("");
  const [bookmarks, setBookmarks] = useState<any[]>([]);
  const [feed, setFeed] = useState<any[]>([]);

  /* ── Greeting by time ── */
  useEffect(() => {
    const h = new Date().getHours();
    if (h < 12) setTime("Good morning");
    else if (h < 17) setTime("Good afternoon");
    else setTime("Good evening");
  }, []);

  /* ── Load courses, saved courses, feed and rank ── */
  useEffect(() => {
    if (!userId) return;
    api("/api/enrollments")
      .then(d => setLearning(d.enrollments.filter((e: any) => e.status === "learning").slice(0, 2)))
      .catch(() => {});
    api("/api/bookmarks").then(d => setBookmarks(d.bookmarks.slice(0, 3))).catch(() => {});
    api("/api/feed").then(d => setFeed(d.feed)).catch(() => {});
    api(`/api/profile/${username}`).then(d => setRank(d.user.total_solved ? d.user.rank : null)).catch(() => {});
  }, [userId, username]);

  if (!user) return null;

  const initials = (user.display_name || user.username).slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen" style={{ background: "var(--blue-950)" }}>
      <div className="aurora"/>
      <Navbar/>

      <main className="relative z-10 pt-24 pb-20">
        <div className="container max-w-7xl mx-auto px-4">

          {/* ── Welcome Banner ── */}
          <div className="glass rounded-3xl p-6 md:p-8 mb-8 border border-blue-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {user.avatar_url ? (
                <img src={user.avatar_url} className="w-16 h-16 rounded-2xl object-cover ring-2 ring-blue-500/30" alt=""/>
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-2xl font-bold text-white">
                  {initials}
                </div>
              )}
              <div>
                <p className="text-slate-400 text-sm">{time} 👋</p>
                <h1 className="text-2xl font-bold text-white">{user.display_name || user.username}</h1>
                <p className="text-slate-400 text-sm mt-0.5">@{user.username}</p>
              </div>
            </div>
            <Link href="/challenges" className="btn-primary text-sm px-5 py-2.5 whitespace-nowrap">
              <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
              <span>Solve a Challenge</span>
            </Link>
          </div>

          {/* ── Continue learning ── */}
          {learning && (
            <section className="mb-8">
              <div className="flex justify-between items-baseline mb-3">
                <h2 className="text-white font-bold">Continue learning</h2>
                <Link href="/my-learning" className="text-xs text-blue-400 hover:text-blue-300">See all →</Link>
              </div>
              {learning.length > 0 ? (
                <div className="grid md:grid-cols-2 gap-4">
                  {learning.map(e => <ContinueCard key={e.course_id} enrollment={e} />)}
                </div>
              ) : (
                <p className="text-slate-400 text-sm">
                  You have no courses in progress. <Link href="/search" className="text-blue-400 hover:text-blue-300">Find a course</Link>.
                </p>
              )}
            </section>
          )}

          <Recommended />

          {/* ── Stats Row ── */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            {[
              { label: "Problems Solved", value: liveStats?.total_solved ?? user.total_solved ?? 0, icon: "✅", color: "#22c55e" },
              { label: "Day Streak",      value: `${liveStats?.current_streak ?? 0} 🔥`,                      icon: "🔥", color: "#f59e0b" },
              { label: "Longest Streak",  value: `⚡ ${liveStats?.longest_streak ?? 0}`,                      icon: "⚡", color: "#3b82f6" },
              { label: "Global Rank",     value: rank ? `#${rank}` : "—",               icon: "🏆", color: "#a855f7" },
            ].map((s) => (
              <div key={s.label} className="glass rounded-2xl p-5 border border-blue-500/15 flex flex-col gap-1">
                <span className="text-2xl font-bold text-white">{s.value}</span>
                <span className="text-slate-400 text-xs">{s.label}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* ── Left Column ── */}
            <div className="lg:col-span-2 flex flex-col gap-6">

              {/* Activity Heatmap (GitHub-Style) */}
              <ActivityHeatmap
                username={user.username}
                onDataLoaded={(act) => setLiveStats(act as any)}
              />

              {/* Recent Solves */}
              <div className="glass rounded-2xl p-6 border border-blue-500/15">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-white font-semibold">Recent Solves</h2>
                  <Link href="/challenges" className="text-xs text-blue-400 hover:text-blue-300">View all →</Link>
                </div>
                {!liveStats?.recent_solves || liveStats.recent_solves.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-4xl mb-3">🧩</p>
                    <p className="text-slate-400">No problems solved yet.</p>
                    <Link href="/challenges" className="btn-primary text-sm px-5 py-2 mt-4 inline-flex"><span>Start Solving</span></Link>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {liveStats.recent_solves.map((s: any, i: number) => (
                      <Link
                        key={i}
                        href={`/challenges/${s.slug}`}
                        className="flex items-center justify-between px-4 py-3 rounded-xl hover:bg-blue-500/06 transition-colors border border-transparent hover:border-blue-500/15"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-green-400">✓</span>
                          <span className="text-white text-sm font-medium hover:text-blue-300 transition-colors">{s.title}</span>
                        </div>
                        <span
                          className="text-xs font-semibold px-2.5 py-0.5 rounded-full capitalize"
                          style={{ color: diffColor[s.difficulty] || "#22c55e", background: `${diffColor[s.difficulty] || "#22c55e"}18` }}
                        >
                          {s.difficulty}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* ── Right Column ── */}
            <div className="flex flex-col gap-6">

              {/* Quick Actions */}
              <div className="glass rounded-2xl p-6 border border-blue-500/15">
                <h2 className="text-white font-semibold mb-4">Quick Actions</h2>
                <div className="flex flex-col gap-2">
                  {[
                    { href: "/goals",            label: "My Goals",            icon: "🎯" },
                    { href: "/challenges",       label: "Browse Challenges",   icon: "🧩" },
                    { href: "/search",           label: "Find a Course",       icon: "📚" },
                    { href: "/leaderboard",      label: "View Leaderboard",    icon: "🏆" },
                    { href: `/profile/${user.username}`, label: "My Profile", icon: "👤" },
                  ].map(a => (
                    <Link key={a.href} href={a.href}
                      className="flex items-center gap-3 px-4 py-3 rounded-xl text-slate-300 hover:text-white hover:bg-blue-500/10 border border-transparent hover:border-blue-500/20 transition-all text-sm font-medium">
                      <span className="text-lg">{a.icon}</span>
                      {a.label}
                      <svg className="ml-auto" width="14" height="14" fill="none" viewBox="0 0 24 24">
                        <path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M9 18l6-6-6-6"/>
                      </svg>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Bookmarked Courses */}
              <div className="glass rounded-2xl p-6 border border-blue-500/15">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-white font-semibold">Saved Courses</h2>
                  <Link href="/my-learning?tab=saved" className="text-xs text-blue-400 hover:text-blue-300">See all →</Link>
                </div>
                {bookmarks.length === 0 ? (
                  <p className="text-slate-500 text-sm text-center py-4">No saved courses yet.</p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {bookmarks.map((c: any) => (
                      <Link key={c.id} href={`/course/${c.id}`} className="flex items-center gap-3 group">
                        {c.thumbnail ? (
                          <img src={c.thumbnail} alt="" className="w-14 h-10 rounded-lg object-cover flex-shrink-0" onError={e => { e.currentTarget.style.display = "none"; }}/>
                        ) : (
                          <div className="w-14 h-10 rounded-lg bg-blue-900/30 flex items-center justify-center flex-shrink-0"><span>📚</span></div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-white font-medium leading-tight line-clamp-2 group-hover:text-blue-300 transition-colors">{c.title}</p>
                          {c.platform && <span className={`badge text-xs mt-0.5 platform-${c.platform}`}>{c.platform}</span>}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Activity Feed */}
              {feed.length > 0 && (
                <div className="glass rounded-2xl p-6 border border-blue-500/15">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-white font-semibold">Activity Feed</h2>
                  </div>
                  <div className="flex flex-col gap-3">
                    {feed.slice(0, 5).map((item: any, i: number) => (
                      <div key={i} className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                          {(item.user?.display_name || item.user?.username || "?").slice(0, 2).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-slate-300">
                            <Link href={`/profile/${item.user?.username}`} className="text-white font-medium hover:text-blue-300">{item.user?.display_name}</Link>
                            {" solved "}
                            <Link href={`/challenges/${item.problem?.slug}`} className="text-blue-400 hover:text-blue-300">{item.problem?.title}</Link>
                          </p>
                          <p className="text-xs text-slate-500">{new Date(item.timestamp).toLocaleDateString()}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
