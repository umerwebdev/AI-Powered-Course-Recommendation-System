# Plan 03 — LeetCode-Style Coding Challenge Engine

## Goal
Build a fully working coding challenge system where users solve programming problems in-browser, submit code, and get pass/fail feedback. Solutions are tracked and power the GitHub activity heatmap.

---

## Architecture Overview

```
User writes code in Monaco Editor (browser)
    ↓
Frontend sends code + language + problem_id to backend
    ↓
Backend calls Judge0 CE (free open-source code runner)
    ↓
Judge0 runs code in sandboxed container
    ↓
Returns stdout, stderr, status
    ↓
Backend checks output vs expected output
    ↓
If correct: mark as solved, record in SolvedProblem table
    ↓
This triggers green square on the heatmap
```

---

## Free Code Execution: Judge0 CE

### What is Judge0?
Judge0 Community Edition is the open-source version of the LeetCode-style judge.
- GitHub: https://github.com/judge0/judge0
- It supports 60+ programming languages
- It is 100% free and self-hostable

### Option A: Use Judge0 CE Public API (Free, No Setup)
URL: `https://judge0-ce.p.rapidapi.com`
Free tier on RapidAPI: 50 requests/day (too low for production)

### Option B (RECOMMENDED): Use judge0.com Free Tier
URL: `https://api.judge0.com`
The official hosted version provides a free tier, no API key needed for basic use.
Endpoint: `https://api.judge0.com/submissions?base64_encoded=false&wait=true`

### Option C (BEST for Production): Self-Host Judge0 CE
If you have any server/VPS (or use Railway/Render free tier):
- Deploy Judge0 CE using Docker Compose
- Completely free, no rate limits
- One-time setup: `docker-compose up -d`
- See: https://github.com/judge0/judge0/blob/master/CHANGELOG.md

For FYP purposes, start with Option B, plan for Option C in deployment.

---

## Step 1 — Problem Database

### Create Problem Model

**File to create:** `backend/app/models/problem.py`

```python
from .. import db
from datetime import datetime

class Problem(db.Model):
    id          = db.Column(db.Integer, primary_key=True)
    slug        = db.Column(db.String(100), unique=True, nullable=False)  # e.g. "two-sum"
    title       = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    difficulty  = db.Column(db.String(20))  # easy, medium, hard
    tags        = db.Column(db.String(500))  # "arrays,hash-map"
    examples    = db.Column(db.Text)         # JSON string of [{input, output, explanation}]
    constraints = db.Column(db.Text)
    
    # Starter code templates per language
    starter_python  = db.Column(db.Text)
    starter_js      = db.Column(db.Text)
    starter_java    = db.Column(db.Text)
    starter_cpp     = db.Column(db.Text)
    
    # Hidden test cases (JSON array of {input, expected_output})
    test_cases      = db.Column(db.Text)   # JSON, never sent to frontend
    
    created_at      = db.Column(db.DateTime, default=datetime.utcnow)
    is_active       = db.Column(db.Boolean, default=True)

class SolvedProblem(db.Model):
    id          = db.Column(db.Integer, primary_key=True)
    user_id     = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    problem_id  = db.Column(db.Integer, db.ForeignKey('problem.id'), nullable=False)
    solved_at   = db.Column(db.DateTime, default=datetime.utcnow)
    language    = db.Column(db.String(30))  # python, javascript, java, cpp
    code        = db.Column(db.Text)         # User's accepted solution

class Submission(db.Model):
    id          = db.Column(db.Integer, primary_key=True)
    user_id     = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    problem_id  = db.Column(db.Integer, db.ForeignKey('problem.id'), nullable=False)
    code        = db.Column(db.Text)
    language    = db.Column(db.String(30))
    status      = db.Column(db.String(30))  # accepted, wrong_answer, runtime_error, etc.
    runtime_ms  = db.Column(db.Integer)
    submitted_at = db.Column(db.DateTime, default=datetime.utcnow)
```

---

## Step 2 — Seed Problem Data (Free LeetCode Clones)

### Source: LeetCode Problems JSON (Open Source)
Many public repos contain LeetCode problems in JSON format.
Use this GitHub repository (free, no license issues for educational use):
`https://github.com/hxu296/leetcode-company-wise-problems-2022`

Or seed manually with 20-30 classic problems to start:
- Two Sum
- Valid Parentheses
- Reverse Linked List
- FizzBuzz
- Fibonacci
- Binary Search
- Palindrome Check
- etc.

**File to create:** `backend/scripts/seed_problems.py`

This script inserts ~30 classic beginner/intermediate problems into the DB.

---

## Step 3 — Code Execution Service

**File to create:** `backend/app/services/code_runner.py`

