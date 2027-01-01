"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import Navbar from "../../components/Navbar";
import ActivityHeatmap from "../../components/ActivityHeatmap";
import { API_BASE_URL, getAuthHeaders } from "../../../lib/api";

interface UserProfile {
  id: number;
  username: string;
  display_name: string;
  bio?: string;
  avatar_url?: string;
  github_url?: string;
  linkedin_url?: string;
  is_public: boolean;
  created_at: string;
  total_solved: number;
  easy_solved: number;
  medium_solved: number;
  hard_solved: number;
  current_streak: number;
  longest_streak: number;
  rank: number;
  followers: number;
  following: number;
  skills: { slug: string; name: string; status: string }[];
  is_following?: boolean;
  is_owner?: boolean;
}

interface RecentSolve {
  slug: string;
  title: string;
  difficulty: "easy" | "medium" | "hard";
  language: string;
  solved_at: string;
}

interface ActivityMeta {
  recent_solves: RecentSolve[];
  difficulty: {
    easy_solved: number;
    easy_total: number;
    medium_solved: number;
    medium_total: number;
    hard_solved: number;
    hard_total: number;
  };
}

const diffColor: Record<string, string> = {
  easy: "#22c55e",
  medium: "#f59e0b",
  hard: "#ef4444",
};
const diffBg: Record<string, string> = {
  easy: "rgba(34,197,94,0.12)",
  medium: "rgba(245,158,11,0.12)",
  hard: "rgba(239,68,68,0.12)",
};

