from .. import db
from datetime import datetime

class User(db.Model):
    __tablename__ = 'user'

    id            = db.Column(db.Integer, primary_key=True)
    username      = db.Column(db.String(50),  unique=True, nullable=False)
    email         = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    display_name  = db.Column(db.String(100))
    bio           = db.Column(db.Text)
    avatar_url    = db.Column(db.String(500))
    github_url    = db.Column(db.String(200))
    linkedin_url  = db.Column(db.String(200))
    is_public     = db.Column(db.Boolean, default=True)
    created_at    = db.Column(db.DateTime, default=datetime.utcnow)

    # Relationships
    solved_problems = db.relationship('SolvedProblem', backref='user', lazy=True, cascade='all, delete-orphan')
    submissions     = db.relationship('Submission', backref='user', lazy=True, cascade='all, delete-orphan')

    def to_public_dict(self):
        return {
            'id':           self.id,
            'username':     self.username,
            'display_name': self.display_name or self.username,
            'bio':          self.bio,
            'avatar_url':   self.avatar_url,
            'github_url':   self.github_url,
            'linkedin_url': self.linkedin_url,
            'is_public':    self.is_public,
            'created_at':   self.created_at.isoformat(),
            'total_solved': len(self.solved_problems) if self.solved_problems else 0,
            'followers':    0,
            'following':    0,
        }

class Follow(db.Model):
    __tablename__ = 'follow'

    id          = db.Column(db.Integer, primary_key=True)
    follower_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    followed_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)

    __table_args__ = (
        db.UniqueConstraint('follower_id', 'followed_id', name='uq_follow'),
    )
