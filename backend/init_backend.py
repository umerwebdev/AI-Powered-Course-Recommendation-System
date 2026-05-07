import spacy
import os
from sentence_transformers import SentenceTransformer
from app import create_app, db
from app.services.recommendation import sync_db_with_csv

print("Installing spacy model...")
os.system("python -m spacy download en_core_web_sm")

print("Downloading sentence-transformers model...")
SentenceTransformer('all-MiniLM-L6-v2')

print("Syncing database with CSV...")
app = create_app()
with app.app_context():
    db.create_all()
    sync_db_with_csv('ml/data/courses.csv')

print("Initialization complete.")
