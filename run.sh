#!/usr/bin/env bash
# Runs CourseFusion on this computer. See "./run.sh help".
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
ROOT=$PWD
export PYTHONWARNINGS=ignore::DeprecationWarning
API_PORT=5002
MODEL_CACHE="${HF_HOME:-$HOME/.cache/huggingface}/hub/models--sentence-transformers--all-MiniLM-L6-v2"

say()  { printf '\n\033[1;36m%s\033[0m\n' "$*"; }
fail() { printf '\n\033[1;31m%s\033[0m\n' "$*" >&2; exit 1; }
in_use() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

setup_backend() {
  command -v python3 >/dev/null || fail "Python 3.12 is not installed."
  local stamp=backend/.venv/.requirements-installed
  [ -x backend/.venv/bin/python ] || { say "Creating the Python environment..."; python3 -m venv backend/.venv; }
  export PATH="$ROOT/backend/.venv/bin:$PATH"
  if [ ! -f "$stamp" ] || [ backend/requirements.txt -nt "$stamp" ]; then
    say "Installing backend packages. The first time takes a few minutes..."
    # On Linux the default PyTorch is the GPU build, which is several times larger and not needed
    if [ "$(uname)" = Linux ] && ! python -c 'import torch' 2>/dev/null; then
      pip install --disable-pip-version-check torch --index-url https://download.pytorch.org/whl/cpu
    fi
    pip install --disable-pip-version-check -r backend/requirements.txt | grep -v '^Requirement already satisfied' || true
    python -c 'import flask, flask_bcrypt, flask_cors, flask_jwt_extended, flask_sqlalchemy, sentence_transformers, spacy' \
      || fail "Some backend packages could not be installed. Check your internet connection and run this again."
    touch "$stamp"
  fi
  if [ ! -f backend/.env ]; then
    sed "s/^# JWT_SECRET_KEY=.*/JWT_SECRET_KEY=$(python -c 'import secrets; print(secrets.token_hex(32))')/" backend/.env.example > backend/.env
    say "Created backend/.env with a new secret key."
  fi
  if [ ! -d "$MODEL_CACHE" ] || ! python -c 'import en_core_web_sm' 2>/dev/null; then
    say "Downloading the search models..."
    (cd backend && python init_backend.py)
  fi
  # The model is on this computer now, so search also starts without internet
  export HF_HUB_OFFLINE=1
}

setup_frontend() {
  command -v npm >/dev/null || fail "Node.js 20.9 or newer is not installed."
  local installed=frontend/node_modules/.package-lock.json
  if [ ! -f "$installed" ] || [ frontend/package-lock.json -nt "$installed" ]; then
    say "Installing frontend packages..."
    (cd frontend && npm ci --no-fund --no-audit)
    touch "$installed"
  fi
  [ -f frontend/.env.local ] || cp frontend/.env.example frontend/.env.local
}

wait_for() { # name, url, process, log
  for _ in $(seq 120); do
    curl -sf -o /dev/null "$2" && return
    kill -0 "$3" 2>/dev/null || { tail -n 20 "$4" >&2; fail "The $1 stopped. Full log: $4"; }
    sleep 1
  done
  fail "The $1 did not start in time. Full log: $4"
}

start() {
  in_use $API_PORT && fail "Port $API_PORT is busy. CourseFusion may already be running in another terminal: stop it there with Ctrl+C."
  setup_backend
  setup_frontend
  command -v bwrap >/dev/null || say "Note: coding challenges cannot run until you install the sandbox: sudo apt install bubblewrap"
  local port=${PORT:-3000}
  while in_use "$port"; do port=$((port + 1)); done

  mkdir -p logs
  API_PID='' WEB_PID=''
  stop() {
    trap - EXIT INT TERM HUP
    for pid in $API_PID $WEB_PID; do kill -- "-$pid" 2>/dev/null || true; done
    wait 2>/dev/null || true
    echo; echo "CourseFusion stopped."
  }
  trap stop EXIT
  trap 'exit 0' INT TERM HUP
  set -m # each program gets its own group, so stopping it also stops its children

  say "Starting CourseFusion..."
  (cd backend && exec python run.py) > logs/backend.log 2>&1 &
  API_PID=$!
  (cd frontend && exec npm run dev -- -p "$port") > logs/frontend.log 2>&1 &
  WEB_PID=$!
  wait_for backend "http://localhost:$API_PORT/api/stats" "$API_PID" logs/backend.log
  wait_for frontend "http://localhost:$port/login" "$WEB_PID" logs/frontend.log

  say "CourseFusion is running: http://localhost:$port"
  echo "Logs are in the logs folder. Press Ctrl+C to stop."
  wait -n || true
  fail "One part of CourseFusion stopped. Check logs/backend.log and logs/frontend.log."
}

case "${1:-start}" in
  start)          start ;;
  reset-password) setup_backend; cd backend; python scripts/reset_password.py "${@:2}" ;;
  youtube-key)    setup_backend; cd backend; python scripts/youtube_key.py ;;
  youtube)        setup_backend; cd backend; python scripts/add_youtube.py "${@:2}" ;;
  demo)           setup_backend; cd backend; python scripts/demo_account.py ;;
  help|-h|--help) cat <<'HELP'
./run.sh                         Start CourseFusion (installs what is missing the first time)
./run.sh reset-password [name]   Set a new password for an account, by username or email
./run.sh youtube-key             Save your free YouTube API key, needed for new YouTube searches
./run.sh youtube [topic ...]      Save YouTube courses on popular topics, or on the topics you name
./run.sh demo                    Create the demo account, or put it back to its starting state
HELP
    ;;
  *) fail "Unknown command: $1. Try ./run.sh help" ;;
esac
