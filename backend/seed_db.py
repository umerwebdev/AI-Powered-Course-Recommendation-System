import pandas as pd
import os
from app import create_app, db
from app.models.course import Course

def seed_database():
    csv_path = 'ml/data/courses.csv'
    if not os.path.exists(csv_path):
        print(f"CSV file not found at {csv_path}")
        return

    print("Loading courses from CSV...")
    df = pd.read_csv(csv_path)
    print(f"Loaded {df.shape[0]} rows from CSV.")

    # Drop any rows with NaN in the 'id' column
    df['id'] = pd.to_numeric(df['id'], errors='coerce')
    df = df.dropna(subset=['id'])
    df['id'] = df['id'].astype(int)
    print(f"Filtered to {df.shape[0]} courses with valid integer IDs.")

    app = create_app()
    with app.app_context():
        print("Clearing existing Course table...")
        # Clear existing courses
        num_deleted = db.session.query(Course).delete()
        db.session.commit()
        print(f"Deleted {num_deleted} existing courses from database.")

        print("Seeding new courses...")
        batch_size = 500
        
        for idx, row in df.reset_index(drop=True).iterrows():
            course_id = int(row['id'])
            title = str(row['title']) if not pd.isna(row['title']) else "Untitled Course"
            instructor = str(row['instructor']) if not pd.isna(row['instructor']) else "Udemy Instructor"
            platform = str(row['platform']) if not pd.isna(row['platform']) else "udemy"
            rating = float(row['rating']) if not pd.isna(row['rating']) else 0.0
            reviews = int(row['reviews']) if not pd.isna(row['reviews']) else 0
            price = float(row['price']) if not pd.isna(row['price']) else 0.0
            difficulty = str(row['difficulty']) if not pd.isna(row['difficulty']) else "All Levels"
            duration = float(row['duration']) if not pd.isna(row['duration']) else 0.0
            thumbnail = str(row['thumbnail']) if not pd.isna(row['thumbnail']) else ""
            tags = str(row['tags']) if not pd.isna(row['tags']) else ""
            description = str(row['description']) if not pd.isna(row['description']) else ""
            url = str(row['url']) if not pd.isna(row['url']) else ""
            subject = str(row['subject']) if not pd.isna(row['subject']) else ""

            course = Course(
                id=course_id,
                title=title,
                instructor=instructor,
                platform=platform,
                rating=rating,
                reviews=reviews,
                price=price,
                difficulty=difficulty,
                duration=duration,
                thumbnail=thumbnail,
                tags=tags,
                description=description,
                url=url,
                subject=subject
            )
            db.session.add(course)
            
            if (idx + 1) % batch_size == 0:
                db.session.commit()
                print(f"  Committed batch up to index {idx}...")

        db.session.commit()
        print("  Committed final batch.")

        final_count = db.session.query(Course).count()
        print(f"Successfully seeded database! Total courses in DB: {final_count}")

if __name__ == "__main__":
    seed_database()
