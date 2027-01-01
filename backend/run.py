from dotenv import load_dotenv

# Load backend/.env before the app reads its configuration
load_dotenv()

from threading import Thread

from app import create_app

app = create_app()


def renew_youtube():
    """Keep saved YouTube details up to date, as YouTube's terms ask."""
    from app.routes.main import engine
    from app.services.youtube_service import YouTubeProblem, refresh_saved
    with app.app_context():
        try:
            result = refresh_saved(engine)
            if result['renewed'] or result['removed']:
                print(f"YouTube: renewed {result['renewed']} courses, removed {result['removed']} that no longer exist.")
        except YouTubeProblem as problem:
            if problem.status != 'no_key':
                print(f'YouTube: saved courses could not be renewed ({problem.status} {problem}).')


if __name__ == '__main__':
    from app.services.recommendation import sync_db_with_csv
    from scripts.seed_problems import seed

    # Load the courses into a new database, and add any new challenges
    with app.app_context():
        sync_db_with_csv()
    seed(app)

    Thread(target=renew_youtube, daemon=True).start()

    print("--- CourseFusion Backend ---")
    print("API is starting on http://localhost:5002")
    print("Visit http://localhost:5002 to check status.")
    app.run(debug=True, port=5002, use_reloader=False) # Disabling reloader can help with the Thread Exception on some systems
