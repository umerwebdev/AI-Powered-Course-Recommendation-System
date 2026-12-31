# 🚀 CourseFusion — Full Project Completion Plan

> **Project Name:** CourseFusion (formerly SmartCourse)
> **Stack:** Next.js 16 + React 19 (Frontend) | Flask + SQLAlchemy (Backend) | SQLite → PostgreSQL
> **Goal:** Transform a basic course-listing tool into a **developer marketplace & learning platform** with LeetCode-style coding challenges, GitHub-like activity graphs, user profiles, social features, and multi-platform course aggregation.

---

## 📁 Plan Files Index

| File | Covers |
|------|--------|
| `01_AUTH_AND_PROFILES.md` | User registration, login, logout, JWT auth, user profiles |
| `02_COURSE_FETCHING.md` | YouTube & Coursera free scrapers, fixing existing Udemy fetcher |
| `03_CODING_CHALLENGES.md` | LeetCode-style problem engine, code runner (Judge0 free tier) |
| `04_GITHUB_ACTIVITY_GRAPH.md` | Green-bar activity heatmap on user profiles |
| `05_SOCIAL_FEATURES.md` | Profile pages, follow/connect, share profiles |
| `06_MARKETPLACE_UI.md` | Full frontend redesign as marketplace + new pages |
| `07_PHASE_ROADMAP.md` | Week-by-week execution roadmap |

---

## 🔎 Current State Analysis

### What's Already Built
| Feature | Status | Location |
|---------|--------|----------|
| Next.js 16 frontend + Turbopack | DONE | frontend/ |
| Landing, Search, Compare UI | DONE | frontend/app/ |
| Full Marketplace Pages & Navbar (Phase 6) | DONE | frontend/app/ (login, register, dashboard, bookmarks, challenges, leaderboard, profile) |
| JWT Auth + Bcrypt + User/Follow Models (Phase 1) | DONE | backend/app/models/user.py, backend/app/routes/auth.py |
| Multi-Platform Course Aggregator (Phase 2) | DONE | backend/scripts/ (YouTube scraper, Coursera API, 4,248 unified catalog) |
| Live YouTube Auto-Search & Cache (Phase 2) | DONE | backend/app/services/youtube_service.py |
| Coding Challenge Engine (Phase 3) | DONE | backend/app/services/code_runner.py, backend/app/routes/challenges.py, frontend/app/challenges/ |
| 15 Seeded Algorithmic Problems (Phase 3) | DONE | backend/scripts/seed_problems.py |
| Monaco Code Editor & Test Runner (Phase 3) | DONE | frontend/app/challenges/[slug]/page.tsx |
| GitHub-Style Activity Heatmap (Phase 4) | DONE | frontend/app/components/ActivityHeatmap.tsx, backend/app/routes/profile.py |
| TF-IDF + Neural recommendation engine | DONE | backend/app/services/recommendation.py |

### What's Remaining (Pending Phases)
- **Phase 5**: Social Features & Feed — follow/unfollow system, global leaderboard rankings from DB, activity feed, and public profile sharing

---

## Vision: What This Becomes

CourseFusion Marketplace
  - Auth System (Login / Register / Logout)
  - User Profile (GitHub-style activity graph)
    - Solved problems heatmap (green bar like GitHub)
    - Stats (problems solved, streak, rank)
    - Shareable public URL /profile/:username
  - Course Discovery (Multi-Platform)
    - YouTube (free YouTube Data API v3)
    - Udemy (existing scraper + fix)
    - Coursera (free unofficial scraper)
  - Coding Challenges (LeetCode-style)
    - Problem browser with filters
    - In-browser Monaco code editor
    - Free code execution via Judge0 CE (open source, self-hostable)
    - Solved = adds green square to heatmap
  - Social Layer
    - Follow users
    - Share profiles
    - Leaderboard

---

## Phase Progress Tracker

Mark a phase [DONE] when completed. Each phase includes a testing checklist.

---

### Phase 6 — Marketplace UI & Missing Pages [DONE ✅]

**Completed:** All missing pages created, shared Navbar built.

**Files Created:**
- `frontend/app/components/Navbar.tsx` — shared auth-aware navbar
- `frontend/app/login/page.tsx` — login form
- `frontend/app/register/page.tsx` — register form with strength bar
- `frontend/app/dashboard/page.tsx` — protected dashboard
- `frontend/app/bookmarks/page.tsx` — saved courses
- `frontend/app/challenges/page.tsx` — problem list with filters
- `frontend/app/leaderboard/page.tsx` — ranking table + podium
- `frontend/app/profile/[username]/page.tsx` — public profile + heatmap
- `frontend/app/profile/edit/page.tsx` — edit profile form

**How to Test Phase 6:**
1. Open browser at http://localhost:3000
2. Test each route exists and loads:
   - http://localhost:3000/login         → Login form
   - http://localhost:3000/register      → Register form with strength bar
   - http://localhost:3000/dashboard     → Redirects to /login (no auth yet)
   - http://localhost:3000/bookmarks     → Course cards with remove button
   - http://localhost:3000/challenges    → Problem list table with filters
   - http://localhost:3000/leaderboard   → Podium + ranking table
   - http://localhost:3000/profile/devmaster → Public profile with heatmap
   - http://localhost:3000/profile/edit  → Edit profile form
