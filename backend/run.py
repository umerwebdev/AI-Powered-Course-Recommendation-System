from dotenv import load_dotenv

# Load backend/.env before the app reads its configuration
load_dotenv()

from app import create_app

app = create_app()

if __name__ == '__main__':
    from app.services.recommendation import sync_db_with_csv
    from scripts.seed_problems import seed

    # Load the courses into a new database, and add any new challenges
    with app.app_context():
        sync_db_with_csv()
    seed(app)

    print("--- CourseFusion Backend ---")
    print("API is starting on http://localhost:5002")
    print("Visit http://localhost:5002 to check status.")
    app.run(debug=True, port=5002, use_reloader=False) # Disabling reloader can help with the Thread Exception on some systems
