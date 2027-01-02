from datetime import datetime

from .. import db


class YouTubeDetails(db.Model):
    """What search needs to know about a video or playlist found on YouTube."""
    __tablename__ = 'youtube_details'

    course_id = db.Column(db.Integer, db.ForeignKey('course.id'), primary_key=True)
    videos    = db.Column(db.Integer)  # number of videos, for playlists only
    vector    = db.deferred(db.Column(db.LargeBinary, nullable=False))  # meaning of the title

    fetched_at = db.Column(db.DateTime)  # when YouTube's API last gave these details

    # Loaded with the course, because every course list shows the number of videos
    course = db.relationship('Course', backref=db.backref('youtube', uselist=False, lazy='joined',
                                                          cascade='all, delete-orphan'))


class YouTubeSearch(db.Model):
    """Topics already looked up on YouTube, so repeated searches are instant."""
    __tablename__ = 'youtube_search'

    topic       = db.Column(db.String(200), primary_key=True)
    rounds      = db.Column(db.Integer, nullable=False)  # how deep the topic has been searched
    searched_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
