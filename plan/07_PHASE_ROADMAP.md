# Plan 07 — Phase Roadmap (Week-by-Week Execution)

## Total Estimated Time: 5 Weeks

---

## PHASE 1 — Authentication & User Profiles
**Duration:** Week 1 (Days 1-7)
**Priority:** CRITICAL — Everything else depends on this

### Day 1-2: Backend Auth
- [ ] Install `flask-jwt-extended`, `flask-bcrypt` in backend
- [ ] Create `backend/app/models/user.py` with User model
- [ ] Update `backend/app/__init__.py` to add JWT + Bcrypt init
- [ ] Create `backend/app/routes/auth.py` with register/login/me endpoints
- [ ] Test with Postman: register → login → get me
- [ ] Fix Bookmark model to include `user_id`

### Day 3-4: Frontend Auth Pages
- [ ] Create `frontend/app/login/page.tsx`
- [ ] Create `frontend/app/register/page.tsx`
- [ ] Create `frontend/lib/auth.ts` (token storage helpers)
- [ ] Create `frontend/app/context/AuthContext.tsx` (global auth state)
- [ ] Test full register → login → logout flow

### Day 5-6: Protected Routes & Navbar Update
- [ ] Create `frontend/app/components/Navbar.tsx` (shared component)
- [ ] Update `frontend/app/layout.tsx` to include Navbar
- [ ] Create `frontend/app/dashboard/page.tsx` (protected)
- [ ] Create `frontend/app/bookmarks/page.tsx` (protected)
- [ ] Test: unauthenticated users redirect to /login

### Day 7: Profile Pages
- [ ] Create `frontend/app/profile/[username]/page.tsx`
- [ ] Create `frontend/app/profile/edit/page.tsx`
- [ ] Add profile routes to backend
- [ ] Test: view own profile, edit profile

**Milestone Check:** User can register, login, logout, view/edit profile ✅

---

## PHASE 2 — Multi-Platform Course Data
**Duration:** Week 1-2 (Days 5-12)
**Can run in parallel with Phase 1 Days 5-7**

### Day 5-7: YouTube Integration
- [ ] Create Google Cloud project + enable YouTube Data API v3 (free)
- [ ] Get API key, add to `backend/.env`
- [ ] Create `backend/scripts/fetch_youtube.py`
- [ ] Run scraper for 10+ search queries
- [ ] Save to `backend/ml/data/youtube_courses.csv`
- [ ] Expected: 500-1500 courses

### Day 8-9: Coursera Integration
- [ ] Download Coursera dataset from Kaggle (free, no account for direct link)
- [ ] Create `backend/scripts/process_coursera_csv.py`
- [ ] OR use Coursera public API: `backend/scripts/fetch_coursera_api.py`
- [ ] Save to `backend/ml/data/coursera_courses.csv`
- [ ] Expected: 2000-5000 courses

### Day 10: Fix Udemy CSV Import
- [ ] Debug `backend/process_csvs.py` to correctly map udemy_courses.csv columns
- [ ] Run and verify data loads into `backend/ml/data/courses.csv`
- [ ] Expected: 8500+ courses

### Day 11: Merge & Reload
- [ ] Create `backend/scripts/merge_all_courses.py`
- [ ] Run merger, verify all 3 platforms in combined CSV
- [ ] Restart backend, call `/api/init-db` to reload
- [ ] Test search returns results from all 3 platforms

### Day 12: Frontend Platform Filters
- [ ] Update search page platform filters to work with real data
- [ ] Add platform color badges (YouTube=red, Udemy=purple, Coursera=blue)
- [ ] Test filter: "YouTube" shows only YouTube courses

**Milestone Check:** 12,000+ courses from 3 platforms searchable ✅

---

## PHASE 3 — Coding Challenge Engine
**Duration:** Week 2-3 (Days 13-21)

### Day 13-14: Problem Database
- [ ] Create `backend/app/models/problem.py` (Problem, SolvedProblem, Submission)
- [ ] Create `backend/scripts/seed_problems.py` with 30+ problems
- [ ] Run seeder, verify problems in DB
- [ ] Add problems routes to `backend/app/__init__.py`

### Day 15-16: Judge0 Integration
- [ ] Test Judge0 public endpoint manually with curl
- [ ] Create `backend/app/services/code_runner.py`
- [ ] Create `backend/app/routes/challenges.py` with run/submit endpoints
- [ ] Test: submit Python solution to "Two Sum" → get pass/fail

### Day 17-18: Frontend — Problem List Page
- [ ] Install `@monaco-editor/react`: `npm install @monaco-editor/react`
- [ ] Create `frontend/app/challenges/page.tsx`
- [ ] Fetch problems from API, render table with difficulty badges
- [ ] Add filters (difficulty, status, search)
- [ ] Show solved/unsolved status per problem (if logged in)

### Day 19-21: Frontend — Problem Solver Page
- [ ] Create `frontend/app/challenges/[slug]/page.tsx`
- [ ] Implement split-pane layout (description + editor)
- [ ] Integrate Monaco Editor with language selector
- [ ] Implement "Run Code" button → show test results panel
- [ ] Implement "Submit" button → show pass/fail for all cases
- [ ] Add confetti on first solve

**Milestone Check:** Users can solve LeetCode-style problems in-browser ✅

---

