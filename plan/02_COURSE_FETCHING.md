# Plan 02 — Multi-Platform Course Fetching (YouTube + Coursera + Udemy Fix)

## Goal
Populate the database with real course data from YouTube, Coursera, and Udemy using only free methods — no paid APIs needed.

---

## Current Situation

| Platform | Data | Working? | Issue |
|----------|------|----------|-------|
| Udemy | 8500+ courses CSV in `Course Data/` | Partial | CSV loaded but scraper needs fix |
| YouTube | 0 courses | No | Needs YouTube Data API v3 (FREE quota) |
| Coursera | 0 courses | No | Needs scraper / public dataset |

---

## Method Overview (All Free)

| Platform | Method | Cost |
|----------|--------|------|
| YouTube | YouTube Data API v3 (free 10,000 units/day) | FREE |
| Coursera | Public dataset (Kaggle) + scraper | FREE |
| Udemy | Fix existing CSV importer + existing scraper | FREE |

---

## PLATFORM 1: YouTube — YouTube Data API v3

### Why it's Free
Google gives 10,000 API units/day free. A search costs 100 units. That's 100 free searches per day, which is plenty for seeding.

### Step 1 — Get API Key (Free)
1. Go to https://console.cloud.google.com/
2. Create new project → Enable "YouTube Data API v3"
3. Create API key → Restrict to YouTube Data API v3
4. Cost: $0 (free tier 10,000 units/day)

### Step 2 — Create YouTube Scraper Script

**File to create:** `backend/scripts/fetch_youtube.py`

```python
import requests
import csv
import time

API_KEY = "YOUR_YOUTUBE_API_KEY"  # Put in .env file
BASE_URL = "https://www.googleapis.com/youtube/v3"

SEARCH_QUERIES = [
    "python programming tutorial full course",
    "javascript full course beginner",
    "react tutorial complete",
    "machine learning course",
    "web development full course",
    "data science tutorial",
    "node.js tutorial",
    "django tutorial",
    "java programming full course",
    "c++ programming tutorial",
    # Add more as needed
]

def search_youtube(query, max_results=50):
    url = f"{BASE_URL}/search"
    params = {
        "part": "snippet",
        "q": query,
        "type": "video",
        "videoDuration": "long",  # Only long videos (> 20 min) = full courses
        "order": "relevance",
        "maxResults": max_results,
        "key": API_KEY
    }
    resp = requests.get(url, params=params)
    return resp.json().get("items", [])

def get_video_details(video_ids):
    url = f"{BASE_URL}/videos"
    params = {
        "part": "statistics,contentDetails,snippet",
        "id": ",".join(video_ids),
        "key": API_KEY
    }
    resp = requests.get(url, params=params)
    return resp.json().get("items", [])

def run():
    rows = []
    for query in SEARCH_QUERIES:
        items = search_youtube(query)
        ids = [i["id"]["videoId"] for i in items if "videoId" in i.get("id", {})]
        details = get_video_details(ids)
        for v in details:
            snip = v["snippet"]
            stats = v.get("statistics", {})
            rows.append({
                "title": snip["title"],
                "instructor": snip["channelTitle"],
                "platform": "youtube",
                "rating": 5.0,  # YouTube has likes, not ratings — default 5
                "reviews": int(stats.get("viewCount", 0)),
                "price": 0.0,   # YouTube is always free
                "difficulty": "all",
                "duration": 0,  # parse from contentDetails if needed
                "thumbnail": snip["thumbnails"]["high"]["url"],
                "tags": query,
                "description": snip["description"][:500],
                "url": f"https://www.youtube.com/watch?v={v['id']}",
                "subject": query
            })
        time.sleep(0.5)
    
    # Save to CSV
    with open("ml/data/youtube_courses.csv", "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    print(f"Saved {len(rows)} YouTube courses")

if __name__ == "__main__":
    run()
```

### Step 3 — Merge Into Main courses.csv
After running: append youtube_courses.csv to courses.csv, renumber IDs.

### Expected Result
~500-2000 real YouTube course videos added to the database.

---

## PLATFORM 2: Coursera — Free Dataset + Light Scraper

