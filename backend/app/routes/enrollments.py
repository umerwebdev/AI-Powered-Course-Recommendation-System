from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from sqlalchemy.exc import IntegrityError

from .. import db
from ..models.course import Course
from ..models.enrollment import Enrollment
from ..models.user import User
from ..services.course_tests import LearnerResults, course_test

enrollments_bp = Blueprint('enrollments', __name__)


def _find(course_id):
    return Enrollment.query.filter_by(
        user_id=int(get_jwt_identity()), course_id=course_id).first()


# ── GET /api/enrollments ─────────────────────────────────────────────────────
@enrollments_bp.route('', methods=['GET'])
@jwt_required()
def list_enrollments():
    """The learner's courses, most recently studied first."""
    user_id = int(get_jwt_identity())
    rows = Enrollment.query.filter_by(user_id=user_id)\
        .order_by(Enrollment.updated_at.desc()).all()
    results = LearnerResults(user_id)
    items = [{**e.to_dict(include_course=True), 'test': course_test(e.course, results)} for e in rows if e.course]
    return jsonify({'enrollments': items, 'count': len(items)}), 200


# ── POST /api/enrollments ────────────────────────────────────────────────────
@enrollments_bp.route('', methods=['POST'])
@jwt_required()
def enroll():
    """Enroll in a course. Enrolling twice returns the existing record."""
    course_id = (request.get_json(silent=True) or {}).get('course_id')
    if type(course_id) is not int:
        return jsonify({'error': 'course_id is required'}), 400

    user_id = int(get_jwt_identity())
    if not db.session.get(User, user_id):
        return jsonify({'error': 'Please sign in again'}), 401
    if not db.session.get(Course, course_id):
        return jsonify({'error': 'Course not found'}), 404

    existing = _find(course_id)
    if existing:
        return jsonify({'enrollment': existing.to_dict()}), 200

    enrollment = Enrollment(user_id=user_id, course_id=course_id)
    db.session.add(enrollment)
    try:
        db.session.commit()
    except IntegrityError:  # a second click arrived at the same time
        db.session.rollback()
        return jsonify({'enrollment': _find(course_id).to_dict()}), 200
    return jsonify({'enrollment': enrollment.to_dict()}), 201


# ── PATCH /api/enrollments/<course_id> ───────────────────────────────────────
@enrollments_bp.route('/<int:course_id>', methods=['PATCH'])
@jwt_required()
def update_progress(course_id):
    """Update progress. A course is finished when it reaches 100."""
    progress = (request.get_json(silent=True) or {}).get('progress')
    if type(progress) is not int or not 0 <= progress <= 100:
        return jsonify({'error': 'progress must be a whole number from 0 to 100'}), 400

    enrollment = _find(course_id)
    if not enrollment:
        return jsonify({'error': 'You are not enrolled in this course'}), 404

    enrollment.set_progress(progress)
    db.session.commit()
    return jsonify({'enrollment': enrollment.to_dict()}), 200


# ── DELETE /api/enrollments/<course_id> ──────────────────────────────────────
@enrollments_bp.route('/<int:course_id>', methods=['DELETE'])
@jwt_required()
def leave_course(course_id):
    enrollment = _find(course_id)
    if not enrollment:
        return jsonify({'error': 'You are not enrolled in this course'}), 404

    db.session.delete(enrollment)
    db.session.commit()
    return jsonify({'message': 'Course removed'}), 200
