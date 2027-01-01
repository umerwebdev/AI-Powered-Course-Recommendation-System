"""Saves YouTube courses on many topics, so they appear instantly and without internet.

Usage (from backend/):
    python scripts/add_youtube.py                     popular topics
    python scripts/add_youtube.py "ielts" "autocad"   your own topics, searched as deep as possible
"""
import os
import sys
import time

from dotenv import load_dotenv

BACKEND = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
sys.path.insert(0, BACKEND)
os.chdir(BACKEND)
load_dotenv()

from app import create_app, db
from app.models.course import Course
from app.services.skills import SKILLS, skill_name
from app.services.youtube_service import ROUNDS, find_on_youtube

TOPICS = [skill_name(s) for s in SKILLS] + [
    # Technology
    'c#', 'rust', 'kotlin', 'swift', 'flutter', 'typescript', 'angular', 'vue', 'next.js', 'laravel', 'spring boot', 'mongodb',
    'docker', 'kubernetes', 'aws', 'azure', 'linux', 'networking', 'operating systems', 'ethical hacking', 'blockchain',
    'deep learning', 'generative ai', 'prompt engineering', 'computer vision', 'power bi', 'tableau', 'excel', 'statistics',
    'unity', 'unreal engine', 'game development', 'arduino', 'raspberry pi', 'robotics', 'software testing', 'system design',
    # Design, media and business
    'figma', 'canva', 'video editing', 'premiere pro', 'after effects', 'davinci resolve', 'photography', 'animation', 'autocad',
    'solidworks', 'digital marketing', 'seo', 'social media marketing', 'freelancing', 'copywriting', 'project management',
    'entrepreneurship', 'public speaking', 'communication skills', 'amazon fba',
    # School, languages and everyday skills
    'algebra', 'calculus', 'linear algebra', 'physics', 'chemistry', 'biology', 'economics', 'psychology', 'history', 'philosophy',
    'ielts', 'english speaking', 'english grammar', 'spanish', 'french', 'german', 'arabic', 'chinese', 'japanese',
    'cooking', 'baking', 'yoga', 'fitness', 'drawing', 'painting', 'singing', 'chess', 'sewing', 'gardening', 'first aid',
]


def main(topics, rounds):
    with create_app().app_context():
        from app.routes.main import engine
        failed, total = 0, 0
        for n, topic in enumerate(topics, 1):
            result = find_on_youtube(engine, topic, rounds, timeout=30)
            total += result['added']
            note = {'saved': 'already saved', 'failed': 'YouTube did not answer'}.get(result['status'], f"{result['added']} new")
            print(f'[{n}/{len(topics)}] {topic}: {note}', flush=True)
            failed = failed + 1 if result['status'] == 'failed' else 0
            if failed == 3:
                print('Stopped: YouTube is not answering. Check your connection and run this again later.')
                break
            if result['status'] == 'live':
                time.sleep(1)  # do not flood YouTube
        count = db.session.query(Course.id).filter_by(platform='youtube').count()
        print(f'Added {total} courses. You now have {count} from YouTube.')


if __name__ == '__main__':
    chosen = sys.argv[1:]
    main(chosen or TOPICS, len(ROUNDS) if chosen else 1)
