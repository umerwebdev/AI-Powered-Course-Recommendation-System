from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, verify_jwt_in_request
from sqlalchemy import func
from .. import db
from ..models.user import User, Follow
from ..models.problem import SolvedProblem, Problem

social_bp = Blueprint('social', __name__)


def _get_current_user_id_optional():
    try:
        verify_jwt_in_request(optional=True)
        ident = get_jwt_identity()
        return int(ident) if ident else None
    except Exception:
        return None


# ── POST /api/follow/<username> ───────────────────────────────────────────────
@social_bp.route('/follow/<username>', methods=['POST'])
@jwt_required()
def follow_user(username):
    """Follow a user."""
    current_user_id = int(get_jwt_identity())
    target = User.query.filter_by(username=username).first()
    if not target:
        return jsonify({'error': 'User not found'}), 404

    if target.id == current_user_id:
        return jsonify({'error': 'You cannot follow yourself'}), 400

    existing = Follow.query.filter_by(
        follower_id=current_user_id, followed_id=target.id
    ).first()
    if existing:
        return jsonify({'error': 'Already following', 'following': True}), 409

    follow = Follow(follower_id=current_user_id, followed_id=target.id)
    db.session.add(follow)
    db.session.commit()

    followers_count = Follow.query.filter_by(followed_id=target.id).count()
    return jsonify({
        'message': f'Now following {username}',
        'following': True,
        'followers_count': followers_count
    }), 201


# ── DELETE /api/follow/<username> ─────────────────────────────────────────────
@social_bp.route('/follow/<username>', methods=['DELETE'])
@jwt_required()
def unfollow_user(username):
    """Unfollow a user."""
    current_user_id = int(get_jwt_identity())
    target = User.query.filter_by(username=username).first()
    if not target:
        return jsonify({'error': 'User not found'}), 404

    follow = Follow.query.filter_by(
        follower_id=current_user_id, followed_id=target.id
    ).first()
    if not follow:
        return jsonify({'error': 'Not following this user'}), 404

    db.session.delete(follow)
    db.session.commit()

    followers_count = Follow.query.filter_by(followed_id=target.id).count()
    return jsonify({
        'message': f'Unfollowed {username}',
        'following': False,
        'followers_count': followers_count
    }), 200


# ── GET /api/profile/<username>/followers ─────────────────────────────────────
@social_bp.route('/profile/<username>/followers', methods=['GET'])
def get_followers(username):
    """Get the list of followers for a user."""
    user = User.query.filter_by(username=username).first()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    if not user.is_public and _get_current_user_id_optional() != user.id:
        return jsonify({'error': 'This profile is private'}), 403

    follows = Follow.query.filter_by(followed_id=user.id).all()
    followers = []
    for f in follows:
        follower = User.query.get(f.follower_id)
        if follower:
            followers.append({
                'username':     follower.username,
                'display_name': follower.display_name or follower.username,
                'avatar_url':   follower.avatar_url,
                'total_solved': len(follower.solved_problems),
            })

    return jsonify({'followers': followers, 'count': len(followers)}), 200


# ── GET /api/profile/<username>/following ─────────────────────────────────────
@social_bp.route('/profile/<username>/following', methods=['GET'])
def get_following(username):
    """Get the list of users this user follows."""
    user = User.query.filter_by(username=username).first()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    if not user.is_public and _get_current_user_id_optional() != user.id:
        return jsonify({'error': 'This profile is private'}), 403

    follows = Follow.query.filter_by(follower_id=user.id).all()
    following = []
    for f in follows:
        followed = User.query.get(f.followed_id)
        if followed:
            following.append({
                'username':     followed.username,
                'display_name': followed.display_name or followed.username,
                'avatar_url':   followed.avatar_url,
                'total_solved': len(followed.solved_problems),
            })

    return jsonify({'following': following, 'count': len(following)}), 200


# ── GET /api/feed ─────────────────────────────────────────────────────────────
@social_bp.route('/feed', methods=['GET'])
@jwt_required()
def get_feed():
    """Activity feed: recent problem solves from users the current user follows."""
    current_user_id = int(get_jwt_identity())

    following_ids = [
        f.followed_id
        for f in Follow.query.filter_by(follower_id=current_user_id).all()
    ]

    if not following_ids:
        return jsonify({'feed': [], 'message': 'Follow other users to see their activity'}), 200

    recent = SolvedProblem.query.filter(
        SolvedProblem.user_id.in_(following_ids)
    ).order_by(SolvedProblem.solved_at.desc()).limit(30).all()

    feed = []
    for s in recent:
        user    = User.query.get(s.user_id)
        problem = Problem.query.get(s.problem_id)
        if user and problem:
            feed.append({
                'type':      'solved_problem',
                'user': {
                    'username':     user.username,
                    'display_name': user.display_name or user.username,
                    'avatar_url':   user.avatar_url,
                },
                'problem': {
                    'title':      problem.title,
                    'slug':       problem.slug,
                    'difficulty': problem.difficulty,
                },
                'timestamp': s.solved_at.isoformat(),
            })

    return jsonify({'feed': feed, 'count': len(feed)}), 200


# ── GET /api/leaderboard ──────────────────────────────────────────────────────
@social_bp.route('/leaderboard', methods=['GET'])
def leaderboard():
    """Top 50 public users ranked by problems solved."""
    period = request.args.get('period', 'all')  # all | month | week

    query = db.session.query(
        User,
        func.count(SolvedProblem.id).label('solved_count')
    ).join(SolvedProblem, User.id == SolvedProblem.user_id)\
     .filter(User.is_public == True)

    if period == 'month':
        from datetime import datetime, timedelta
        cutoff = datetime.utcnow() - timedelta(days=30)
        query = query.filter(SolvedProblem.solved_at >= cutoff)
    elif period == 'week':
        from datetime import datetime, timedelta
        cutoff = datetime.utcnow() - timedelta(days=7)
        query = query.filter(SolvedProblem.solved_at >= cutoff)

    results = query.group_by(User.id)\
                   .order_by(func.count(SolvedProblem.id).desc())\
                   .limit(50)\
                   .all()

    # Also get current user id if logged in (to highlight their row)
    viewer_id = _get_current_user_id_optional()

    board = []
    for i, (user, count) in enumerate(results):
        board.append({
            'rank':         i + 1,
            'username':     user.username,
            'display_name': user.display_name or user.username,
            'avatar_url':   user.avatar_url,
            'solved_count': count,
            'is_me':        viewer_id == user.id,
        })

    return jsonify({'leaderboard': board, 'count': len(board)}), 200
