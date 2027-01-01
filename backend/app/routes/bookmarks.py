from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from .. import db
from ..models.course import Bookmark, Course

bookmarks_bp = Blueprint('bookmarks', __name__)


# ── GET /api/bookmarks ────────────────────────────────────────────────────────
@bookmarks_bp.route('', methods=['GET'])
@jwt_required()
def get_bookmarks():
    """List all bookmarked courses for the logged-in user."""
    user_id = int(get_jwt_identity())
    bmarks = Bookmark.query.filter_by(user_id=user_id)\
        .order_by(Bookmark.timestamp.desc()).all()

    results = []
    for b in bmarks:
        data = b.to_dict()
        if data:
            results.append(data)

    return jsonify({'bookmarks': results, 'count': len(results)}), 200


# ── POST /api/bookmarks ───────────────────────────────────────────────────────
@bookmarks_bp.route('', methods=['POST'])
@jwt_required()
def add_bookmark():
    """Add a course to the logged-in user's bookmarks."""
    user_id = int(get_jwt_identity())
    body = request.get_json(silent=True)
    if not isinstance(body, dict) or 'course_id' not in body:
        return jsonify({'error': 'course_id is required'}), 400

    course_id = body['course_id']
    # SQLite integer keys are signed 64-bit values. Exclude booleans too.
    if type(course_id) is not int or not 0 < course_id < 2**63:
        return jsonify({'error': 'course_id must be a positive integer'}), 400

    course = db.session.get(Course, course_id)
    if not course:
        return jsonify({'error': 'Course not found'}), 404

    existing = Bookmark.query.filter_by(user_id=user_id, course_id=course_id).first()
    if existing:
        return jsonify({'error': 'Already bookmarked', 'bookmark_id': existing.id}), 409

    bm = Bookmark(user_id=user_id, course_id=course_id)
    db.session.add(bm)
    db.session.commit()

    return jsonify({'message': 'Bookmarked!', 'bookmark_id': bm.id}), 201


# ── DELETE /api/bookmarks/<bookmark_id> ───────────────────────────────────────
@bookmarks_bp.route('/<int:bookmark_id>', methods=['DELETE'])
@jwt_required()
def remove_bookmark(bookmark_id):
    """Remove a bookmark by its ID (must belong to logged-in user)."""
    user_id = int(get_jwt_identity())
    bm = Bookmark.query.filter_by(id=bookmark_id, user_id=user_id).first()
    if not bm:
        return jsonify({'error': 'Bookmark not found'}), 404

    db.session.delete(bm)
    db.session.commit()
    return jsonify({'message': 'Bookmark removed'}), 200


# ── DELETE /api/bookmarks/course/<course_id> ──────────────────────────────────
@bookmarks_bp.route('/course/<int:course_id>', methods=['DELETE'])
@jwt_required()
def remove_bookmark_by_course(course_id):
    """Remove a bookmark by course_id (convenience endpoint)."""
    user_id = int(get_jwt_identity())
    bm = Bookmark.query.filter_by(course_id=course_id, user_id=user_id).first()
    if not bm:
        return jsonify({'error': 'Bookmark not found'}), 404

    db.session.delete(bm)
    db.session.commit()
    return jsonify({'message': 'Bookmark removed'}), 200


# ── GET /api/bookmarks/check/<course_id> ─────────────────────────────────────
@bookmarks_bp.route('/check/<int:course_id>', methods=['GET'])
@jwt_required()
def check_bookmark(course_id):
    """Check if a specific course is bookmarked by the logged-in user."""
    user_id = int(get_jwt_identity())
    bm = Bookmark.query.filter_by(user_id=user_id, course_id=course_id).first()
    return jsonify({'bookmarked': bm is not None, 'bookmark_id': bm.id if bm else None}), 200
