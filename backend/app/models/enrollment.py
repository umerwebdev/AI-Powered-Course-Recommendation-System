from datetime import datetime

from .. import db


class Enrollment(db.Model):
    """A learner's progress through one course."""
    __tablename__ = 'enrollment'

    id          = db.Column(db.Integer, primary_key=True)
    user_id     = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False, index=True)
    course_id   = db.Column(db.Integer, db.ForeignKey('course.id'), nullable=False)
    progress    = db.Column(db.Integer, nullable=False, default=0)  # 0-100
    started_at  = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    updated_at  = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    finished_at = db.Column(db.DateTime)

    course = db.relationship('Course')
    user   = db.relationship('User', backref=db.backref('enrollments', cascade='all, delete-orphan'))

    __table_args__ = (
        db.UniqueConstraint('user_id', 'course_id', name='uq_user_course_enrollment'),
    )

    def set_progress(self, progress):
        self.progress = progress
        self.updated_at = datetime.utcnow()
        if progress >= 100:
            self.finished_at = self.finished_at or self.updated_at
        else:
            self.finished_at = None

    def to_dict(self, include_course=False):
        data = {
            'course_id':   self.course_id,
            'progress':    self.progress,
            'status':      'finished' if self.finished_at else 'learning',
            'started_at':  self.started_at.isoformat(),
            'updated_at':  self.updated_at.isoformat(),
            'finished_at': self.finished_at.isoformat() if self.finished_at else None,
        }
        if include_course:
            data['course'] = self.course.to_dict()
        return data
