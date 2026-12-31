# Plan 01 — Authentication System & User Profiles

## Goal
Implement a complete auth system: user registration, login, logout, JWT tokens, and a user model that will be the backbone of the profile system.

---

## Step 1 — Install Required Backend Packages

Add to `backend/requirements.txt`:
```
flask-jwt-extended
flask-bcrypt
marshmallow
```

Run: `pip install flask-jwt-extended flask-bcrypt marshmallow`

---

## Step 2 — Create User Model

**File to create:** `backend/app/models/user.py`

```python
from .. import db
from datetime import datetime

class User(db.Model):
    id             = db.Column(db.Integer, primary_key=True)
    username       = db.Column(db.String(50), unique=True, nullable=False)
    email          = db.Column(db.String(120), unique=True, nullable=False)
    password_hash  = db.Column(db.String(256), nullable=False)
    display_name   = db.Column(db.String(100))
    bio            = db.Column(db.Text)
    avatar_url     = db.Column(db.String(500))
    github_url     = db.Column(db.String(200))
    linkedin_url   = db.Column(db.String(200))
    created_at     = db.Column(db.DateTime, default=datetime.utcnow)
    is_public      = db.Column(db.Boolean, default=True)

    # Relationships
    solved_problems = db.relationship('SolvedProblem', backref='user', lazy=True)
    bookmarks       = db.relationship('Bookmark', backref='user', lazy=True)
    followers       = db.relationship('Follow', foreign_keys='Follow.followed_id', backref='followed', lazy=True)
    following       = db.relationship('Follow', foreign_keys='Follow.follower_id', backref='follower', lazy=True)

    def to_public_dict(self):
        return {
            'id': self.id,
            'username': self.username,
            'display_name': self.display_name or self.username,
            'bio': self.bio,
            'avatar_url': self.avatar_url,
            'github_url': self.github_url,
            'linkedin_url': self.linkedin_url,
            'created_at': self.created_at.isoformat(),
            'is_public': self.is_public,
            'total_solved': len(self.solved_problems),
        }
```

---

## Step 3 — Add JWT and Bcrypt to Flask App

**Modify:** `backend/app/__init__.py`

```python
from flask_jwt_extended import JWTManager
from flask_bcrypt import Bcrypt
import os

bcrypt = Bcrypt()
jwt = JWTManager()

def create_app():
    # ... existing code ...
    app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY', 'dev-secret-change-in-prod')
    app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(days=7)

    bcrypt.init_app(app)
    jwt.init_app(app)

    # Register auth blueprint
    from .routes.auth import auth_bp
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    # ... rest of code ...
```

---

## Step 4 — Create Auth Routes

**File to create:** `backend/app/routes/auth.py`

### Endpoints to implement:

| Method | Route | Description |
|--------|-------|-------------|
| POST | /api/auth/register | Create new user account |
| POST | /api/auth/login | Returns JWT access token |
| POST | /api/auth/logout | Client deletes token (stateless) |
| GET  | /api/auth/me | Returns current user from JWT |
| PUT  | /api/auth/me | Update profile info |

### Register Logic:
1. Validate: username (3-20 chars, alphanumeric), email format, password >= 8 chars
2. Check uniqueness in DB
3. Hash password with bcrypt (cost factor 12)
4. Create User record
5. Return JWT token immediately (auto-login after register)

### Login Logic:
1. Find user by email or username
2. Compare bcrypt hash
3. Return JWT access token (expires in 7 days)
4. Return user public profile

---

## Step 5 — Frontend: Auth Pages

### Files to create:
- `frontend/app/login/page.tsx` — Login form
- `frontend/app/register/page.tsx` — Registration form
- `frontend/lib/auth.ts` — Auth helper functions (store/get/delete JWT)

### Auth Flow (Client):
1. On login: store JWT in `localStorage` as `cf_token`
2. On every API call: send `Authorization: Bearer <token>` header
3. On logout: clear `cf_token` from localStorage, redirect to home
4. Create a React Context `AuthContext` to share user state across pages

### `frontend/lib/auth.ts` functions needed:
```typescript
export function getToken(): string | null
export function setToken(token: string): void
export function clearToken(): void
export function isLoggedIn(): boolean
export async function getCurrentUser(): Promise<User | null>
```

---

## Step 6 — Frontend: Protect Routes

Create `frontend/app/components/ProtectedRoute.tsx`:
- Wraps pages that require auth
- Redirects to `/login` if no valid JWT
- Pages that need protection: `/dashboard`, `/profile/edit`, `/challenges` (attempt submit)

---

## Step 7 — Update Navbar

**Modify:** `frontend/app/page.tsx` and shared layout

Current navbar shows static "Sign In" and "Get Started" buttons.

Replace with dynamic auth state:
- **Not logged in:** Show "Sign In" + "Get Started"
- **Logged in:** Show avatar, username, dropdown with (Profile, Dashboard, Logout)

---

## Step 8 — User Profile Route

Create route `frontend/app/profile/[username]/page.tsx`:

Displays:
- Avatar, display name, bio
- Social links (GitHub, LinkedIn)
- Stats: problems solved, streak, member since
- GitHub-style activity heatmap (covered in Plan 04)
- List of solved problems
- Enrolled/bookmarked courses

Public URL: `https://yourdomain.com/profile/johndoe`

---

## Step 9 — Dashboard Route

Create `frontend/app/dashboard/page.tsx` (protected):

Shows:
- "Welcome back, [name]!"
- Recent activity
- Continue solving (last attempted problem)
- Bookmarked courses
- Progress stats

---

## Step 10 — Bookmarks Fix

The navbar links to `/bookmarks` but this route doesn't exist.

**Fix:** Create `frontend/app/bookmarks/page.tsx`
- Requires auth
- Fetches user's bookmarked courses from `GET /api/user/bookmarks`
- Displays as course cards

Also fix the `Bookmark` model in `backend/app/models/course.py` to have `user_id` FK:
```python
class Bookmark(db.Model):
    id        = db.Column(db.Integer, primary_key=True)
    user_id   = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    course_id = db.Column(db.Integer, db.ForeignKey('course.id'), nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
```

---

## Security Checklist
- [ ] Passwords hashed with bcrypt (never stored plain)
- [ ] JWT secret key from environment variable
- [ ] HTTPS only in production (CORS configured properly)
- [ ] Rate limit login endpoint (max 10 attempts per IP per minute)
- [ ] Validate and sanitize all user inputs
- [ ] Email verification (optional for FYP, recommended for production)

---

## Done When:
- [ ] User can register at `/register` → auto-logged in → redirected to dashboard
- [ ] User can login at `/login` → JWT stored → navbar shows username
- [ ] User can logout → token cleared → navbar shows Sign In
- [ ] `/profile/username` loads public profile
- [ ] `/dashboard` loads private dashboard (redirect to login if not auth)
- [ ] Bookmarks work per-user
