# Plan 05 — Social Features (Follow, Connect, Share Profiles)

## Goal
Add a social layer to the platform: users can follow each other, view each other's public profiles, and share their profiles. This creates a developer community around the marketplace.

---

## Step 1 — Follow System (Backend)

### Follow Model

**Add to** `backend/app/models/user.py`:

```python
class Follow(db.Model):
    id          = db.Column(db.Integer, primary_key=True)
    follower_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    followed_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Ensure can't follow same user twice
    __table_args__ = (
        db.UniqueConstraint('follower_id', 'followed_id', name='unique_follow'),
    )
```

### Follow API Routes

**File to create:** `backend/app/routes/social.py`

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST   | /api/follow/:username | Yes | Follow a user |
| DELETE | /api/follow/:username | Yes | Unfollow a user |
| GET    | /api/profile/:username/followers | No | Get follower list |
| GET    | /api/profile/:username/following | No | Get following list |
| GET    | /api/feed | Yes | Activity feed from followed users |
| GET    | /api/leaderboard | No | Top users by problems solved |

### Follow Endpoint Logic:
```python
@social_bp.route('/api/follow/<username>', methods=['POST'])
@jwt_required()
def follow_user(username):
    current_user_id = get_jwt_identity()
    target = User.query.filter_by(username=username).first_or_404()
    
    if target.id == current_user_id:
        return jsonify({"error": "Cannot follow yourself"}), 400
    
    existing = Follow.query.filter_by(
        follower_id=current_user_id,
        followed_id=target.id
    ).first()
    
    if existing:
        return jsonify({"error": "Already following"}), 409
    
    follow = Follow(follower_id=current_user_id, followed_id=target.id)
    db.session.add(follow)
    db.session.commit()
    
    return jsonify({"message": f"Now following {username}"})
```

---

## Step 2 — Activity Feed

When a user follows others, their homepage dashboard shows what followed users did recently.

### Feed Data (Recent 20 events from followed users):
```python
@social_bp.route('/api/feed', methods=['GET'])
@jwt_required()
def get_feed():
    current_user_id = get_jwt_identity()
    
    # Get IDs of people current user follows
    following_ids = [f.followed_id for f in Follow.query.filter_by(follower_id=current_user_id).all()]
    
    # Get recent solved problems from those people
    recent = SolvedProblem.query.filter(
        SolvedProblem.user_id.in_(following_ids)
    ).order_by(SolvedProblem.solved_at.desc()).limit(20).all()
    
    feed = []
    for s in recent:
        user = User.query.get(s.user_id)
        problem = Problem.query.get(s.problem_id)
        feed.append({
            "type": "solved_problem",
            "user": user.to_public_dict(),
            "problem": {"title": problem.title, "slug": problem.slug, "difficulty": problem.difficulty},
            "timestamp": s.solved_at.isoformat()
        })
    
    return jsonify(feed)
```

---

## Step 3 — Leaderboard

**Route:** `GET /api/leaderboard`

```python
@social_bp.route('/api/leaderboard', methods=['GET'])
def leaderboard():
    # Count solved problems per user, join with user info
    from sqlalchemy import func
    
    results = db.session.query(
        User,
        func.count(SolvedProblem.id).label('solved_count')
    ).join(SolvedProblem, User.id == SolvedProblem.user_id)\
     .filter(User.is_public == True)\
     .group_by(User.id)\
     .order_by(func.count(SolvedProblem.id).desc())\
     .limit(50)\
     .all()
    
    return jsonify([{
        "rank": i + 1,
        "username": user.username,
        "display_name": user.display_name or user.username,
        "avatar_url": user.avatar_url,
        "solved_count": count
    } for i, (user, count) in enumerate(results)])
```

---

## Step 4 — Frontend: Profile Page (Public)

**File to create:** `frontend/app/profile/[username]/page.tsx`

### Layout:
```
┌─────────────────────────────────────────────────────┐
│  [Avatar]  John Doe                    [Follow] [Share]  │
│  @johndoe                                               │
│  "Full-stack developer | Love DSA"                       │
│  🔗 github.com/johndoe  🔗 linkedin.com/in/johndoe     │
│  Member since Sep 2026                                   │
├─────────────────────────────────────────────────────────┤
│  [142 Solved]  [🔥14 Day Streak]  [#1,247 Rank]        │
│  Easy: ████░░░░ 80   Medium: ███░░░░ 45   Hard: █░░ 17 │
├─────────────────────────────────────────────────────────┤
│  Activity (Last 365 Days)                               │
│  [GitHub-style Heatmap]                                 │
├─────────────────────────────────────────────────────────┤
│  Recent Solves           │  Bookmarked Courses          │
│  ✅ Two Sum (Easy)       │  🎓 Python Full Course       │
│  ✅ Valid Parentheses    │  🎓 React Complete Guide     │
│  ...                    │  ...                          │
└─────────────────────────────────────────────────────────┘
```

### Follow Button Behavior:
- If not logged in: clicking redirects to /login
- If logged in + not following: shows "Follow" (blue button)
- If logged in + following: shows "Following" (ghost button) with hover "Unfollow"
- On click: calls `POST /api/follow/:username` or `DELETE /api/follow/:username`

---

## Step 5 — Frontend: Leaderboard Page

**File to create:** `frontend/app/leaderboard/page.tsx`

```
┌─────────────────────────────────────┐
│         🏆 Leaderboard              │
├─────────────────────────────────────┤
│  #1  [Avatar] johndoe    142 solved │
│  #2  [Avatar] janedoe    118 solved │
│  #3  [Avatar] devguru    99 solved  │
│  ...                                │
└─────────────────────────────────────┘
```

Features:
- Top 50 users by problems solved
- Clickable username → navigates to their profile
- Your own rank highlighted (if logged in)
- Filter tabs: All Time | This Month | This Week

---

## Step 6 — Frontend: User Discovery

On the dashboard and home page, add a "People to Follow" section:
- Suggests 5 random top users the current user isn't following yet
- Shows avatar, name, solved count
- Quick "Follow" button on each card

---

## Step 7 — Profile Editing

**File to create:** `frontend/app/profile/edit/page.tsx` (protected)

Form fields:
- Display name
- Bio (max 200 chars)
- Avatar URL (or upload, optional)
- GitHub URL
- LinkedIn URL
- Toggle: Public / Private profile

Calls: `PUT /api/auth/me` with form data.

---

## Step 8 — Share Profile

On every public profile:
1. "Share Profile" button copies URL to clipboard
2. Show a modal with the shareable link
3. Optional: Generate a profile card image (use `html-to-image` npm package — free)

---

## Step 9 — Notifications (Basic)

When someone follows you:
- Store a notification in a `Notification` model
- Show notification count badge in navbar
- Notification feed at `/notifications`

```python
class Notification(db.Model):
    id          = db.Column(db.Integer, primary_key=True)
    user_id     = db.Column(db.Integer, db.ForeignKey('user.id'))  # recipient
    type        = db.Column(db.String(50))  # "new_follower", "problem_solved_by_following"
    message     = db.Column(db.String(300))
    is_read     = db.Column(db.Boolean, default=False)
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)
```

---

## Done When:
- [ ] Users can follow/unfollow each other
- [ ] Public profile pages load at `/profile/:username`
- [ ] Follow/follower counts visible on profile
- [ ] Activity feed shows on dashboard
- [ ] Leaderboard page at `/leaderboard`
- [ ] "Share Profile" copies link to clipboard
- [ ] Profile editing works
- [ ] Notifications for new followers
