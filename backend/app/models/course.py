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

    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'instructor': self.instructor,
            'platform': self.platform,
            'rating': self.rating,
            'reviews': self.reviews,
            'price': self.price,
            'difficulty': self.difficulty,
            'duration': self.duration,
            'thumbnail': self.thumbnail,
            'tags': self.tags.split(', ') if self.tags else [],
            'description': self.description,
            'url': self.url,
            'subject': self.subject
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
