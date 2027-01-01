from flask import Flask, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_bcrypt import Bcrypt
from datetime import timedelta
from sqlalchemy import inspect, text
import os

db     = SQLAlchemy()
bcrypt = Bcrypt()
jwt    = JWTManager()

def _add_missing_columns():
    """create_all makes new tables but leaves existing ones as they are."""
    columns = {c['name'] for c in inspect(db.engine).get_columns('youtube_details')}
    if 'fetched_at' not in columns:
        kind = db.metadata.tables['youtube_details'].c.fetched_at.type.compile(db.engine.dialect)
        db.session.execute(text(f'ALTER TABLE youtube_details ADD COLUMN fetched_at {kind}'))
        db.session.commit()


def create_app():
    app = Flask(__name__)

    # ── CORS (allow frontend on any port in dev) ──────────────────────────
    allowed_origins = os.environ.get("CORS_ORIGINS", "*")
    CORS(app, origins=allowed_origins)

    # ── Database ──────────────────────────────────────────────────────────
    app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get(
        'DATABASE_URL', 'sqlite:///smartcourse.db'
    )
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

    # ── JWT ───────────────────────────────────────────────────────────────
    app.config['JWT_SECRET_KEY']          = os.environ.get('JWT_SECRET_KEY', 'cf-dev-secret-change-in-prod-2026')
    app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(days=7)

    # ── Init extensions ───────────────────────────────────────────────────
    db.init_app(app)
    bcrypt.init_app(app)
    jwt.init_app(app)

    # A malformed token means the same to the frontend as an expired one: sign in again
    @jwt.invalid_token_loader
    def invalid_token(_reason):
        return jsonify({'error': 'Please sign in again'}), 401

    # ── Import ALL models so SQLAlchemy creates the tables ────────────────
    with app.app_context():
        from .models.course  import Course, SearchHistory, Bookmark
        from .models.user    import User, Follow
        from .models.problem import Problem, SolvedProblem, Submission
        from .models.enrollment import Enrollment
        from .models.quiz_attempt import QuizAttempt
        from .models.learner import LearnerPreference, DismissedCourse
        from .models.youtube import YouTubeDetails, YouTubeSearch

    # ── Register blueprints ───────────────────────────────────────────────
    from .routes.main      import main_bp
    from .routes.auth      import auth_bp
    from .routes.challenges import challenges_bp
    from .routes.profile   import profile_bp
    from .routes.bookmarks import bookmarks_bp
    from .routes.social    import social_bp
    from .routes.courses import courses_bp
    from .routes.course_tests import course_tests_bp
    from .routes.recommendations import recommendations_bp
    from .routes.enrollments import enrollments_bp

    app.register_blueprint(main_bp)
    app.register_blueprint(courses_bp,           url_prefix='/api')
    app.register_blueprint(recommendations_bp,   url_prefix='/api')
    app.register_blueprint(course_tests_bp,      url_prefix='/api')
    app.register_blueprint(enrollments_bp,       url_prefix='/api/enrollments')
    app.register_blueprint(auth_bp,              url_prefix='/api/auth')
    app.register_blueprint(challenges_bp,        url_prefix='/api/problems')
    app.register_blueprint(profile_bp,           url_prefix='/api/profile')
    app.register_blueprint(bookmarks_bp,         url_prefix='/api/bookmarks')
    app.register_blueprint(social_bp,            url_prefix='/api')

    # ── Create tables ─────────────────────────────────────────────────────
    with app.app_context():
        db.create_all()
        _add_missing_columns()

    return app