3. Test Navbar: Sign In + Get Started buttons visible (not logged in)
4. Test Challenges filters: click Easy/Medium/Hard to filter problems
5. Test Leaderboard: click All Time / This Month / This Week tabs
6. Test Register: type a weak password → strength bar shows "Weak"
7. Test Profile heatmap: hover over green squares → tooltip shows date/count
8. Test Bookmarks: click trash icon → card fades out and disappears

---

### Phase 1 — Authentication + User Model [DONE ✅]

**Completed:** Full JWT authentication, password hashing with Bcrypt, User & Follow SQLite models, auth API endpoints (`/register`, `/login`, `/logout`, `/me`), frontend integration on register & login pages with automatic redirection to dashboard.

**Files Created & Updated:**
- `backend/app/models/user.py` — User and Follow database models with password hashing and JSON serialization
- `backend/app/routes/auth.py` — Blueprint with `/register`, `/login`, `/logout`, and `/me` (GET & PUT) endpoints
- `backend/app/__init__.py` — Registered JWTManager, Bcrypt, and auth blueprint; auto DB tables creation
- `backend/requirements.txt` — Added `flask-jwt-extended` and `flask-bcrypt`
- `frontend/lib/api.ts` — Centralized API configuration (pointing to `http://localhost:5002`) and auth header helper
- `frontend/app/register/page.tsx` — Connected to backend API, fixed typing focus-loss bug
- `frontend/app/login/page.tsx` — Connected to backend API, stores token & user in localStorage
- `frontend/app/profile/edit/page.tsx` — Connected to `/api/auth/me`

**How to Test Phase 1:**
1. Open browser at http://localhost:3000/register
2. Fill in username, email, password → click "Create Free Account"
3. Automatically redirects to `http://localhost:3000/dashboard` showing your username and initials in the navbar
4. Refresh the page → stays logged in (token and user profile stored in localStorage)
5. Click your user menu in navbar → dropdown shows → click "Logout"
6. Redirects to home, navbar shows "Sign In" and "Get Started" buttons
7. Try opening http://localhost:3000/dashboard directly → redirects to /login
8. Enter your credentials on http://localhost:3000/login → redirects back to /dashboard
9. Test backend via curl or PowerShell:
   `Invoke-WebRequest -Uri "http://localhost:5002/api/auth/login" -Method POST -Body '{"identifier":"testuser","password":"Test1234"}' -ContentType "application/json"`
   → Returns `200 OK` with JWT `access_token` and `user` object.

---

### Phase 2 — YouTube + Coursera Course Fetching [DONE ✅]

**Completed:** 100% free multi-platform course aggregation with zero paid APIs. Extracted real video courses from YouTube via `scrapetube` and university courses from Coursera via its public catalog API. Merged with Udemy into a unified catalog of 4,248 courses and seeded into the SQLite database and AI search index.

**Files Created & Updated:**
- `backend/scripts/fetch_youtube.py` — Free YouTube course scraper extracting 20+ topics with title, channel, duration, views, high-res thumbnail, and video URL
- `backend/scripts/fetch_coursera.py` — Free Coursera public catalog API fetcher (`api.coursera.org`)
- `backend/scripts/merge_all_courses.py` — Normalizer and merger uniting Udemy + YouTube + Coursera into `ml/data/courses.csv` (4,248 total unified courses)
- `backend/ml/data/youtube_courses.csv` — 287 scraped YouTube courses
- `backend/ml/data/coursera_courses.csv` — 300 fetched Coursera university courses
- `backend/ml/data/courses.csv` — Unified 4,248 multi-platform courses dataset
- Database: Populated SQLite `course` table with all 4,248 records via `seed_db.py`

**How to Test Phase 2:**
1. Open http://localhost:3000/search in your browser.
2. Type `"Python"` or any topic (e.g. `"React"`, `"Machine Learning"`, `"JavaScript"`) in the search box.
3. Click **"Search with AI"**.
4. Observe the results list:
   - **YouTube courses** show with a **Red Badge (`YOUTUBE`)**, `FREE` price tag, channel names like *edureka!* or *freeCodeCamp*, duration, and video thumbnail.
   - **Coursera courses** show with a **Blue Badge (`COURSERA`)** and university tags.
   - **Udemy courses** show with a **Purple Badge (`UDEMY`)**.
5. Test backend directly:
   `Invoke-WebRequest -Uri "http://localhost:5002/api/search" -Method POST -Body '{"query":"python","platforms":["youtube","coursera","udemy"]}' -ContentType "application/json"`
   → Returns matching courses categorized across all 3 platforms with scores.

---

### Phase 3 — Coding Challenge Engine [DONE ✅]

**Completed:** Full in-browser algorithmic coding challenge system (LeetCode clone) with zero paid APIs. Sandboxed local execution runner for Python 3 and Node.js with 3-second timeouts and output normalization. Seeded 15 classic algorithmic challenges, created REST API routes, integrated Monaco Editor with language toggle, sample test runner, submission checking against hidden test cases, and real-time solve tracking.

