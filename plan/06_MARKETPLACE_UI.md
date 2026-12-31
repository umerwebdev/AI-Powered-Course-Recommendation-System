# Plan 06 — Marketplace UI Redesign & New Pages

## Goal
Transform the existing course-listing UI into a full developer marketplace. Add all missing pages (login, register, dashboard, bookmarks, challenges, leaderboard, profile) and update navigation to reflect the new identity.

---

## New Page Inventory

| Route | Page | Status | Priority |
|-------|------|--------|----------|
| / | Home (redesign as marketplace) | Needs update | HIGH |
| /login | Login page | MISSING | HIGH |
| /register | Register page | MISSING | HIGH |
| /dashboard | Personal dashboard | MISSING | HIGH |
| /bookmarks | Bookmarked courses | MISSING | MEDIUM |
| /challenges | Problem list | MISSING | HIGH |
| /challenges/[slug] | Problem solver | MISSING | HIGH |
| /profile/[username] | Public profile | MISSING | HIGH |
| /profile/edit | Edit profile | MISSING | MEDIUM |
| /leaderboard | Top users | MISSING | MEDIUM |
| /search | Course search | EXISTS | Update needed |
| /compare | Platform compare | EXISTS | OK |
| /course-detail | Course detail | STUB | Needs content |

---

## Step 1 — Update Navigation Bar

The current navbar links to non-existent pages.

**New navbar structure:**
```
Logo (CourseFusion)     [Challenges] [Courses] [Leaderboard] [Compare]     [Avatar/Login]
```

When logged in:
```
Logo     [Challenges] [Courses] [Leaderboard]     [🔔] [Avatar ▼]
                                                              ├─ My Profile
                                                              ├─ Dashboard
                                                              ├─ Bookmarks
                                                              ├─ Edit Profile
                                                              └─ Logout
```

**Create shared Navbar component:** `frontend/app/components/Navbar.tsx`
- Currently navbar is duplicated in each page — extract to reusable component
- Use `AuthContext` to determine logged-in state
- Import in `frontend/app/layout.tsx`

---

## Step 2 — Home Page Redesign (/)

The current home page is a course search landing page.
Redesign it to reflect the marketplace identity.

### New Sections:
1. **Hero** — "The Developer Marketplace" with CTAs: [Start Coding] [Browse Courses]
2. **Feature Cards** — 3 columns:
   - 💻 "Solve Challenges" → LeetCode-style problems
   - 📚 "Find Courses" → AI-powered search
   - 👥 "Connect & Grow" → Follow developers, share profiles
3. **Stats Bar** — Live stats: Problems Solved Today | Courses Indexed | Active Users | 
4. **Leaderboard Preview** — Top 5 users of the week
5. **Course Platform Showcase** — YouTube, Udemy, Coursera cards
6. **Activity Feed Preview** — "What developers are solving" (public feed)
7. **CTA** — "Join CourseFusion — Build Your Developer Profile Today"

---

## Step 3 — Login Page (/login)

**File to create:** `frontend/app/login/page.tsx`

Design: Centered card on dark background with aurora effect (matches existing theme)

```
┌─────────────────────────┐
│      🎓 CourseFusion    │
│                         │
│  Welcome back           │
│                         │
│  [Email or Username  ]  │
│  [Password           ]  │
│                         │
│  [        Sign In     ] │
│                         │
│  Don't have an account? │
│  [Create Account]       │
└─────────────────────────┘
```

Logic:
- Calls `POST /api/auth/login`
- On success: store JWT, redirect to `/dashboard`
- On error: show inline error (wrong password / user not found)
- Show loading spinner on submit
- "Forgot password" (optional for FYP)

---

## Step 4 — Register Page (/register)

**File to create:** `frontend/app/register/page.tsx`

```
┌─────────────────────────┐
│      🎓 CourseFusion    │
│                         │
│  Create your account    │
│                         │
│  [Username            ] │
│  [Email               ] │
│  [Password            ] │
│  [Confirm Password    ] │
│                         │
│  [     Get Started    ] │
│                         │
│  Already a member?      │
│  [Sign In]              │
└─────────────────────────┘
```

Validation:
- Username: 3-20 chars, letters/numbers/underscores only
- Email: valid format
- Password: 8+ chars, at least 1 number
- Confirm password must match

---

## Step 5 — Dashboard Page (/dashboard) [Protected]

**File to create:** `frontend/app/dashboard/page.tsx`

