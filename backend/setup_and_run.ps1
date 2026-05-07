# SmartCourse Backend Setup Script
$PYTHON_EXE = "python"

echo "--- ✦ SmartCourse Initialization ✦ ---"

echo "Checking Python installation..."
& $PYTHON_EXE --version
if ($LASTEXITCODE -ne 0) {
    echo "Python is not installed or not in PATH. Please install Python 3.8+."
    exit
}

echo "Step 1: Installing dependencies..."
& $PYTHON_EXE -m pip install -r requirements.txt

echo "Step 2: Initializing backend models and database..."
& $PYTHON_EXE init_backend.py

echo "Step 3: Starting Flask Server..."
echo "Backend will be live at http://localhost:5000"
echo "Open frontend/pages/index.html in your browser to view the application."
& $PYTHON_EXE run.py
