import json

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from .. import db
from ..models.course import Course
from ..models.learner import DismissedCourse, LearnerPreference
from ..models.user import User
from ..services.learner import load_learner
from ..services.ranking import LEVELS, Goal, rank, relevance
from ..services.skills import SKILLS, course_skills, skill_dicts, skill_name
from ..services.youtube_service import all_scores
from .main import engine, saved_videos

recommendations_bp = Blueprint('recommendations', __name__)
MAX_GOALS = 5


@recommendations_bp.before_request
@jwt_required()
def require_account():
    """Every route here belongs to a signed-in learner whose account still exists."""
    if request.method != 'OPTIONS' and not db.session.get(User, int(get_jwt_identity())):
        return jsonify({'error': 'Please sign in again'}), 401


# ── GET /api/preferences ─────────────────────────────────────────────────────
@recommendations_bp.route('/preferences', methods=['GET'])
def get_preferences():
    """The learner's goals, and every skill they can choose."""
    saved = db.session.get(LearnerPreference, int(get_jwt_identity()))
    return jsonify({
        'preferences': saved.to_dict() if saved else {'goals': [], 'level': None, 'budget': None},
        'skills': sorted(skill_dicts(SKILLS), key=lambda s: s['name'].lower()),
    }), 200


# ── PUT /api/preferences ─────────────────────────────────────────────────────
@recommendations_bp.route('/preferences', methods=['PUT'])
def save_preferences():
    data = request.get_json(silent=True) or {}
    goals, level, budget = data.get('goals'), data.get('level'), data.get('budget')
    if not isinstance(goals, list) or not all(isinstance(g, str) and g in SKILLS for g in goals):
        return jsonify({'error': 'Choose goals from the list'}), 400
    goals = list(dict.fromkeys(goals))
    if len(goals) > MAX_GOALS:
        return jsonify({'error': f'Choose up to {MAX_GOALS} goals'}), 400
    if level is not None and level not in LEVELS:
        return jsonify({'error': 'Choose a level from the list'}), 400
    if budget is not None and (isinstance(budget, bool) or not isinstance(budget, (int, float)) or not 0 <= budget <= 1000):
        return jsonify({'error': 'Budget must be between 0 and 1000'}), 400

    user_id = int(get_jwt_identity())
    saved = db.session.get(LearnerPreference, user_id)
    if not saved:
        saved = LearnerPreference(user_id=user_id)
        db.session.add(saved)
    saved.goals, saved.level, saved.budget = json.dumps(goals), level, budget
    db.session.commit()
    return jsonify({'preferences': saved.to_dict()}), 200


# ── GET /api/recommendations ─────────────────────────────────────────────────
@recommendations_bp.route('/recommendations', methods=['GET'])
def recommend():
    """Courses for the learner's goals, without a search. Goals take turns so one does not fill the list."""
    limit = min(max(request.args.get('limit', 6, type=int), 1), 24)
    learner = load_learner(int(get_jwt_identity()))
    has_goals = bool(learner.goals)
    # Without goals, go by the subjects of the courses they saved or joined
    skills = learner.goals or sorted(learner.liked)[:MAX_GOALS]
    if not skills:
        return jsonify({'recommendations': [], 'has_goals': False}), 200

    topics = [skill_name(s) for s in skills]
    ids, neural, tfidf = all_scores(engine, saved_videos, topics)
    courses = {c.id: c for c in Course.query.all() if c.id not in learner.enrolled}

    queues = []
    for n, skill in enumerate(skills):
        candidates = [(courses[i], relevance(a, b)) for i, a, b in zip(ids, neural[n], tfidf[n])
                      if i in courses and skill in course_skills(courses[i])[:2]]
        queues.append(rank(candidates, Goal(topics[n], max_price=learner.budget), learner, limit=limit * 2))

    chosen = {}
    for place in range(limit * 2):
        for queue in queues:
            if place < len(queue) and len(chosen) < limit:
                chosen.setdefault(queue[place]['id'], queue[place])
    for course in chosen.values():  # there was no search to match
        course['breakdown'] = [{**part, 'label': 'Matches the skill'} if part['label'] == 'Matches your search' else part
                               for part in course['breakdown']]
    return jsonify({'recommendations': list(chosen.values()), 'has_goals': has_goals}), 200


# ── POST, DELETE /api/dismissed/<course_id> ──────────────────────────────────
@recommendations_bp.route('/dismissed/<int:course_id>', methods=['POST', 'DELETE'])
def dismiss(course_id):
    """Mark a course "Not for me", or undo it."""
    key = (int(get_jwt_identity()), course_id)
    existing = db.session.get(DismissedCourse, key)
    if request.method == 'DELETE':
        if existing:
            db.session.delete(existing)
    elif not db.session.get(Course, course_id):
        return jsonify({'error': 'Course not found'}), 404
    elif not existing:
        db.session.add(DismissedCourse(user_id=key[0], course_id=course_id))
    db.session.commit()
    return jsonify({'dismissed': request.method == 'POST'}), 200