## PHASE 4 — GitHub Activity Graph
**Duration:** Week 3 (Days 20-23)
**Partially overlaps with Phase 3**

### Day 20-21: Backend Activity Endpoint
- [ ] Create `backend/app/routes/profile.py`
- [ ] Implement `/api/profile/:username/activity` (364-day grid)
- [ ] Implement streak calculation functions
- [ ] Test: solve 3 problems → verify day grid updates

### Day 22-23: Frontend Heatmap Component
- [ ] Create `frontend/app/components/ActivityHeatmap.tsx`
- [ ] Implement color-coded 52-week grid (pure CSS + React)
- [ ] Add hover tooltip (shows date + count)
- [ ] Add legend (Less → More)
- [ ] Integrate into profile page
- [ ] Test mobile scroll behavior

**Milestone Check:** Profile shows working green heatmap ✅

---

## PHASE 5 — Social Features
**Duration:** Week 4 (Days 24-30)

### Day 24-25: Backend Social
- [ ] Create `backend/app/models/user.py` Follow model
- [ ] Create `backend/app/routes/social.py`
- [ ] Implement follow/unfollow endpoints
- [ ] Implement activity feed endpoint
- [ ] Implement leaderboard endpoint

### Day 26-27: Frontend Social
- [ ] Add Follow/Unfollow button on profile pages
- [ ] Show follower/following counts on profiles
- [ ] Create `frontend/app/leaderboard/page.tsx`
- [ ] Add activity feed section to dashboard
- [ ] Add "People to Follow" suggestions

### Day 28: Profile Sharing
- [ ] Add "Share Profile" button → copy URL to clipboard
- [ ] Test public profile visibility
- [ ] Verify private profiles are blocked from public view

### Day 29-30: Notifications (Basic)
- [ ] Create Notification model in DB
- [ ] Create notification on new follow
- [ ] Show badge count in navbar
- [ ] Create `/notifications` page

**Milestone Check:** Users can follow each other, view leaderboard, share profiles ✅

---

## PHASE 6 — Marketplace UI Polish & Missing Pages
**Duration:** Week 4-5 (Days 28-35)**

### Day 28-29: Home Page Redesign
- [ ] Rewrite hero section for marketplace identity
- [ ] Add "Solve Challenges" + "Browse Courses" + "Connect" feature cards
- [ ] Add leaderboard preview section
- [ ] Add activity feed preview

### Day 30-31: Course Detail Page
- [ ] Complete `frontend/app/course-detail/page.tsx`
- [ ] Show thumbnail, description, instructor, ratings
- [ ] Add "Enroll Now" and "Bookmark" buttons
- [ ] Add related courses section

### Day 32-33: Design Consistency Pass
- [ ] Audit all pages for design consistency
- [ ] Fix any mobile responsiveness issues
- [ ] Add loading skeletons to all data-loading sections
- [ ] Add error states and empty states

### Day 34-35: Testing & Bug Fixes
- [ ] End-to-end test all user flows
- [ ] Fix any broken API calls
- [ ] Fix any UI bugs
- [ ] Performance check (lazy loading images, etc.)

**Milestone Check:** Complete, polished platform ready for demo ✅

---

## Technology Summary — All Free Tools Used

| Tool | Purpose | Cost |
|------|---------|------|
| Next.js 16 | Frontend framework | Free |
| Flask | Backend API | Free |
| SQLite (dev) / PostgreSQL (prod) | Database | Free |
| Sentence Transformers | Neural search | Free |
| TF-IDF (sklearn) | Keyword search | Free |
| YouTube Data API v3 | Course fetching | Free (10k units/day) |
| Coursera Public API | Course fetching | Free |
| Judge0 CE (public or self-hosted) | Code execution | Free |
| Monaco Editor (@monaco-editor/react) | Code editor | Free |
| flask-jwt-extended | JWT auth | Free |
| flask-bcrypt | Password hashing | Free |

---

## Final Feature List (After All Phases)

### Authentication
- [x] Register with username/email/password
- [x] Login → JWT token
- [x] Logout
- [x] Protected routes

### Course Marketplace
- [x] Search 12,000+ courses across YouTube, Udemy, Coursera
- [x] AI-powered semantic + keyword search
- [x] Platform filters
- [x] Course detail pages
- [x] Bookmark/save courses

### Coding Challenges
- [x] 30+ LeetCode-style problems
- [x] Monaco editor (VS Code in browser)
- [x] Multi-language support (Python, JS, Java, C++)
- [x] Real code execution via Judge0
- [x] Track solved/unsolved status

### User Profiles & Social
- [x] Public profile page at /profile/:username
- [x] GitHub-style activity heatmap (green squares)
- [x] Current streak + longest streak
- [x] Problems solved by difficulty (Easy/Medium/Hard)
- [x] Follow / unfollow users
- [x] Follower / following counts
- [x] Leaderboard (top users by problems solved)
- [x] Activity feed (what people you follow are solving)
- [x] Share profile (copy URL)
- [x] Edit profile (bio, avatar, social links)

---

## Start Here: First 3 Commands to Run

```bash
# 1. Install backend auth dependencies
cd d:/FYP/backend
pip install flask-jwt-extended flask-bcrypt

# 2. Start building user model
# Create: backend/app/models/user.py

# 3. Set up frontend auth context
cd d:/FYP/frontend
npm install  # already done but verify
# Create: frontend/app/context/AuthContext.tsx
```
