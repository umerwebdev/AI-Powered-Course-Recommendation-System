<p align="center">
  <img src=".github/assets/banner.png" alt="CourseFusion: AI-Powered Course Recommendation System" width="100%">
</p>

# CourseFusion

CourseFusion helps learners find online courses by describing what they want to learn in plain English. It searches one catalogue of Udemy, MIT OpenCourseWare, Coursera and YouTube courses, ranks the matches, and lets learners practise with coding challenges.

## Features

- **Course search:** understands limits such as "free", "beginner" or "under 5 hours", and ranks by meaning (sentence embeddings) and keywords (TF-IDF).
- **Personal recommendations:** based on each learner's goals, level, budget, tests passed and courses chosen. Every score shows its reasons and how it adds up, and "Not for me" hides a course.
- **Live YouTube results:** every new topic is looked up through the official YouTube API, for both videos and playlists. What is found is saved, so the next search is instant. **Find more on YouTube** looks deeper.
- **Coursera search:** a button opens Coursera's own results for the same topic.
- **Platform comparison:** the five best courses from two platforms for the same goal, with no winner when it is too close to call.
- **Course pages:** full details, similar courses, and YouTube courses played on the page.
- **My Learning:** enroll, track progress, and keep finished and saved courses in one place.
- **Coding challenges:** 23 problems with an in-browser editor, run against test cases in Python or JavaScript, with courses that teach each one.
- **Course tests:** two coding challenges for Python, JavaScript, Node.js, Django and algorithms courses, and an 8-question quiz for the other 29 skills.
- **Accounts and community:** profiles with skills, activity heatmap, following and a leaderboard.

## Tech stack

| Part | Technology |
| --- | --- |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS, Monaco Editor |
| Backend | Python, Flask, SQLAlchemy, JWT authentication |
| Recommendations | scikit-learn (TF-IDF), sentence-transformers (`all-MiniLM-L6-v2`) |
| Database | SQLite by default; set `DATABASE_URL` to use another |

## Project structure

```text
├── backend/
│   ├── app/            Models, routes and services
│   ├── ml/             Processed catalogue and course embeddings
│   ├── scripts/        Course imports, problem seeding and account tools
│   ├── tests/          API tests
│   └── run.py          Starts the API
├── frontend/
│   ├── app/            Pages and components
│   └── lib/            Login state, API and course helpers
├── Course Data/        Original Udemy datasets
└── run.sh              Starts everything on your computer
```

## Course catalogue

| Platform | Courses |
| --- | ---: |
| Udemy | 3,668 |
| MIT OpenCourseWare | 2,445 |
| Coursera | 300 |
| YouTube | 280 |
| **Total** | **6,693** |

The application reads `backend/ml/data/courses.csv`. The rows in `backend/ml/models/course_embeddings.joblib` follow the same order, so delete that file after changing the catalogue. It is rebuilt on the next semantic search.

New YouTube courses are saved in the database, not in this file. To update the MIT courses, run `python scripts/fetch_ocw.py` from `backend/`.

### Where the courses come from

