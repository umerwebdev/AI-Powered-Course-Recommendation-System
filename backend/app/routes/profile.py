from flask import Blueprint, request, jsonify
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
from collections import Counter
from datetime import datetime, timedelta
from .. import db
from ..models.user import User, Follow
from ..models.enrollment import Enrollment
from ..models.problem import Problem, SolvedProblem
from ..models.quiz_attempt import QuizAttempt
from ..services.learner import skill_profile_list

profile_bp = Blueprint('profile', __name__)

def _get_current_user_id_optional():
    try:
        verify_jwt_in_request(optional=True)
        ident = get_jwt_identity()
        return int(ident) if ident else None
    except Exception:
        return None

def calculate_streaks(solved_dates_set):
    """
    Computes (current_streak, longest_streak) from a set of datetime.date objects.
    """
    if not solved_dates_set:
        return 0, 0

    today = datetime.utcnow().date()
    yesterday = today - timedelta(days=1)

    # Current streak calculation
    current_streak = 0
    if today in solved_dates_set:
        check_date = today
    elif yesterday in solved_dates_set:
        check_date = yesterday
    else:
        check_date = None

    if check_date:
        while check_date in solved_dates_set:
            current_streak += 1
            check_date -= timedelta(days=1)

    # Longest streak calculation
    sorted_dates = sorted(list(solved_dates_set))
    longest_streak = 1
    curr = 1
    for i in range(1, len(sorted_dates)):
        diff = (sorted_dates[i] - sorted_dates[i - 1]).days
        if diff == 1:
            curr += 1
            if curr > longest_streak:
                longest_streak = curr
        elif diff > 1:
            curr = 1

    return current_streak, longest_streak


def learning_days(user_id):
    """{date: number of challenges solved, quizzes passed and courses finished that day}."""
    times = [t for (t,) in db.session.query(SolvedProblem.solved_at).filter_by(user_id=user_id)]
    times += [t for (t,) in db.session.query(QuizAttempt.created_at).filter_by(user_id=user_id, passed=True)]
    times += [t for (t,) in db.session.query(Enrollment.finished_at).filter_by(user_id=user_id) if t]
    return Counter(t.date() for t in times)


# ── GET /api/profile/<username> ─────────────────────────────────────────────
@profile_bp.route('/<username>', methods=['GET'])
def get_user_profile(username):
    user = User.query.filter_by(username=username).first()
    if not user:
        return jsonify({'error': 'User not found'}), 404

    viewer_id = _get_current_user_id_optional()
    is_owner = viewer_id is not None and viewer_id == user.id

    if not user.is_public and not is_owner:
        return jsonify({'error': 'This profile is private'}), 403

    # Solved statistics & streaks
    solves = SolvedProblem.query.filter_by(user_id=user.id).all()
    current_streak, longest_streak = calculate_streaks(set(learning_days(user.id)))

    # Difficulty breakdown
    easy_count = 0
    medium_count = 0
    hard_count = 0
    for s in solves:
        if s.problem:
            diff = (s.problem.difficulty or '').lower()
            if diff == 'easy':
                easy_count += 1
            elif diff == 'medium':
                medium_count += 1
            elif diff == 'hard':
                hard_count += 1

    # Follow counts
    followers_count = Follow.query.filter_by(followed_id=user.id).count()
    following_count = Follow.query.filter_by(follower_id=user.id).count()
    is_following = False
    if viewer_id and viewer_id != user.id:
        is_following = Follow.query.filter_by(follower_id=viewer_id, followed_id=user.id).first() is not None

    # Calculate global rank: position based on solve count
    # Users with more solves rank higher
    better_users = db.session.query(SolvedProblem.user_id)\
        .group_by(SolvedProblem.user_id)\
        .having(db.func.count(SolvedProblem.id) > len(solves))\
        .count()
    rank = better_users + 1

    return jsonify({
        'user': {
            'id': user.id,
            'username': user.username,
            'display_name': user.display_name or user.username,
            'bio': user.bio,
            'avatar_url': user.avatar_url,
            'github_url': user.github_url,
            'linkedin_url': user.linkedin_url,
            'is_public': user.is_public,
            'created_at': user.created_at.isoformat(),
            'total_solved': len(solves),
            'easy_solved': easy_count,
            'medium_solved': medium_count,
            'hard_solved': hard_count,
            'current_streak': current_streak,
            'longest_streak': longest_streak,
            'rank': rank,
            'skills': skill_profile_list(user.id),
            'followers': followers_count,
            'following': following_count,
            'is_following': is_following,
            'is_owner': is_owner
        }
    }), 200


# ── GET /api/profile/<username>/activity ────────────────────────────────────
@profile_bp.route('/<username>/activity', methods=['GET'])
def get_user_activity(username):
    user = User.query.filter_by(username=username).first()
    if not user:
        return jsonify({'error': 'User not found'}), 404

    viewer_id = _get_current_user_id_optional()
    is_owner = viewer_id is not None and viewer_id == user.id

    if not user.is_public and not is_owner:
        return jsonify({'error': 'This profile is private'}), 403

    # All solved problems for this user
    all_solves = SolvedProblem.query.filter_by(user_id=user.id).all()
    day_counts = learning_days(user.id)
    current_streak, longest_streak = calculate_streaks(set(day_counts))

    # 52 weeks = 364 days ending today
    today = datetime.utcnow().date()
    activity_grid = []
    for i in range(363, -1, -1):
        d = today - timedelta(days=i)
        activity_grid.append({
            'date': d.strftime('%Y-%m-%d'),
            'count': day_counts.get(d, 0)
        })

    # Recent solves (latest 5)
    latest_solves = SolvedProblem.query.filter_by(user_id=user.id)\
        .order_by(SolvedProblem.solved_at.desc())\
        .limit(5)\
        .all()

    recent_solves_data = []
    for s in latest_solves:
        if s.problem:
            recent_solves_data.append({
                'slug': s.problem.slug,
                'title': s.problem.title,
                'difficulty': s.problem.difficulty,
                'language': s.language,
                'solved_at': s.solved_at.isoformat()
            })

    # Difficulty breakdown
    easy_count = sum(1 for s in all_solves if s.problem and s.problem.difficulty == 'easy')
    medium_count = sum(1 for s in all_solves if s.problem and s.problem.difficulty == 'medium')
    hard_count = sum(1 for s in all_solves if s.problem and s.problem.difficulty == 'hard')

    # Total problems in system for reference totals
    total_easy_problems = Problem.query.filter_by(difficulty='easy').count()
    total_med_problems = Problem.query.filter_by(difficulty='medium').count()
    total_hard_problems = Problem.query.filter_by(difficulty='hard').count()

    return jsonify({
        'username': user.username,
        'total_solved': len(all_solves),
        'total_activity_year': sum(day['count'] for day in activity_grid),
        'current_streak': current_streak,
        'longest_streak': longest_streak,
        'activity': activity_grid,
        'recent_solves': recent_solves_data,
        'difficulty': {
            'easy_solved': easy_count,
            'easy_total': total_easy_problems or 1,
            'medium_solved': medium_count,
            'medium_total': total_med_problems or 1,
            'hard_solved': hard_count,
            'hard_total': total_hard_problems or 1,
        }
    }), 200
