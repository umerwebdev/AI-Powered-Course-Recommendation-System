from flask import Blueprint, jsonify
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request

from .. import db
from ..models.course import Bookmark, Course
from ..models.enrollment import Enrollment
from ..models.problem import Problem
from .main import engine

courses_bp = Blueprint('courses', __name__)


def _optional_user_id():
    try:
        verify_jwt_in_request(optional=True)
        identity = get_jwt_identity()
        return int(identity) if identity else None
    except Exception:
        return None


# ── GET /api/courses/<course_id> ─────────────────────────────────────────────
@courses_bp.route('/courses/<int:course_id>', methods=['GET'])
def get_course(course_id):
    """Course details, similar courses, and the learner's own state if signed in."""
    course = db.session.get(Course, course_id)
    if not course:
        return jsonify({'error': 'Course not found'}), 404

    similar_ids = engine.similar_course_ids(course)
    found = {c.id: c for c in Course.query.filter(Course.id.in_(similar_ids)).all()}

    enrollment, bookmarked = None, False
    user_id = _optional_user_id()
    if user_id:
        enrollment = Enrollment.query.filter_by(user_id=user_id, course_id=course_id).first()
        bookmarked = Bookmark.query.filter_by(user_id=user_id, course_id=course_id).first() is not None

    return jsonify({
        'course':     course.to_dict(),
        'similar':    [found[i].to_dict() for i in similar_ids if i in found],
        'enrollment': enrollment.to_dict() if enrollment else None,
        'bookmarked': bookmarked,
    }), 200


# ── GET /api/stats ───────────────────────────────────────────────────────────
@courses_bp.route('/stats', methods=['GET'])
def get_stats():
    """Real totals for the home page."""
    platforms = dict(
        db.session.query(Course.platform, db.func.count(Course.id)).group_by(Course.platform).all())
    return jsonify({
        'courses':    sum(platforms.values()),
        'platforms':  platforms,
        'challenges': Problem.query.count(),
    }), 200
