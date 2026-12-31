from dotenv import load_dotenv

# Load backend/.env before the app reads its configuration
load_dotenv()

from app import create_app

app = create_app()

if __name__ == '__main__':
    print("--- SmartCourse Backend ---")
    print("API is starting on http://localhost:5002")
    print("Visit http://localhost:5002 to check status.")
    app.run(debug=True, port=5002, use_reloader=False) # Disabling reloader can help with the Thread Exception on some systems
