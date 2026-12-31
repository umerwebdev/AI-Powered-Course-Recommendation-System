from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    create_access_token,
    jwt_required,
    get_jwt_identity,
)
from .. import db, bcrypt
from ..models.user import User
import re

auth_bp = Blueprint('auth', __name__)

# ── helpers ────────────────────────────────────────────────────────────────
USERNAME_RE = re.compile(r'^[a-zA-Z0-9_]{3,20}$')
EMAIL_RE    = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')

def _user_response(user: User) -> dict:
    """Build the JSON payload returned after login / register."""
    token = create_access_token(identity=str(user.id))
    return {
        'access_token': token,
        'user': user.to_public_dict(),
    }


# ── POST /api/auth/register ────────────────────────────────────────────────
@auth_bp.route('/register', methods=['POST'])
def register():
    data     = request.get_json(silent=True) or {}
    username = (data.get('username') or '').strip()
    email    = (data.get('email')    or '').strip().lower()
    password =  data.get('password') or ''

    # --- validation ---
    if not USERNAME_RE.match(username):
        return jsonify({'error': 'Username must be 3-20 characters (letters, numbers, underscores only)'}), 400
    if not EMAIL_RE.match(email):
        return jsonify({'error': 'Please enter a valid email address'}), 400
    if len(password) < 8:
        return jsonify({'error': 'Password must be at least 8 characters'}), 400
    if not re.search(r'[0-9]', password):
        return jsonify({'error': 'Password must contain at least one number'}), 400

    # --- uniqueness check ---
    if User.query.filter_by(username=username).first():
        return jsonify({'error': 'Username is already taken'}), 409
    if User.query.filter_by(email=email).first():
        return jsonify({'error': 'An account with this email already exists'}), 409

    # --- create user ---
    pw_hash = bcrypt.generate_password_hash(password).decode('utf-8')
    user    = User(username=username, email=email, password_hash=pw_hash)
    db.session.add(user)
    db.session.commit()

    return jsonify(_user_response(user)), 201


# ── POST /api/auth/login ───────────────────────────────────────────────────
@auth_bp.route('/login', methods=['POST'])
def login():
    data       = request.get_json(silent=True) or {}
    identifier = (data.get('identifier') or '').strip()   # email OR username
    password   =  data.get('password')   or ''

    if not identifier or not password:
        return jsonify({'error': 'Please provide your username/email and password'}), 400

    # Find by email or username
    if '@' in identifier:
        user = User.query.filter_by(email=identifier.lower()).first()
    else:
        user = User.query.filter_by(username=identifier).first()

    if not user or not bcrypt.check_password_hash(user.password_hash, password):
        return jsonify({'error': 'Incorrect username/email or password'}), 401

    return jsonify(_user_response(user)), 200


# ── GET /api/auth/me ───────────────────────────────────────────────────────
@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def get_me():
    user_id = int(get_jwt_identity())
    user    = User.query.get(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    return jsonify({'user': user.to_public_dict()}), 200


# ── PUT /api/auth/me ───────────────────────────────────────────────────────
@auth_bp.route('/me', methods=['PUT'])
@jwt_required()
def update_me():
    user_id = int(get_jwt_identity())
    user    = User.query.get(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404

    data = request.get_json(silent=True) or {}
    allowed = ['display_name', 'bio', 'avatar_url', 'github_url', 'linkedin_url', 'is_public']
    for field in allowed:
        if field in data:
            setattr(user, field, data[field])

    db.session.commit()
    return jsonify({'user': user.to_public_dict()}), 200


# ── GET /api/profile/<username> ────────────────────────────────────────────
@auth_bp.route('/profile/<username>', methods=['GET'])
def get_profile(username):
    user = User.query.filter_by(username=username).first()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    if not user.is_public:
        return jsonify({'error': 'This profile is private'}), 403
    return jsonify({'user': user.to_public_dict()}), 200
