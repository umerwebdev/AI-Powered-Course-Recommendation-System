from app import create_app, db
from app.models.course import Course, SearchHistory, Bookmark

app = create_app()
with app.app_context():
    course_count = db.session.query(Course).count()
    history_count = db.session.query(SearchHistory).count()
    bookmark_count = db.session.query(Bookmark).count()
    print("Database status:")
    print(f"  Courses in database: {course_count}")
    print(f"  Search History count: {history_count}")
    print(f"  Bookmark count: {bookmark_count}")
    
    if course_count > 0:
        print("\nSample courses in database:")
        samples = db.session.query(Course).limit(3).all()
        for s in samples:
            print(f"  - [{s.id}] {s.title} ({s.platform}, Rating: {s.rating}, Price: {s.price})")