**Files Created & Updated:**
- `backend/app/models/problem.py` — `Problem`, `SolvedProblem`, and `Submission` SQLAlchemy models with unique constraints and relationships
- `backend/app/models/user.py` — Connected `solved_problems` and `submissions` relationships; dynamic `total_solved` metric
- `backend/app/services/code_runner.py` — Sandboxed execution runner for Python 3 & Node.js with strict 3-second timeout, input parsing, error capture, and output normalization
- `backend/scripts/seed_problems.py` — Database seeder with 15 classic LeetCode problems (Two Sum, Valid Parentheses, Palindrome Number, Reverse String, FizzBuzz, Binary Search, Maximum Subarray, Container With Most Water, Longest Substring, Climbing Stairs, Best Time to Buy and Sell Stock, Merge Intervals, Valid Palindrome, Trapping Rain Water, 3Sum)
- `backend/app/routes/challenges.py` — Endpoints: `GET /api/problems`, `GET /api/problems/<slug>`, `POST /api/problems/<slug>/run`, `POST /api/problems/<slug>/submit`, `GET /api/problems/<slug>/submissions`
- `frontend/app/challenges/page.tsx` — Dynamic challenges listing connected to API with live solve statuses, difficulty badges, and progress counters
- `frontend/app/challenges/[slug]/page.tsx` — Split-pane LeetCode interface with Monaco Editor, language switcher (Python 3 / JS), sample test runner, submission checking, and "Accepted!" celebration banner

**How to Test Phase 3:**
1. Open browser at http://localhost:3000/challenges
2. Observe 15 seeded problems categorized by difficulty with solve statistics.
3. Click "Two Sum" (or visit http://localhost:3000/challenges/two-sum).
4. Monaco Editor loads with starter template.
5. Click **"Run"** to execute against sample test cases and inspect console test results.
6. Provide an accepted solution and click **"Submit"** to evaluate against all hidden test cases.
7. Observe the **"🎉 Accepted!"** celebration modal and updated solve count.
8. Return to `/challenges` to verify the solved status checkmark `✓`.

---

### Phase 4 — GitHub Activity Heatmap [DONE ✅]

**Completed:** Real database-backed 52-week (364-day) activity heatmap identical to GitHub's contribution grid. Calculates current day streaks, longest all-time streaks, difficulty breakdowns, and recent solves list. Built reusable `<ActivityHeatmap />` component with hover tooltips, month headers, day labels, color intensity grading, and integrated it on `/profile/[username]` and `/dashboard`.

**Files Created & Updated:**
- `backend/app/routes/profile.py` — Blueprint registered at `/api/profile`:
  - `GET /api/profile/<username>`: Public user profile with real solve count, streaks, rank, and difficulty breakdown
  - `GET /api/profile/<username>/activity`: 364-day daily solve counts, current streak, longest streak, recent solves, and difficulty stats
- `backend/app/__init__.py` — Registered `profile_bp` at `/api/profile`
- `frontend/app/components/ActivityHeatmap.tsx` — Reusable 52-week contribution grid component with month labels, Sunday-Saturday day labels, interactive hover tooltips, streak indicators, and green intensity legend
- `frontend/app/profile/[username]/page.tsx` — Connected to real API, embeds `<ActivityHeatmap />`, shows live stat cards, difficulty progress bars, recent solves with challenge links, and clipboard URL sharing
- `frontend/app/dashboard/page.tsx` — Replaced static placeholder with live `<ActivityHeatmap />` and real user solve statistics

**How to Test Phase 4:**
1. Visit http://localhost:3000/profile/testcoder_99 in your browser.
2. Observe the profile card displaying real user stats (`Problems Solved: 2`, `Day Streak: 1 🔥`, `Longest Streak: 1 ⚡`, `Global Rank: #1`).
3. View the 52-week Activity Heatmap: today's date shows a green square (`2 problems solved`).
4. Hover over the green square to see the interactive tooltip: `"2 problems solved on [date]"`.
5. Check Difficulty Breakdown: Easy shows `2 / 9`.
6. Check Recent Solves: lists `Valid Parentheses` and `Two Sum` with direct challenge links.
7. Click **"Share"** to verify URL is copied to clipboard with `"✓ Copied!"` feedback.
8. Log in and open http://localhost:3000/dashboard to verify the embedded heatmap and real stats.

---

### Phase 5 — Social Features [PENDING]

**Goal:** Follow system, feed, profile sharing.

**How to Test Phase 5 (when implemented):**
1. Register two accounts: user1 and user2
2. As user1, go to /profile/user2 → click "Follow"
3. Check /profile/user2 → follower count = 1
4. As user2, solve a problem
5. Login as user1 → /dashboard → activity feed shows user2's solve
6. /leaderboard → real rankings from DB
7. Click "Share Profile" → URL copied to clipboard → paste and visit → public profile loads

---

Read each numbered plan file for detailed implementation steps.
