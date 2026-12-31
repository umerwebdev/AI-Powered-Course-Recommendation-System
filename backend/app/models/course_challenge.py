from .. import db
from datetime import datetime
import json

class CourseChallenge(db.Model):
    __tablename__ = 'course_challenge'

    id                 = db.Column(db.Integer, primary_key=True)
    topic_key          = db.Column(db.String(100), index=True, nullable=False) # e.g. "data-science"
    course_title       = db.Column(db.String(300), nullable=False)
    title              = db.Column(db.String(200), nullable=False)
    slug               = db.Column(db.String(100), unique=True, nullable=False)
    difficulty         = db.Column(db.String(20),  nullable=False, default='medium')
    description        = db.Column(db.Text, nullable=False)
    examples           = db.Column(db.Text, default='[]')
    constraints        = db.Column(db.Text, default='[]')
    starter_python     = db.Column(db.Text, default='')
    starter_javascript = db.Column(db.Text, default='')
    starter_java       = db.Column(db.Text, default='')
    starter_cpp        = db.Column(db.Text, default='')
    entry_point        = db.Column(db.String(100), default='')
    test_cases         = db.Column(db.Text, default='[]')
    created_at         = db.Column(db.DateTime, default=datetime.utcnow)

    # Relationships
    solves = db.relationship('SolvedProblem', backref='course_challenge', lazy=True, cascade='all, delete-orphan')

    def to_dict(self, include_hidden=False):
        try:
            ex = json.loads(self.examples or '[]')
        except Exception:
            ex = []
        try:
            con = json.loads(self.constraints or '[]')
        except Exception:
            con = []
        try:
            tc = json.loads(self.test_cases or '[]')
        except Exception:
            tc = []

        visible_cases = tc if include_hidden else [c for c in tc if not c.get('hidden', False)]

        return {
            'id':                 self.id,
            'topic_key':          self.topic_key,
            'course_title':       self.course_title,
            'title':              self.title,
            'slug':               self.slug,
            'difficulty':         self.difficulty,
            'description':        self.description,
            'examples':           ex,
            'constraints':        con,
            'starter_python':     self.starter_python,
            'starter_javascript': self.starter_javascript,
            'starter_java':       self.starter_java,
            'starter_cpp':        self.starter_cpp,
            'entry_point':        self.entry_point,
            'sample_test_cases':  visible_cases,
            'created_at':         self.created_at.isoformat()
        }
