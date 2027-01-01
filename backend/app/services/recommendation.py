import pandas as pd
import numpy as np
import spacy
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sentence_transformers import SentenceTransformer
import joblib
import os
from ..models.course import Course, db

# Load NLP model
try:
    nlp = spacy.load("en_core_web_sm")
except:
    nlp = None

class RecommendationEngine:
    def __init__(self, data_path='ml/data/courses.csv'):
        self.data_path = data_path
        self.df = None
        self.tfidf_vectorizer = TfidfVectorizer(stop_words='english')
        self.tfidf_matrix = None
        self.neural_model = None
        self.course_embeddings = None
        self._load_data()

    def _load_data(self):
        if os.path.exists(self.data_path):
            self.df = pd.read_csv(self.data_path)
            # Combine relevant fields for text search
            self.df['search_text'] = self.df['title'].fillna("") + " " + self.df.get('subject', pd.Series([""]*len(self.df))).fillna("") + " " + self.df['description'].fillna("") + " " + self.df['tags'].fillna("")
            self._fit_tfidf()
        else:
            print(f"Data file not found at {self.data_path}")

    def _fit_tfidf(self):
        if self.df is not None and not self.df.empty:
            self.tfidf_matrix = self.tfidf_vectorizer.fit_transform(self.df['search_text'])

    def _ensure_neural_model(self):
        if self.neural_model is None:
            self.neural_model = SentenceTransformer('all-MiniLM-L6-v2')
            emb_cache_path = 'ml/models/course_embeddings.joblib'
            if os.path.exists(emb_cache_path):
                try:
                    self.course_embeddings = joblib.load(emb_cache_path)
                    return
                except Exception:
                    pass

            if self.df is not None and not self.df.empty:
                self.course_embeddings = self.neural_model.encode(self.df['search_text'].tolist())
                try:
                    os.makedirs(os.path.dirname(emb_cache_path), exist_ok=True)
                    joblib.dump(self.course_embeddings, emb_cache_path)
                except Exception:
                    pass

    def tfidf_search(self, query, top_n=10):
        if self.df is None or self.df.empty or self.tfidf_matrix is None:
            return []
        
        query_vec = self.tfidf_vectorizer.transform([query])
        
        similarities = cosine_similarity(query_vec, self.tfidf_matrix).flatten()
        top_indices = similarities.argsort()[-top_n:][::-1]
        
        results = []
        for idx in top_indices:
            score = float(similarities[idx])
            if score > 0.02:  # Only genuine text matches (> 2%)
                item = self.df.iloc[idx].to_dict()
                item['match'] = round(score * 100, 1)
                results.append(item)
        
        return results

    def similar_course_ids(self, course, top_n=4):
        """Ids of the catalogue courses closest to this one by subject and wording."""
        if self.tfidf_matrix is None:
            return []
        text = ' '.join(filter(None, [course.title, course.subject, course.tags]))
        scores = cosine_similarity(self.tfidf_vectorizer.transform([text]), self.tfidf_matrix).flatten()

        ids = []
        for idx in scores.argsort()[::-1]:
            if scores[idx] <= 0.02 or len(ids) == top_n:
                break
            if int(self.df.iloc[idx]['id']) != course.id:
                ids.append(int(self.df.iloc[idx]['id']))
        return ids

    def neural_search(self, query, top_n=10, platform=None):
        """Closest courses by meaning. With a platform, only its courses are ranked."""
        if self.df is None or self.df.empty:
            return []
            
        self._ensure_neural_model()
        query_embedding = self.neural_model.encode([query])
        
        similarities = cosine_similarity(query_embedding, self.course_embeddings).flatten()
        ranked = similarities.argsort()[::-1]
        if platform:
            ranked = ranked[(self.df['platform'] == platform).to_numpy()[ranked]]
        top_indices = ranked[:top_n]
        
        results = []
        for idx in top_indices:
            score = float(similarities[idx])
            if score > 0.18:  # Filter out low-relevance semantic noise
                item = self.df.iloc[idx].to_dict()
                item['match'] = round(score * 100, 1)
                results.append(item)
        return results

def sync_db_with_csv(data_path='ml/data/courses.csv'):
    if not os.path.exists(data_path):
        return
        
    df = pd.read_csv(data_path)
    if db.session.query(Course).count() == 0:
        for idx, row in df.iterrows():
            course = Course(
                id=int(row['id']),
                title=row['title'],
                instructor=row['instructor'],
                platform=row['platform'],
                rating=float(row['rating']),
                reviews=int(row['reviews']),
                price=float(row['price']),
                difficulty=row['difficulty'],
                duration=float(row['duration']),
                thumbnail=row['thumbnail'],
                tags=row['tags'],
                description=row['description'],
                url=str(row['url']) if 'url' in row else "",
                subject=str(row['subject']) if 'subject' in row else ""
            )
            db.session.add(course)
        db.session.commit()
        print("Database synced with CSV.")