### Layout:
```
┌─────────────────────────────────────────────────────────┐
│  Good morning, John! 👋          [+5 Problems Today 🔥] │
├──────────────┬──────────────────────────────────────────┤
│  STATS       │  CONTINUE WHERE YOU LEFT OFF             │
│  142 solved  │  [Problem Card: Two Sum]                 │
│  🔥 14 days  │  [Resume →]                              │
│  #1247 rank  │                                          │
├──────────────┴──────────────────────────────────────────┤
│  YOUR ACTIVITY (mini heatmap — last 3 months)           │
│  [Heatmap component]                                     │
├─────────────────────────────────────────────────────────┤
│  ACTIVITY FEED           │  RECOMMENDED COURSES         │
│  [Following feed]        │  [3 course cards]            │
└──────────────────────────┴──────────────────────────────┘
```

---

## Step 6 — Bookmarks Page (/bookmarks) [Protected]

**File to create:** `frontend/app/bookmarks/page.tsx`

- Fetches `GET /api/user/bookmarks`
- Displays as course cards (same card component as search results)
- "Remove bookmark" button on each card
- Empty state: "No bookmarks yet. Start exploring courses!"
- Link to `/search`

---

## Step 7 — Course Detail Page Fix

Currently `frontend/app/course-detail/page.tsx` is a stub.

**Improve it to show:**
- Course thumbnail
- Title, instructor, platform badge
- Rating, reviews count, price
- Description
- "Enroll Now" button → opens course URL in new tab
- "Bookmark" toggle button → calls `POST /api/bookmarks/:course_id`
- Related courses section (AI recommended based on tags)

---

## Step 8 — Search Page Updates

**Modify** `frontend/app/search/page.tsx`:

Current: Works for Udemy only (no real YouTube/Coursera data)

Updates:
1. Platform filter buttons now use real data (once YouTube + Coursera added)
2. Add "Difficulty" filter (Beginner, Intermediate, Advanced)
3. Add price filter (Free, Paid, All)
4. Add sort options (Relevance, Rating, Reviews, Price)
5. Add "Bookmark" button on each course card
6. Show course platform badge colored by platform

---

## Step 9 — Challenges Page (/challenges)

**File to create:** `frontend/app/challenges/page.tsx`

Design inspired by LeetCode's problem list:

```
┌─────────────────────────────────────────────────────────┐
│  🧩 Coding Challenges              [142/300 Solved]     │
│  [All ▼] [Easy ▼] [Medium ▼] [Hard ▼] [Search...]     │
├─────────────────────────────────────────────────────────┤
│  # │ Title              │ Difficulty │ Tags     │ Status │
├─────────────────────────────────────────────────────────┤
│  1 │ Two Sum            │ 🟢 Easy    │ Array    │ ✅     │
│  2 │ Valid Parentheses  │ 🟢 Easy    │ Stack    │ ✅     │
│  3 │ Longest Substring  │ 🟡 Medium  │ String   │ —      │
│  4 │ Median of Arrays   │ 🔴 Hard    │ Array    │ —      │
└─────────────────────────────────────────────────────────┘
```

---

## Step 10 — Challenge Solver Page (/challenges/[slug])

**File to create:** `frontend/app/challenges/[slug]/page.tsx`

This is the core feature page. (Detailed in Plan 03, but UI notes here)

Visual design:
- Dark theme (matches the existing dark aesthetic)
- Left panel: Problem description with syntax-highlighted examples
- Right panel: Monaco Editor (VS Code-like)
- Bottom panel (slides up): Test results with green/red indicators
- Confetti animation on first solve 🎉

---

## Step 11 — Theme & Design Consistency

The existing pages use a navy/electric-blue dark theme which is great.
New pages should use the same design tokens from `frontend/app/globals.css`:
- Background: `#020817`
- Glass cards: `backdrop-filter: blur(20px)`
- Primary: `#2563eb` (blue-600)
- Accent: `#0ea5e9` (cyan)
- Text: `#f1f5f9` on dark

Add to globals.css:
- `.badge-green` — for Easy difficulty
- `.badge-orange` — for Medium difficulty  
- `.badge-red` — for Hard difficulty
- `.card-problem` — problem list row style
- `.profile-card` — profile card glass style

---

## Step 12 — Mobile Responsiveness

Ensure all new pages work on mobile:
- Navbar collapses to hamburger
- Challenge solver stacks vertically (editor below description)
- Heatmap scrolls horizontally
- Profile stats stack in 2x2 grid on small screens

---

## Done When:
- [ ] All 14 pages exist and are navigable
- [ ] Navbar is shared component with auth state
- [ ] Home page reflects marketplace identity
- [ ] Login + Register pages work end-to-end
- [ ] Dashboard loads user-specific data
- [ ] Bookmarks page shows saved courses
- [ ] Challenges list page renders problems
- [ ] Challenge solver renders Monaco editor
- [ ] Profile pages load correctly
- [ ] Leaderboard page works
- [ ] Design is consistent across all pages
