from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
import os

db = SQLAlchemy()

def create_app():
    app = Flask(__name__)
    
    # Allow requests from any origin (Next.js frontend on Vercel or localhost)
    # Restrict this in production by setting CORS_ORIGINS env var
    allowed_origins = os.environ.get("CORS_ORIGINS", "*")
    CORS(app, origins=allowed_origins)
    
    # Configuration
    app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get(
        'DATABASE_URL', 'sqlite:///smartcourse.db'
    )
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    
    # Initialize DB
    db.init_app(app)
    
    # Register blueprints
    from .routes.main import main_bp
    app.register_blueprint(main_bp)
    
    with app.app_context():
        db.create_all()
        
    return app