| Source | How it is collected |
| --- | --- |
| YouTube | The official [YouTube Data API](https://developers.google.com/youtube/v3). Saved details are renewed when they are 25 days old, because YouTube asks for at most 30. By using it you agree to the [YouTube Terms of Service](https://www.youtube.com/t/terms); see also the [Google Privacy Policy](https://policies.google.com/privacy) |
| MIT OpenCourseWare | The data file the site publishes for each course, under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The MIT rows in `courses.csv` keep that licence. Descriptions are shortened and converted to plain text. This project is not endorsed by MIT |
| Udemy | The public datasets in `Course Data/` |
| Coursera | 300 courses collected early in the project. Coursera's terms do not allow automated collection, so no more are added and the site links to Coursera's own search instead |

The 280 YouTube rows in `courses.csv` were also collected early in the project, before the official API was used. Once a key is set, their details in the database are renewed through the API.

### Honest data

The source files hold some generated values: every rating, and Coursera prices, lengths and review counts. The site never shows or uses them. Udemy prices and review counts and YouTube view counts are real.

## How ranking works

Each course gets a score out of 100:

| Part | Weight | Based on |
| --- | ---: | --- |
| Match | 40 | Similarity to the search: 90% meaning, 10% keywords |
| Goals | 25 | The learner's chosen skills, when the search is about one of them |
| Level | 15 | The level in the search, or the learner's level |
| Budget | 10 | The price limit in the search, or the learner's budget |
| Feedback | 10 | Courses saved, joined or marked "Not for me" |

Parts with nothing to go on are left out and the rest are scaled back up to 100. Price and length limits typed in a search are strict.

`python scripts/evaluate_search.py` (from `backend/`) measures this on 40 searches in `ml/data/search_benchmark.json`:

| Method | Precision@10 | nDCG@10 |
| --- | ---: | ---: |
| Keywords only | 0.565 | 0.534 |
| Meaning only | 0.750 | 0.731 |
| Previous ranking (average of both) | 0.733 | 0.715 |
| **Current ranking** | **0.835** | **0.820** |

Results are graded by rules based on course titles and tags, not by people, and half of the searches were used for tuning. Use the numbers to compare methods, not as absolute quality.

## Getting started

You need Python 3.12 and Node.js 20.9 or newer. Node.js is also used by the backend to run JavaScript challenge solutions.

On Linux, install the sandbox that runs learners' code: `sudo apt install bubblewrap`. On Windows, use WSL. Without the sandbox everything else works, but code will not run unless you set `ALLOW_UNSANDBOXED_CODE=1`.

### Quick start (Linux, macOS or WSL)

```bash
./run.sh
```

The first run installs the packages, downloads the search models and loads the courses. It then prints the address to open. Press Ctrl+C to stop everything.

| Command | What it does |
| --- | --- |
| `./run.sh` | Starts the backend and frontend together |
| `./run.sh reset-password [name]` | Sets a new password for an account, by username or email |
| `./run.sh youtube-key` | Checks and saves your YouTube API key |
| `./run.sh youtube [topic ...]` | Renews saved YouTube courses, then adds popular topics or the topics you name. Continues the next day when the free searches run out |
| `./run.sh demo` | Creates a demo account with sample activity, or resets it. Username `demo`, password `demo12345` |

The demo password is public, so never create that account on a hosted site. Course images, YouTube videos, the code editor and YouTube searches for new topics need an internet connection.

### YouTube key

Saved courses work without a key. To find new ones, create a free key:

1. Open the [Google Cloud console](https://console.cloud.google.com/projectcreate), sign in and create a project.
2. Open [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com) and choose **Enable**.
3. Open [Credentials](https://console.cloud.google.com/apis/credentials), then **Create credentials** and **API key**. Restrict it to **YouTube Data API v3**.
4. Run `./run.sh youtube-key`, paste the key, and restart CourseFusion.

The free key allows 100 searches a day. A new topic uses 2, and so does each **Find more on YouTube**. When they run out, searches show saved courses until the next day.

To set up each part yourself instead, follow the steps below.

### 1. Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # then fill in the values

python init_backend.py           # downloads models and loads the courses
python run.py                    # also loads the coding challenges
```

The API runs at <http://localhost:5002>.

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

Open <http://localhost:3000>.

## Configuration

| Variable | File | Purpose |
| --- | --- | --- |
| `JWT_SECRET_KEY` | `backend/.env` | Signs login tokens; always set this in production |
| `YOUTUBE_API_KEY` | `backend/.env` | Optional; finds new YouTube courses |
| `DATABASE_URL` | `backend/.env` | Optional database connection |
| `CORS_ORIGINS` | `backend/.env` | Optional frontend origin allowed to call the API |
| `ALLOW_UNSANDBOXED_CODE` | `backend/.env` | Set to `1` to run code without the sandbox, on your own computer only |
| `NEXT_PUBLIC_API_BASE_URL` | `frontend/.env.local` | Backend address used by the browser |

Never commit `.env` files. For a deployed site, set these in the hosting provider. `NEXT_PUBLIC_API_BASE_URL` must be the public backend address, and the frontend must be rebuilt after it changes.

> **Security:** learners' code runs in a [bubblewrap](https://github.com/containers/bubblewrap) sandbox with no network and no access to the project, its keys or its database. Memory, processes, output and time are limited.

## Tests

```bash
# from backend/
pip install pytest && python -m pytest

# from frontend/
npm run build
```

The backend tests use a temporary database. Both checks also run on every pull request.

## Contributing

1. Update `main` and create a branch: `git switch main && git pull && git switch -c feature/short-description`
2. Make the change and run the tests.
3. Push the branch and open a pull request into `main`.
4. Merge once the checks pass.
