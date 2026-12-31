# Plan 04 — GitHub-Style Activity Graph (Green Bar Heatmap)

## Goal
Display a contribution-style heatmap on user profiles showing which days they solved coding problems — exactly like GitHub's green squares. The more problems solved on a day, the darker the green.

---

## How GitHub's Green Bars Work

GitHub shows a 52-week grid (364 squares).
Each square = 1 day.
Color intensity = number of contributions that day.
- 0 contributions → gray/empty
- 1-3 → light green
- 4-6 → medium green
- 7-9 → dark green
- 10+ → darkest green

We replicate this with: **1 square = 1 day, color = problems solved that day**

---

## Step 1 — Backend: Activity Data Endpoint

**Add to** `backend/app/routes/auth.py` or create `backend/app/routes/profile.py`:

```python
from datetime import datetime, timedelta
import json

@profile_bp.route('/api/profile/<username>/activity', methods=['GET'])
def get_activity(username):
    user = User.query.filter_by(username=username).first_or_404()
    
    # Get all solved problems in the last 365 days
    one_year_ago = datetime.utcnow() - timedelta(days=365)
    solved = SolvedProblem.query.filter(
        SolvedProblem.user_id == user.id,
        SolvedProblem.solved_at >= one_year_ago
    ).all()
    
    # Count per day
    day_counts = {}
    for s in solved:
        day_str = s.solved_at.strftime("%Y-%m-%d")
        day_counts[day_str] = day_counts.get(day_str, 0) + 1
    
    # Build 52-week grid (last 364 days)
    today = datetime.utcnow().date()
    grid = []
    for i in range(363, -1, -1):
        d = today - timedelta(days=i)
        d_str = d.strftime("%Y-%m-%d")
        grid.append({
            "date": d_str,
            "count": day_counts.get(d_str, 0)
        })
    
    return jsonify({
        "username": username,
        "total_solved": len(solved),
        "current_streak": calculate_streak(solved),
        "longest_streak": calculate_longest_streak(solved),
        "activity": grid
    })

def calculate_streak(solved_list):
    """Calculate current consecutive day streak"""
    if not solved_list:
        return 0
    
    today = datetime.utcnow().date()
    days_with_solve = set(s.solved_at.date() for s in solved_list)
    
    streak = 0
    current = today
    while current in days_with_solve:
        streak += 1
        current -= timedelta(days=1)
    return streak

def calculate_longest_streak(solved_list):
    """Calculate all-time longest streak"""
    if not solved_list:
        return 0
    
    days = sorted(set(s.solved_at.date() for s in solved_list))
    longest = 1
    current = 1
    
    for i in range(1, len(days)):
        if (days[i] - days[i-1]).days == 1:
            current += 1
            longest = max(longest, current)
        else:
            current = 1
    
    return longest
```

---

## Step 2 — Frontend: Activity Heatmap Component

**File to create:** `frontend/app/components/ActivityHeatmap.tsx`

### Design (Pure CSS + React, no external libs needed):

