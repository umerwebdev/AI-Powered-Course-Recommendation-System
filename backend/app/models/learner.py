import json
from datetime import datetime

from .. import db


class LearnerPreference(db.Model):
    """What a learner wants from recommendations."""
    __tablename__ = 'learner_preference'

    user_id    = db.Column(db.Integer, db.ForeignKey('user.id'), primary_key=True)
    goals      = db.Column(db.Text, nullable=False, default='[]')  # JSON list of skill slugs
    level      = db.Column(db.String(20))
    budget     = db.Column(db.Float)  # most they will pay for a course; None means any price
    updated_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = db.relationship('User', backref=db.backref('preference', uselist=False, cascade='all, delete-orphan'))

    def to_dict(self):
        return {'goals': json.loads(self.goals), 'level': self.level, 'budget': self.budget}


class DismissedCourse(db.Model):
    """A course the learner marked "Not for me"."""
    __tablename__ = 'dismissed_course'

    user_id    = db.Column(db.Integer, db.ForeignKey('user.id'), primary_key=True)
    course_id  = db.Column(db.Integer, db.ForeignKey('course.id'), primary_key=True)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    user = db.relationship('User', backref=db.backref('dismissed_courses', cascade='all, delete-orphan'))