### Option A (Recommended): Use Pre-built Kaggle Dataset
1. Download: https://www.kaggle.com/datasets/siddharthm1698/coursera-course-dataset
   - File: `coursera_data.csv` (no account needed, it's public)
   - Contains: title, organization, certificate type, rating, difficulty, url, description
   - ~3000 courses

**File to create:** `backend/scripts/process_coursera_csv.py`

```python
import pandas as pd

df = pd.read_csv("coursera_data.csv")

# Normalize columns to match our schema
result = pd.DataFrame({
    "title": df["Name"],
    "instructor": df["Organization"],
    "platform": "coursera",
    "rating": pd.to_numeric(df["Rating"], errors="coerce").fillna(4.5),
    "reviews": pd.to_numeric(df["Reviews"].str.replace(",",""), errors="coerce").fillna(0),
    "price": 0.0,  # Coursera audit = free
    "difficulty": df["Difficulty Level"].str.lower(),
    "duration": 10,  # Coursera doesn't give hours, set default
    "thumbnail": "",  # Will be empty, can enhance later
    "tags": df["Skills"],
    "description": df["Course Description"].fillna(""),
    "url": df["Course URL"],
    "subject": df["Name"]
})

result.to_csv("backend/ml/data/coursera_courses.csv", index=False)
print(f"Processed {len(result)} Coursera courses")
```

### Option B: Coursera Public Catalog API (No Auth Needed)
Coursera has an unofficial catalog endpoint:
`https://api.coursera.org/api/courses.v1?fields=name,slug,description,photoUrl&limit=100`

This is public/no API key needed. Paginate through it to get thousands of courses.

**File to create:** `backend/scripts/fetch_coursera_api.py`

```python
import requests
import csv

BASE = "https://api.coursera.org/api/courses.v1"
params = {
    "fields": "name,slug,description,photoUrl,primaryLanguages",
    "limit": 100,
    "start": 0
}

all_courses = []
while True:
    resp = requests.get(BASE, params=params).json()
    items = resp.get("elements", [])
    if not items:
        break
    for item in items:
        all_courses.append({
            "title": item.get("name", ""),
            "instructor": "Coursera Instructor",
            "platform": "coursera",
            "rating": 4.5,
            "reviews": 1000,
            "price": 0.0,
            "difficulty": "intermediate",
            "duration": 10,
            "thumbnail": item.get("photoUrl", ""),
            "tags": item.get("name", ""),
            "description": item.get("description", "")[:500],
            "url": f"https://www.coursera.org/learn/{item.get('slug','')}",
            "subject": item.get("name", "")
        })
    params["start"] += 100
    if params["start"] > 5000:
        break

# Save to CSV
with open("ml/data/coursera_courses.csv", "w", newline="", encoding="utf-8") as f:
    if all_courses:
        writer = csv.DictWriter(f, fieldnames=all_courses[0].keys())
        writer.writeheader()
        writer.writerows(all_courses)
print(f"Fetched {len(all_courses)} courses")
```

---

## PLATFORM 3: Fix Udemy Fetching

### Current Problem
The Udemy scraper in `Udemy_bot-main/` scrapes `udemyfreebies.com` for free coupon courses.
The main app reads from `ml/data/courses.csv` but the Udemy CSV from `Course Data/` needs to be processed and imported.

### Step 1 — Fix the CSV Processor
**Modify:** `backend/process_csvs.py` (already exists but needs fixes)

The CSV at `Course Data/udemy_courses.csv` has columns that need to be mapped:
- `course_title` → `title`
- `num_subscribers` → `reviews`
- `avg_rating` → `rating`
- `is_paid` → `price` (True=99.99, False=0)
- `content_duration` → `duration`

Run the processor to populate `backend/ml/data/courses.csv`.

### Step 2 — Update Platform Filter in Search
In `backend/app/routes/main.py`, currently filters by `platform` field.
Make sure Udemy, YouTube, Coursera all use consistent lowercase platform names.

---

## Step 4 — Unified CSV Merge Script

**File to create:** `backend/scripts/merge_all_courses.py`

```python
import pandas as pd
import os

output_path = "ml/data/courses.csv"
sources = [
    "ml/data/udemy_courses.csv",
    "ml/data/youtube_courses.csv",
    "ml/data/coursera_courses.csv",
]

dfs = []
for path in sources:
    if os.path.exists(path):
        df = pd.read_csv(path)
        dfs.append(df)

combined = pd.concat(dfs, ignore_index=True)
combined["id"] = range(1, len(combined) + 1)
combined.to_csv(output_path, index=False)
print(f"Total courses in DB: {len(combined)}")
```

---

## Step 5 — Add Backend Script for One-Command Import

Create `backend/scripts/seed_all.py`:
- Runs each scraper/processor in order
- Merges outputs
- Calls `/api/init-db` to reload into SQLite

---

## Step 6 — Add Platform Filter to Frontend

**Modify:** `frontend/app/search/page.tsx`

- Add YouTube, Coursera, Udemy filter buttons (already shown in UI, wire them up)
- Platform badges should be color coded:
  - YouTube = Red
  - Coursera = Blue
  - Udemy = Purple

---

## Expected Final Data

| Platform | Courses | Source |
|----------|---------|--------|
| Udemy | 8,500+ | Existing CSV + scraper |
| YouTube | 500-2000 | YouTube API v3 (free) |
| Coursera | 2,000-5,000 | Kaggle dataset + public API |
| **Total** | **~12,000+** | |

---

## Done When:
- [ ] YouTube API key set up in `.env`
- [ ] `fetch_youtube.py` runs and outputs `youtube_courses.csv`
- [ ] Coursera CSV processed and saved
- [ ] All platforms merged into `ml/data/courses.csv`
- [ ] Search page correctly filters by platform showing real results for each
- [ ] Platform badges show correct counts
