from .. import db
from datetime import datetime

class Course(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    instructor = db.Column(db.String(100))
    platform = db.Column(db.String(50))
    rating = db.Column(db.Float)
    reviews = db.Column(db.Integer)
    price = db.Column(db.Float)
    difficulty = db.Column(db.String(50))
    duration = db.Column(db.Float) # Changed to Float since we parse it as hours
    thumbnail = db.Column(db.String(500))
    tags = db.Column(db.String(500))
    description = db.Column(db.Text)
    url = db.Column(db.String(500))
    subject = db.Column(db.String(200))

    # Some stored values were generated when the courses were collected, not taken from the
    # platform: every rating, and Coursera's price, length and review count. They are not used.
    @property
    def known_price(self):
        return None if self.platform == 'coursera' else self.price

    @property
    def known_duration(self):
        return None if self.platform == 'coursera' else (self.duration or None)

    def to_dict(self):
        generic = self.instructor in ('Udemy Instructor', 'Coursera Partner University', 'YouTube Instructor', 'MIT Instructor')
        return {
            'id': self.id,
            'title': self.title,
            'instructor': None if generic else self.instructor,
            'platform': self.platform,
            'reviews': self.reviews if self.platform == 'udemy' else None,
            'views': self.reviews if self.platform == 'youtube' else None,
            'price': self.known_price,
            'difficulty': self.difficulty,
            'duration': self.known_duration,
            'thumbnail': self.thumbnail or '/course-placeholder.svg',  # part of the frontend
            'tags': self.tags.split(', ') if self.tags else [],
            'description': self.description,
            'url': self.url,
            'subject': self.subject,
            'videos': self.youtube.videos if self.youtube else None
        }

class SearchHistory(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    query = db.Column(db.String(500), nullable=False)
    model_type = db.Column(db.String(50)) # tfidf, neural, both
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)

class Bookmark(db.Model):
    id        = db.Column(db.Integer, primary_key=True)
    user_id   = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    course_id = db.Column(db.Integer, db.ForeignKey('course.id'), nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)

    __table_args__ = (
        db.UniqueConstraint('user_id', 'course_id', name='uq_user_course_bookmark'),
    )

    def to_dict(self):
        course = Course.query.get(self.course_id)
        if not course:
            return None
        d = course.to_dict()
        d['bookmark_id'] = self.id
        d['bookmarked_at'] = self.timestamp.isoformat()
        return d
