from .. import db
from datetime import datetime
import json

class Problem(db.Model):
    __tablename__ = 'problem'

    id                 = db.Column(db.Integer, primary_key=True)
    slug               = db.Column(db.String(100), unique=True, nullable=False)
    title              = db.Column(db.String(200), nullable=False)
    difficulty         = db.Column(db.String(20),  nullable=False, default='easy') # easy, medium, hard
    tags               = db.Column(db.String(300), default='')
    acceptance         = db.Column(db.String(20),  default='50.0%')
    description        = db.Column(db.Text, nullable=False)
    examples           = db.Column(db.Text, default='[]')
    constraints        = db.Column(db.Text, default='[]')
    starter_python     = db.Column(db.Text, default='')
    starter_javascript = db.Column(db.Text, default='')
    entry_point        = db.Column(db.String(100), default='') # e.g. 'twoSum'
    test_cases         = db.Column(db.Text, default='[]') # JSON array of test cases
    created_at         = db.Column(db.DateTime, default=datetime.utcnow)

    # Relationships
    submissions        = db.relationship('Submission', backref='problem', lazy=True, cascade='all, delete-orphan')
    solves             = db.relationship('SolvedProblem', backref='problem', lazy=True, cascade='all, delete-orphan')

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
            'slug':               self.slug,
            'title':              self.title,
            'difficulty':         self.difficulty,
            'tags':               [t.strip() for t in self.tags.split(',') if t.strip()] if self.tags else [],
            'acceptance':         self.acceptance,
            'description':        self.description,
            'examples':           ex,
            'constraints':        con,
            'starter_python':     self.starter_python,
            'starter_javascript': self.starter_javascript,
            'entry_point':        self.entry_point,
            'sample_test_cases':  visible_cases,
            'created_at':         self.created_at.isoformat()
        }

class SolvedProblem(db.Model):
    __tablename__ = 'solved_problem'

    id                  = db.Column(db.Integer, primary_key=True)
    user_id             = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    problem_id          = db.Column(db.Integer, db.ForeignKey('problem.id'), nullable=True)
    course_challenge_id = db.Column(db.Integer, db.ForeignKey('course_challenge.id'), nullable=True)
    language    = db.Column(db.String(30), default='python')
    code        = db.Column(db.Text, default='')
    solved_at   = db.Column(db.DateTime, default=datetime.utcnow)

    # We remove the unique constraint so users can solve multiple course challenges,
    # or we can keep it for normal problems. Let's just remove it and handle logic in routes.

    def to_dict(self):
        return {
            'id':                  self.id,
            'user_id':             self.user_id,
            'problem_id':          self.problem_id,
            'course_challenge_id': self.course_challenge_id,
            'language':   self.language,
            'solved_at':  self.solved_at.isoformat(),
        }

class Submission(db.Model):
    __tablename__ = 'submission'

    id           = db.Column(db.Integer, primary_key=True)
    user_id      = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    problem_id   = db.Column(db.Integer, db.ForeignKey('problem.id'), nullable=False)
    code         = db.Column(db.Text, nullable=False)
    language     = db.Column(db.String(30), default='python')
    status       = db.Column(db.String(30), default='Pending') # Accepted, Wrong Answer, Runtime Error, etc.
    runtime_ms   = db.Column(db.Integer, default=0)
    passed_cases = db.Column(db.Integer, default=0)
    total_cases  = db.Column(db.Integer, default=0)
    submitted_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id':           self.id,
            'problem_id':   self.problem_id,
            'language':     self.language,
            'status':       self.status,
            'runtime_ms':   self.runtime_ms,
            'passed_cases': self.passed_cases,
            'total_cases':  self.total_cases,
            'submitted_at': self.submitted_at.isoformat()
        }