```python
import requests
import json

# Language IDs for Judge0 CE
LANGUAGE_IDS = {
    "python":     71,  # Python 3
    "javascript": 63,  # Node.js
    "java":       62,  # Java
    "cpp":        54,  # C++ (GCC)
    "c":          50,  # C (GCC)
}

JUDGE0_BASE = "https://api.judge0.com"  # Free public endpoint

def run_code(code: str, language: str, stdin: str = "") -> dict:
    lang_id = LANGUAGE_IDS.get(language)
    if not lang_id:
        return {"error": "Unsupported language"}
    
    payload = {
        "source_code": code,
        "language_id": lang_id,
        "stdin": stdin,
    }
    
    resp = requests.post(
        f"{JUDGE0_BASE}/submissions?base64_encoded=false&wait=true",
        json=payload,
        timeout=30
    )
    
    if resp.status_code != 201:
        return {"error": "Judge0 unavailable"}
    
    result = resp.json()
    return {
        "status": result.get("status", {}).get("description", "Unknown"),
        "stdout": result.get("stdout", ""),
        "stderr": result.get("stderr", ""),
        "runtime_ms": result.get("time"),
        "memory_kb": result.get("memory"),
    }

def check_solution(code: str, language: str, test_cases: list) -> dict:
    """
    Runs code against all test cases.
    Returns: { passed: int, total: int, results: [...] }
    """
    results = []
    passed = 0
    
    for tc in test_cases:
        output = run_code(code, language, tc["input"])
        actual = (output.get("stdout") or "").strip()
        expected = str(tc["expected_output"]).strip()
        ok = actual == expected
        if ok:
            passed += 1
        results.append({
            "input": tc["input"],
            "expected": expected,
            "actual": actual,
            "passed": ok,
            "runtime_ms": output.get("runtime_ms"),
        })
    
    return {
        "passed": passed,
        "total": len(test_cases),
        "all_passed": passed == len(test_cases),
        "results": results
    }
```

---

## Step 4 — Challenge API Routes

**File to create:** `backend/app/routes/challenges.py`

| Method | Route | Auth Required | Description |
|--------|-------|---------------|-------------|
| GET    | /api/problems | No | List all problems with filters |
| GET    | /api/problems/:slug | No | Get problem details + starter code |
| POST   | /api/problems/:slug/run | Yes | Run code (no save, just test) |
| POST   | /api/problems/:slug/submit | Yes | Submit for final evaluation |
| GET    | /api/problems/:slug/submissions | Yes | Get user's past submissions |

---

## Step 5 — Frontend: Problems List Page

**File to create:** `frontend/app/challenges/page.tsx`

UI Features:
- Grid of problem cards with difficulty badges (Easy=green, Medium=orange, Hard=red)
- Filter by: Difficulty, Tags (Arrays, DP, Trees, etc.), Status (Solved, Unsolved)
- Search bar to find specific problems
- Progress bar showing X/Total solved
- Each card shows: Problem title, difficulty, tags, solve count

---

## Step 6 — Frontend: Problem Solving Page

**File to create:** `frontend/app/challenges/[slug]/page.tsx`

Layout (split-pane like LeetCode):
```
┌─────────────────────┬──────────────────────────┐
│  Problem Description │   Code Editor (Monaco)   │
│                     │                           │
│  Title + Difficulty │  Language Selector        │
│  Description        │  [Python | JS | Java | C++]│
│  Examples           │                           │
│  Constraints        │  [Code goes here...]      │
│                     │                           │
│  My Submissions tab │  [Run Code] [Submit]      │
│                     │                           │
│                     │  Test Output Panel        │
│                     │  ✅ Test 1 passed         │
│                     │  ❌ Test 2 failed         │
└─────────────────────┴──────────────────────────┘
```

### Monaco Editor (Free)
Install: `npm install @monaco-editor/react`
This is the exact same editor as VS Code, completely free, works in browser.

```tsx
import Editor from "@monaco-editor/react";

<Editor
  height="500px"
  language={selectedLanguage}
  value={code}
  onChange={(val) => setCode(val || "")}
  theme="vs-dark"
  options={{
    fontSize: 14,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
  }}
/>
```

---

## Step 7 — Run vs Submit Flow

### "Run Code" (tests visible test cases only, not saved):
1. Frontend sends code + language + problem_slug to `POST /api/problems/:slug/run`
2. Backend runs against 2-3 visible test cases shown in the problem description
3. Returns results immediately
4. No auth required, no score recorded

### "Submit" (tests all hidden cases, saves result):
1. Requires auth (JWT)
2. Backend runs against ALL hidden test cases
3. If all pass: mark as `SolvedProblem`, return 200
4. This solve gets recorded with timestamp → powers the heatmap
5. Frontend shows confetti animation 🎉 on first solve

---

## Step 8 — Solved Status on Problem List

When user is logged in:
- Fetch their solved problem IDs from `GET /api/auth/me/solved`
- Mark solved problems with a green checkmark ✅ on the list
- Show progress: "42 / 150 solved"

---

## Done When:
- [ ] 20+ problems seeded in database
- [ ] `/challenges` page shows problem list with filters
- [ ] `/challenges/two-sum` loads problem with Monaco editor
- [ ] "Run Code" works and shows test results
- [ ] "Submit" validates all test cases
- [ ] Correct submission marks problem as solved in DB
- [ ] Solved problems visible on user profile
