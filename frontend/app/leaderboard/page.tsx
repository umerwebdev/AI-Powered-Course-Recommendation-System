"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Navbar from "../components/Navbar";
import { API_BASE_URL } from "../../lib/api";

interface LeaderboardEntry {
  rank: number;
  username: string;
  display_name: string;
  avatar_url?: string;
  solved_count: number;
  is_me: boolean;
}

const PERIOD_MAP: Record<string, string> = {
  "All Time": "all",
  "This Month": "month",
  "This Week": "week",
};

const tabs = ["All Time", "This Month", "This Week"] as const;

const rankBadge = (r: number) => ["🏆", "🥈", "🥉"][r - 1] || "";
const rankBg = (r: number) => {
  if (r === 1) return "linear-gradient(135deg,rgba(255,215,0,0.08),rgba(255,165,0,0.04))";
  if (r === 2) return "linear-gradient(135deg,rgba(192,192,192,0.08),rgba(128,128,128,0.04))";
  if (r === 3) return "linear-gradient(135deg,rgba(205,127,50,0.08),rgba(139,90,43,0.04))";
  return undefined;
};
const rankBorder = (r: number) => {
  if (r === 1) return "rgba(255,215,0,0.2)";
  if (r === 2) return "rgba(192,192,192,0.2)";
  if (r === 3) return "rgba(205,127,50,0.2)";
  return "rgba(37,99,235,0.1)";
};
const initials = (name: string) => name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

export default function LeaderboardPage() {
  const [tab, setTab] = useState<typeof tabs[number]>("All Time");
  const [board, setBoard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const period = PERIOD_MAP[tab];
    fetch(`${API_BASE_URL}/api/leaderboard?period=${period}`)
      .then(r => r.json())
      .then(data => setBoard(data.leaderboard || []))
      .catch(() => setBoard([]))
      .finally(() => setLoading(false));
  }, [tab]);

  const top3 = board.slice(0, 3);
  const rest = board;

  return (
    <div className="min-h-screen" style={{ background: "var(--blue-950)" }}>
      <div className="aurora"/>
      <Navbar/>

      <main className="relative z-10 pt-24 pb-20">
        <div className="container max-w-4xl mx-auto px-4">

          {/* Header */}
          <div className="text-center mb-10">
            <span className="badge badge-yellow mb-3">Rankings</span>
            <h1 className="text-4xl font-bold text-white mb-2">🏆 Leaderboard</h1>
            <p className="text-slate-400">Top coders ranked by problems solved</p>
          </div>

          {/* Time Tabs */}
          <div className="flex justify-center mb-8">
            <div className="flex p-1 rounded-xl border border-blue-900/40 gap-1" style={{ background: "rgba(10,22,40,0.6)" }}>
              {tabs.map(t => (
                <button key={t} onClick={() => setTab(t)}
                  className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${tab === t ? "bg-blue-500/20 text-blue-300" : "text-slate-400 hover:text-slate-200"}`}
                  id={`tab-${t.replace(/ /g, "-").toLowerCase()}`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Loading */}
          {loading && (
            <div className="flex justify-center py-16">
              <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"/>
            </div>
          )}

          {/* Empty state */}
          {!loading && board.length === 0 && (
            <div className="glass rounded-3xl p-16 text-center border border-blue-500/15">
              <div className="text-6xl mb-4">🏆</div>
              <h2 className="text-xl font-bold text-white mb-2">No rankings yet</h2>
              <p className="text-slate-400 mb-6">Be the first! Solve a challenge to appear on the leaderboard.</p>
              <Link href="/challenges" className="btn-primary px-8 py-3"><span>Start Solving</span></Link>
            </div>
          )}

          {!loading && board.length > 0 && (
            <>
              {/* Top 3 Podium */}
              {top3.length >= 3 && (
                <div className="grid grid-cols-3 gap-4 mb-8">
                  {[top3[1], top3[0], top3[2]].map((entry, idx) => (
                    <Link href={`/profile/${entry.username}`} key={entry.username}
                      className="glass rounded-2xl p-5 text-center border transition-all hover:scale-105"
                      style={{ borderColor: rankBorder(entry.rank), background: rankBg(entry.rank) }}
                      id={`podium-${entry.rank}`}
                    >
                      <div className="text-3xl mb-2">{rankBadge(entry.rank)}</div>
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-white font-bold mx-auto mb-2">
                        {initials(entry.display_name)}
                      </div>
                      <p className="text-white font-semibold text-sm truncate">{entry.display_name}</p>
                      <p className="text-slate-500 text-xs">@{entry.username}</p>
                      <p className="text-2xl font-bold gradient-text mt-2">{entry.solved_count}</p>
                      <p className="text-slate-400 text-xs">solved</p>
                      {entry.is_me && <span className="badge badge-blue text-xs mt-2">You</span>}
                    </Link>
                  ))}
                </div>
              )}

              {/* Full Table */}
              <div className="glass rounded-2xl border border-blue-500/15 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr style={{ borderBottom: "1px solid rgba(37,99,235,0.12)", background: "rgba(37,99,235,0.04)" }}>
                      <th className="text-center px-4 py-3 text-slate-400 font-medium w-14">Rank</th>
                      <th className="text-left px-4 py-3 text-slate-400 font-medium">Developer</th>
                      <th className="text-center px-4 py-3 text-slate-400 font-medium">Solved</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rest.map((u, i) => (
                      <tr
                        key={u.username}
                        id={`leaderboard-row-${u.rank}`}
                        style={{
                          borderBottom: i < rest.length - 1 ? "1px solid rgba(37,99,235,0.07)" : "none",
                          background: u.is_me ? "rgba(59,130,246,0.08)" : rankBg(u.rank),
                        }}
                        className="hover:bg-blue-500/04 transition-colors group"
                      >
                        <td className="px-4 py-4 text-center">
                          <span className="font-bold" style={{ fontSize: u.rank <= 3 ? "1.1rem" : "0.9rem" }}>
                            {rankBadge(u.rank) || `#${u.rank}`}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <Link href={`/profile/${u.username}`} className="flex items-center gap-3 group-hover:text-blue-300 transition-colors">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                              {initials(u.display_name)}
                            </div>
                            <div>
                              <p className="text-white font-medium text-sm flex items-center gap-2">
                                {u.display_name}
                                {u.is_me && <span className="badge badge-blue text-xs">You</span>}
                              </p>
                              <p className="text-slate-500 text-xs">@{u.username}</p>
                            </div>
                          </Link>
                        </td>
                        <td className="px-4 py-4 text-center font-bold text-white">{u.solved_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
