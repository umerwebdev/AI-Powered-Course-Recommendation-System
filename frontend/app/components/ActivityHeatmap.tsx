"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { API_BASE_URL } from "../../lib/api";

export interface DayActivity {
  date: string;
  count: number;
}

interface ActivityResponse {
  username: string;
  total_solved: number;
  total_activity_year: number;
  current_streak: number;
  longest_streak: number;
  activity: DayActivity[];
}

interface ActivityHeatmapProps {
  username: string;
  onDataLoaded?: (data: ActivityResponse) => void;
}

function getColor(count: number): string {
  if (count === 0) return "#161b22"; // GitHub empty cell
  if (count === 1) return "#0e4429"; // Light green
  if (count === 2) return "#006d32"; // Medium green
  if (count <= 4)  return "#26a641"; // Bright green
  return "#39d353";                  // Vibrant green
}

export default function ActivityHeatmap({ username, onDataLoaded }: ActivityHeatmapProps) {
  const [data, setData] = useState<ActivityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [tooltip, setTooltip] = useState<{
    date: string;
    count: number;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    if (!username) return;
    let isMounted = true;
    setLoading(true);

    async function loadActivity() {
      try {
        const token = typeof window !== "undefined" ? localStorage.getItem("cf_token") : null;
        const res = await fetch(`${API_BASE_URL}/api/profile/${username}/activity`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) throw new Error("Failed to load activity");
        const json: ActivityResponse = await res.json();
        if (isMounted) {
          setData(json);
          if (onDataLoaded) {
            onDataLoaded(json);
          }
        }
      } catch (err) {
        if (isMounted) setError(true);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadActivity();
    return () => {
      isMounted = false;
    };
  }, [username]);

  // On narrow screens show the newest weeks first
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, [data]);

  // Group the days into weeks that start on Sunday, so each row is one weekday
  const weeks = useMemo(() => {
    if (!data?.activity || data.activity.length === 0) return [];
    const before = new Date(data.activity[0].date).getUTCDay();
    const days: (DayActivity | null)[] = [...Array(before).fill(null), ...data.activity];
    const cols: (DayActivity | null)[][] = [];
    for (let i = 0; i < days.length; i += 7) cols.push(days.slice(i, i + 7));
    return cols;
  }, [data]);

  // Calculate month labels positioned over appropriate weeks
  const monthLabels = useMemo(() => {
    if (!weeks.length) return [];
    const labels: { text: string; colIndex: number }[] = [];
    let lastMonth = -1;

    weeks.forEach((week, wi) => {
      const firstDay = week.find(Boolean);
      if (firstDay) {
        const m = new Date(firstDay.date).getUTCMonth();
        if (m !== lastMonth && wi < 51) {
          const monthName = new Date(firstDay.date).toLocaleString("en-US", { month: "short", timeZone: "UTC" });
          labels.push({ text: monthName, colIndex: wi });
          lastMonth = m;
        }
      }
    });
    return labels;
  }, [weeks]);

  if (loading) {
    return (
      <div className="glass rounded-2xl p-6 border border-blue-500/15 animate-pulse">
        <div className="h-5 w-48 bg-blue-900/40 rounded mb-4" />
        <div className="h-32 bg-blue-950/40 rounded-xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="glass rounded-2xl p-6 border border-blue-500/15 text-center text-xs text-slate-400">
        Activity data unavailable for @{username}
      </div>
    );
  }

  return (
    <div className="glass rounded-2xl p-6 border border-blue-500/15 relative">
      {/* Header Info */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-white font-semibold text-sm">Activity — Last 12 Months</h2>
          <p className="text-slate-400 text-xs mt-0.5">
            {data.total_activity_year} {data.total_activity_year === 1 ? "achievement" : "achievements"} in the past year
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span className="flex items-center gap-1.5 text-amber-400 font-semibold bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
            <span>🔥</span>
            <span>{data.current_streak} day streak</span>
          </span>
          <span className="flex items-center gap-1.5 text-emerald-400 font-semibold bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
            <span>⚡</span>
            <span>{data.longest_streak} longest</span>
          </span>
        </div>
      </div>

      {/* Grid Container */}
      <div ref={scroller} className="overflow-x-auto" style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(37,99,235,0.4) transparent" }}>
      <div className="min-w-max pb-2 select-none">
        {/* Month Labels Bar */}
        <div className="flex text-[10px] text-slate-400 mb-1.5 pl-6 relative h-4">
          {monthLabels.map((lbl, i) => (
            <span
              key={i}
              className="absolute"
              style={{ left: `${lbl.colIndex * 15 + 24}px` }}
            >
              {lbl.text}
            </span>
          ))}
        </div>

        <div className="flex gap-[3px]">
          {/* Day Labels Column */}
          <div className="flex flex-col gap-[3px] pr-1.5 text-[9px] text-slate-500">
            <span className="h-[12px] leading-[12px]">Sun</span>
            <span className="h-[12px] leading-[12px]">Mon</span>
            <span className="h-[12px] leading-[12px]">Tue</span>
            <span className="h-[12px] leading-[12px]">Wed</span>
            <span className="h-[12px] leading-[12px]">Thu</span>
            <span className="h-[12px] leading-[12px]">Fri</span>
            <span className="h-[12px] leading-[12px]">Sat</span>
          </div>

          {/* 52 Week Columns */}
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-[3px]">
              {week.map((day, di) => day === null ? <div key={di} className="w-[12px] h-[12px]" /> : (
                <div
                  key={di}
                  className="w-[12px] h-[12px] rounded-[2px] transition-transform duration-150 hover:scale-125 cursor-pointer border border-transparent hover:border-white/40"
                  style={{
                    backgroundColor: getColor(day.count),
                  }}
                  onMouseEnter={(e) => {
                    const rect = (e.target as HTMLElement).getBoundingClientRect();
                    setTooltip({
                      date: day.date,
                      count: day.count,
                      x: rect.left + rect.width / 2,
                      y: rect.top,
                    });
                  }}
                  onMouseLeave={() => setTooltip(null)}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      </div>

      {/* Tooltip Overlay */}
      {tooltip && (
        <div
          className="fixed pointer-events-none z-50 transform -translate-x-1/2 -translate-y-full mb-2 px-2.5 py-1 rounded-lg text-[11px] font-medium text-white shadow-xl backdrop-blur-md"
          style={{
            left: `${tooltip.x}px`,
            top: `${tooltip.y - 6}px`,
            background: "rgba(15, 31, 56, 0.95)",
            border: "1px solid rgba(56, 189, 248, 0.3)",
            boxShadow: "0 8px 24px rgba(0, 0, 0, 0.5)",
          }}
        >
          {tooltip.count === 0
            ? `Nothing completed on ${tooltip.date}`
            : `${tooltip.count} ${tooltip.count > 1 ? "achievements" : "achievement"} on ${tooltip.date}`}
        </div>
      )}

      {/* Legend Footer */}
      <div className="flex items-center justify-between mt-3 pt-2 border-t border-blue-900/30 text-[11px] text-slate-400">
        <span>Contributions in the last 52 weeks</span>
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          {[0, 1, 2, 3, 5].map((level) => (
            <div
              key={level}
              className="w-[11px] h-[11px] rounded-[2px]"
              style={{ backgroundColor: getColor(level) }}
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