```tsx
"use client";
import { useEffect, useState } from "react";

interface DayData {
  date: string;
  count: number;
}

interface HeatmapProps {
  username: string;
}

function getColor(count: number): string {
  if (count === 0) return "#161b22";     // GitHub's empty square color
  if (count <= 2)  return "#0e4429";    // Light green
  if (count <= 4)  return "#006d32";    // Medium green
  if (count <= 6)  return "#26a641";    // Bright green
  return "#39d353";                      // Brightest green
}

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAYS   = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

export default function ActivityHeatmap({ username }: HeatmapProps) {
  const [activity, setActivity] = useState<DayData[]>([]);
  const [stats, setStats] = useState({ total_solved: 0, current_streak: 0, longest_streak: 0 });
  const [tooltip, setTooltip] = useState<{ date: string; count: number; x: number; y: number } | null>(null);

  useEffect(() => {
    fetch(`/api/profile/${username}/activity`)
      .then(r => r.json())
      .then(data => {
        setActivity(data.activity);
        setStats({
          total_solved: data.total_solved,
          current_streak: data.current_streak,
          longest_streak: data.longest_streak
        });
      });
  }, [username]);

  // Group into weeks (columns of 7)
  const weeks: DayData[][] = [];
  for (let i = 0; i < activity.length; i += 7) {
    weeks.push(activity.slice(i, i + 7));
  }

  return (
    <div className="heatmap-container">
      {/* Stats Row */}
      <div className="heatmap-stats">
        <span>{stats.total_solved} problems solved in the last year</span>
        <span>🔥 {stats.current_streak} day streak</span>
        <span>⚡ {stats.longest_streak} longest streak</span>
      </div>

      {/* Month Labels */}
      <div className="heatmap-months">
        {/* Render month labels above columns */}
      </div>

      {/* Grid */}
      <div className="heatmap-grid" style={{ display: "flex", gap: "3px" }}>
        {/* Day labels */}
        <div style={{ display: "flex", flexDirection: "column", gap: "3px", marginRight: "4px" }}>
          {DAYS.map((d, i) => (
            <span key={i} style={{ height: "12px", fontSize: "10px", color: "#8b949e", lineHeight: "12px" }}>
              {i % 2 === 1 ? d : ""}
            </span>
          ))}
        </div>

        {/* Week columns */}
        {weeks.map((week, wi) => (
          <div key={wi} style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
            {week.map((day, di) => (
              <div
                key={di}
                style={{
                  width: "12px",
                  height: "12px",
                  borderRadius: "2px",
                  backgroundColor: getColor(day.count),
                  cursor: "pointer",
                  transition: "transform 0.1s",
                }}
                onMouseEnter={(e) => {
                  const rect = (e.target as HTMLElement).getBoundingClientRect();
                  setTooltip({ date: day.date, count: day.count, x: rect.x, y: rect.y });
                }}
                onMouseLeave={() => setTooltip(null)}
              />
            ))}
          </div>
        ))}
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div className="heatmap-tooltip" style={{
          position: "fixed",
          left: tooltip.x,
          top: tooltip.y - 40,
          background: "#1f2937",
          color: "white",
          padding: "4px 8px",
          borderRadius: "6px",
          fontSize: "12px",
          pointerEvents: "none",
          zIndex: 9999,
        }}>
          {tooltip.count === 0
            ? `No problems on ${tooltip.date}`
            : `${tooltip.count} problem${tooltip.count > 1 ? "s" : ""} on ${tooltip.date}`}
        </div>
      )}

      {/* Legend */}
      <div style={{ display: "flex", alignItems: "center", gap: "4px", marginTop: "8px", fontSize: "11px", color: "#8b949e" }}>
        <span>Less</span>
        {[0,1,3,5,7].map(n => (
          <div key={n} style={{ width: "12px", height: "12px", borderRadius: "2px", background: getColor(n) }} />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
```

---

## Step 3 — CSS Styling

Add to `frontend/app/globals.css` or a component CSS file:

```css
.heatmap-container {
  padding: 16px;
  background: rgba(255,255,255,0.03);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 12px;
  overflow-x: auto;
}

.heatmap-stats {
  display: flex;
  gap: 24px;
  margin-bottom: 12px;
  font-size: 13px;
  color: #8b949e;
}

.heatmap-grid {
  user-select: none;
}

.heatmap-tooltip {
  box-shadow: 0 4px 12px rgba(0,0,0,0.4);
}
```

---

## Step 4 — Integrate on Profile Page

In `frontend/app/profile/[username]/page.tsx`:

```tsx
import ActivityHeatmap from "@/app/components/ActivityHeatmap";

// Inside the profile page JSX:
<section>
  <h2>Activity</h2>
  <ActivityHeatmap username={params.username} />
</section>
```

---

## Step 5 — Profile Stats Cards

Show 4 stat cards above the heatmap (like LeetCode profile):

```
┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐
│   142    │  │   🔥 14  │  │   28     │  │  #1,247  │
│  Solved  │  │  Day     │  │ Longest  │  │   Rank   │
│          │  │  Streak  │  │ Streak   │  │          │
└──────────┘  └──────────┘  └──────────┘  └──────────┘
```

Also show breakdown by difficulty:
- Easy: 80 solved (green)
- Medium: 45 solved (orange)
- Hard: 17 solved (red)

---

## Step 6 — Profile Share Feature

Add "Share Profile" button on `/profile/[username]`:
- Copies URL to clipboard
- The profile URL is public if `user.is_public = true`
- Use `navigator.clipboard.writeText(window.location.href)`

---

## Done When:
- [ ] `/api/profile/:username/activity` returns 364 days of data
- [ ] ActivityHeatmap component renders correctly
- [ ] Tooltip shows problem count on hover
- [ ] Current streak and longest streak displayed
- [ ] Heatmap updates within seconds of solving a problem
- [ ] Profile page embeds heatmap
- [ ] Difficulty breakdown cards shown
