"""Creates a demo account with sample activity, or puts it back to its starting state.

Usage (from backend/): python scripts/demo_account.py
For your own computer only: the password is public.
"""
import json
import os
import sys
from datetime import datetime, timedelta

from dotenv import load_dotenv

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
load_dotenv()

from app import bcrypt, create_app, db
from app.models.course import Bookmark, Course
from app.models.enrollment import Enrollment
from app.models.learner import LearnerPreference
from app.models.problem import Problem, SolvedProblem
from app.models.quiz_attempt import QuizAttempt
from app.models.user import Follow, User
from app.services.course_tests import QUIZZES
from app.services.recommendation import sync_db_with_csv
from app.services.skills import course_skills
from scripts.seed_problems import seed

USERNAME, EMAIL, PASSWORD = 'demo', 'demo@example.com', 'demo12345'
GOALS = ['python', 'data-science', 'machine-learning']

# (skill, progress, days since it was started, days since it was finished)
COURSES = [('python', 100, 40, 12), ('databases', 100, 30, 6), ('data-science', 45, 10, None), ('machine-learning', 15, 3, None)]
SAVED = ['machine-learning', 'git', 'web-development']
# (skill, correct answers, days ago)
QUIZ_RESULTS = [('databases', 5, 7), ('databases', 7, 6), ('git', 8, 2)]
# (challenge, days ago)
SOLVED = [('fizz-buzz', 38), ('reverse-string', 35), ('two-sum', 29), ('valid-parentheses', 21), ('palindrome-number', 15),
          ('word-count', 13), ('group-totals', 12), ('binary-search', 4), ('climbing-stairs', 3), ('slugify', 1), ('paginate', 0)]


def remove_user(user):
    """Delete an account with everything that belongs to it."""
    Follow.query.filter((Follow.follower_id == user.id) | (Follow.followed_id == user.id)).delete()
    Bookmark.query.filter_by(user_id=user.id).delete()
    db.session.delete(user)
    db.session.flush()


def create_demo():
    """Replaces only the account this script made. Returns the user."""
    old = User.query.filter((User.username == USERNAME) | (User.email == EMAIL)).all()
    if any(u.username != USERNAME or u.email != EMAIL for u in old):
        raise ValueError(f'Someone else already uses the name "{USERNAME}" or {EMAIL}. Nothing was changed.')
    for user in old:
        remove_user(user)

    now = datetime.utcnow()
    user = User(username=USERNAME, email=EMAIL, display_name='Demo Learner',
                bio='A sample account. Its courses and results are example data.',
                password_hash=bcrypt.generate_password_hash(PASSWORD).decode('utf-8'),
                created_at=now - timedelta(days=45))
    db.session.add(user)
    db.session.flush()
    db.session.add(LearnerPreference(user_id=user.id, goals=json.dumps(GOALS), level='beginner', budget=0))

    # The most viewed YouTube courses on each skill, because those play on the site
    videos = {}
    for course in Course.query.filter_by(platform='youtube').order_by(Course.reviews.desc(), Course.id):
        if skills := course_skills(course):
            videos.setdefault(skills[0], []).append(course.id)

    joined = {}
    for skill, progress, started, finished in COURSES:
        joined[skill] = videos[skill].pop(0)
        last = now - timedelta(days=finished if finished is not None else 1)
        db.session.add(Enrollment(user_id=user.id, course_id=joined[skill], progress=progress, updated_at=last,
                                  started_at=now - timedelta(days=started), finished_at=last if finished is not None else None))
    for skill in SAVED:
        db.session.add(Bookmark(user_id=user.id, course_id=videos[skill][0]))
    for skill, score, days in QUIZ_RESULTS:
        total = len(QUIZZES[skill])
        db.session.add(QuizAttempt(user_id=user.id, course_id=joined.get(skill) or videos[skill][0], skill=skill, score=score,
                                   total=total, passed=score >= 0.75 * total, created_at=now - timedelta(days=days)))
    ids = dict(db.session.query(Problem.slug, Problem.id))
    for slug, days in SOLVED:
        db.session.add(SolvedProblem(user_id=user.id, problem_id=ids[slug], language='python',
                                     code='# Sample entry for the demo account', solved_at=now - timedelta(days=days)))
    db.session.commit()
    return user


if __name__ == '__main__':
    app = create_app()
    with app.app_context():
        sync_db_with_csv(os.path.join(os.path.dirname(__file__), '..', 'ml', 'data', 'courses.csv'))
        seed(app)
        try:
            create_demo()
        except ValueError as error:
            db.session.rollback()
            sys.exit(str(error))
    print(f'The demo account is ready. Username: {USERNAME}  Password: {PASSWORD}')
