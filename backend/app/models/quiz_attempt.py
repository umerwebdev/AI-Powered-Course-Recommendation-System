from datetime import datetime

from .. import db


class QuizAttempt(db.Model):
    """One try at a skill quiz. A pass counts for every course on that skill."""
    __tablename__ = 'quiz_attempt'

    id         = db.Column(db.Integer, primary_key=True)
    user_id    = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False, index=True)
    course_id  = db.Column(db.Integer, db.ForeignKey('course.id'), nullable=False)
    skill      = db.Column(db.String(50), nullable=False)
    score      = db.Column(db.Integer, nullable=False)
    total      = db.Column(db.Integer, nullable=False)
    passed     = db.Column(db.Boolean, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    user = db.relationship('User', backref=db.backref('quiz_attempts', cascade='all, delete-orphan'))
