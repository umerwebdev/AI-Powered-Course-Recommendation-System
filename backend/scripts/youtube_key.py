"""Saves your YouTube API key in backend/.env after checking that it works.

Usage (from backend/): python scripts/youtube_key.py
"""
import os
import re
import sys
from getpass import getpass

BACKEND = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
sys.path.insert(0, BACKEND)
ENV = os.path.join(BACKEND, '.env')

from app.services.youtube_service import YouTubeProblem, ask

PROBLEMS = {
    'bad_key': 'YouTube refused this key. Check that you copied all of it and that "YouTube Data API v3" is enabled.',
    'failed': 'YouTube could not be reached. Check your internet connection and try again.',
}


def save(key, path=ENV):
    lines = open(path, encoding='utf-8').read().splitlines() if os.path.exists(path) else []
    lines = [line for line in lines if not re.match(r'\s*#?\s*YOUTUBE_API_KEY\s*=', line)]
    with open(path, 'w', encoding='utf-8') as f:
        f.write('\n'.join([*lines, f'YOUTUBE_API_KEY={key}', '']))
    os.chmod(path, 0o600)


if __name__ == '__main__':
    key = getpass('Paste your YouTube API key and press Enter (it stays hidden): ').strip()
    if not re.fullmatch(r'[\w-]{20,100}', key):
        sys.exit('That does not look like an API key. Nothing was changed.')
    os.environ['YOUTUBE_API_KEY'] = key
    try:
        ask('videos', part='id', id='jNQXAC9IVRw')  # does not use up a search
    except YouTubeProblem as problem:
        if problem.status != 'limit':
            sys.exit(f'{PROBLEMS[problem.status]} Nothing was changed.\n{problem}')
    save(key)
    print('The key works and is saved in backend/.env. Restart CourseFusion to use it.')