export default function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const resolvedParams = use(params);
  const username = resolvedParams.username;

  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [following, setFollowing] = useState(false);
  const [activityMeta, setActivityMeta] = useState<ActivityMeta | null>(null);

  useEffect(() => {
    async function loadProfile() {
      setLoading(true);
      setError("");
      try {
        const token = typeof window !== "undefined" ? localStorage.getItem("cf_token") : null;
        const res = await fetch(`${API_BASE_URL}/api/profile/${username}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (res.status === 404) {
          throw new Error(`User @${username} does not exist`);
        }
        if (res.status === 403) {
          throw new Error(`This profile is private`);
        }
        if (!res.ok) {
          throw new Error("Failed to load profile");
        }
        const data = await res.json();
        setUser(data.user);
        setFollowing(Boolean(data.user?.is_following));
      } catch (err: any) {
        setError(err.message || "Failed to load profile");
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, [username]);

  const copyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleFollowToggle = async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("cf_token") : null;
    if (!token) {
      window.location.href = "/login";
      return;
    }
    if (!user) return;

    const method = following ? "DELETE" : "POST";
    try {
      const res = await fetch(`${API_BASE_URL}/api/follow/${user.username}`, {
        method,
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok || res.status === 409) {
        const newFollowing = data.following ?? !following;
        setFollowing(newFollowing);
        setUser(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            followers: data.followers_count ?? (prev.followers + (newFollowing ? 1 : -1)),
          };
        });
      }
    } catch {
      // silently fail
    }
  };


  if (loading) {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: "var(--blue-950)" }}>
        <Navbar />
        <div className="flex-1 flex items-center justify-center pt-16">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-slate-400 text-sm">Loading @{username}&apos;s profile…</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: "var(--blue-950)" }}>
        <Navbar />
        <div className="flex-1 flex items-center justify-center pt-16 px-4">
          <div className="glass max-w-md w-full p-8 rounded-2xl text-center border border-red-500/20">
            <span className="text-5xl block mb-4">👤</span>
            <h2 className="text-xl font-bold text-white mb-2">Profile Unavailable</h2>
            <p className="text-slate-400 text-sm mb-6">{error || "User could not be found."}</p>
            <Link href="/challenges" className="btn-primary inline-flex items-center gap-2">
              <span>Browse Challenges →</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const initials = (user.display_name || user.username)
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const diffStats = activityMeta?.difficulty || {
    easy_solved: user.easy_solved || 0,
    easy_total: 9,
    medium_solved: user.medium_solved || 0,
    medium_total: 5,
    hard_solved: user.hard_solved || 0,
    hard_total: 1,
  };

  const recentSolves = activityMeta?.recent_solves || [];

  return (
    <div className="min-h-screen" style={{ background: "var(--blue-950)" }}>
      <div className="aurora" />
      <Navbar />

      <main className="relative z-10 pt-24 pb-20">
        <div className="container max-w-5xl mx-auto px-4">

          {/* ── Profile Header Card ── */}
          <div className="glass rounded-3xl p-6 md:p-8 mb-6 border border-blue-500/20">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
              {/* Avatar */}
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.display_name}
                  className="w-20 h-20 rounded-2xl object-cover ring-2 ring-blue-500/30"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-3xl font-bold text-white flex-shrink-0 shadow-lg">
                  {initials}
                </div>
              )}

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-bold text-white">{user.display_name}</h1>
                    <p className="text-slate-400 text-sm">@{user.username}</p>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 flex-wrap items-center">
                    {!user.is_owner && (
                      <button
                        id="follow-btn"
                        onClick={handleFollowToggle}
                        className={following ? "btn-ghost text-xs px-4 py-2" : "btn-primary text-xs px-4 py-2"}
                      >
                        {following ? "Following" : "+ Follow"}
                      </button>
                    )}
                    <button
                      id="share-profile-btn"
                      onClick={copyLink}
                      className="btn-ghost text-xs px-4 py-2 flex items-center gap-1.5"
                    >
                      {copied ? (
                        <>
                          <span className="text-green-400">✓</span>
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <span>🔗</span>
                          <span>Share</span>
                        </>
                      )}
                    </button>
                    {user.is_owner && (
                      <Link href="/profile/edit" className="btn-icon" title="Edit profile">
                        <svg width="16" height="16" fill="none" viewBox="0 0 24 24">
                          <path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </Link>
                    )}
                  </div>
                </div>

                {user.bio ? (
                  <p className="text-slate-300 text-sm mt-3 leading-relaxed">{user.bio}</p>
                ) : (
                  <p className="text-slate-500 text-xs mt-2 italic">No bio provided yet.</p>
                )}

                {/* Social + Meta */}
                <div className="flex flex-wrap items-center gap-4 mt-4 text-xs text-slate-400">
                  {user.github_url && (
                    <a
                      href={user.github_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 hover:text-white transition-colors"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z" />
                      </svg>
                      <span>GitHub</span>
                    </a>
                  )}
                  {user.linkedin_url && (
                    <a
                      href={user.linkedin_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 hover:text-white transition-colors"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2z" />
                        <circle cx="4" cy="4" r="2" />
                      </svg>
                      <span>LinkedIn</span>
                    </a>
                  )}
                  <span className="flex items-center gap-1">
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24">
                      <rect x="3" y="4" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2" />
                      <path stroke="currentColor" strokeWidth="2" d="M16 2v4M8 2v4M3 10h18" />
                    </svg>
                    <span>
                      Joined {new Date(user.created_at).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
                    </span>
                  </span>
                  <span>{user.followers} followers · {user.following} following</span>
                </div>
              </div>
            </div>
          </div>

          {/* ── Stats Row ── */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[
              { label: "Problems Solved", value: user.total_solved, color: "#3b82f6" },
              { label: "Day Streak",      value: `🔥 ${user.current_streak}`, color: "#f59e0b" },
              { label: "Longest Streak",  value: `⚡ ${user.longest_streak}`, color: "#22c55e" },
              { label: "Global Rank",     value: user.total_solved ? `#${user.rank}` : "—", color: "#a855f7" },
            ].map((s) => (
              <div key={s.label} className="glass rounded-2xl p-5 border border-blue-500/15 text-center">
                <div className="text-2xl font-bold text-white">{s.value}</div>
                <div className="text-slate-400 text-xs mt-1">{s.label}</div>
              </div>
            ))}
          </div>

          {/* ── Skills ── */}
          <section className="glass rounded-2xl p-6 mb-6 border border-blue-500/15">
            <h2 className="text-white font-semibold text-base mb-4">Skills</h2>
            {user.skills.length === 0 ? (
              <p className="text-slate-400 text-sm">No skills yet. They appear here after joining a course, solving a challenge or passing a test.</p>
            ) : (
              <ul className="flex flex-wrap gap-3">
                {user.skills.map(s => (
                  <li key={s.slug} className="px-4 py-2 rounded-xl border border-blue-500/20">
                    <span className="text-white text-sm font-medium block">{s.name}</span>
                    <span className={`text-xs ${s.status === "Test passed" ? "text-green-400" : "text-slate-400"}`}>{s.status === "Test passed" && "✓ "}{s.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* ── Difficulty Breakdown ── */}
          <div className="glass rounded-2xl p-5 mb-6 border border-blue-500/15">
            <div className="flex flex-wrap gap-6 items-center">
              {[
                { label: "Easy",   solved: diffStats.easy_solved,   total: diffStats.easy_total,   color: "#22c55e" },
                { label: "Medium", solved: diffStats.medium_solved, total: diffStats.medium_total, color: "#f59e0b" },
                { label: "Hard",   solved: diffStats.hard_solved,   total: diffStats.hard_total,   color: "#ef4444" },
              ].map((d) => (
                <div key={d.label} className="flex-1 min-w-40">
                  <div className="flex justify-between text-xs mb-1.5">
                    <span style={{ color: d.color }} className="font-medium">{d.label}</span>
                    <span className="text-slate-400">{d.solved} / {d.total}</span>
                  </div>
                  <div className="h-2 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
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

          {/* ── Activity Heatmap (GitHub-Style) ── */}
          <div className="mb-6">
            <ActivityHeatmap
              username={user.username}
              onDataLoaded={(res) => {
                setActivityMeta({
                  recent_solves: (res as any).recent_solves || [],
                  difficulty: (res as any).difficulty || diffStats,
                });
              }}
            />
          </div>

          {/* ── Recent Solves ── */}
          <div className="glass rounded-2xl p-6 border border-blue-500/15">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-white font-semibold text-base">Recent Solves</h2>
              <Link href="/challenges" className="text-blue-400 hover:text-blue-300 text-xs font-medium">
                Practice More →
              </Link>
            </div>

            {recentSolves.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                No challenges solved yet. Start practicing on the challenges page!
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {recentSolves.map((p, i) => (
                  <Link
                    key={i}
                    href={`/challenges/${p.slug}`}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-blue-500/08 border border-transparent hover:border-blue-500/15 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-green-400 text-base font-bold">✓</span>
                      <div>
                        <span className="text-slate-200 text-sm group-hover:text-blue-300 font-medium transition-colors">
                          {p.title}
                        </span>
                        <div className="text-[10px] text-slate-500">
                          {new Date(p.solved_at).toLocaleDateString()} in {p.language}
                        </div>
                      </div>
                    </div>
                    <span
                      className="text-xs font-medium px-2.5 py-0.5 rounded-full capitalize flex-shrink-0"
                      style={{ color: diffColor[p.difficulty] || "#22c55e", background: diffBg[p.difficulty] || "rgba(34,197,94,0.12)" }}
                    >
                      {p.difficulty}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

        </div>
      </main>
    </div>
  );
}
