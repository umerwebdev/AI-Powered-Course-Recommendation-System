"""Saves YouTube courses on many topics, so they appear instantly and without internet.

Usage (from backend/):
    python scripts/add_youtube.py                     popular topics
    python scripts/add_youtube.py "ielts" "autocad"   your own topics, searched as deep as possible

A topic uses 2 of the 100 free searches a day, or 6 when you name it yourself.
"""
import os
import sys

from dotenv import load_dotenv

BACKEND = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
sys.path.insert(0, BACKEND)
os.chdir(BACKEND)
load_dotenv()

from app import create_app, db
from app.models.course import Course
from app.services.skills import SKILLS, skill_name
from app.services.youtube_service import ROUNDS, YouTubeProblem, find_on_youtube, refresh_saved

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


PROBLEMS = {
    'no_key': 'There is no YouTube key yet. Run ./run.sh youtube-key first.',
    'bad_key': 'YouTube refused the key. Run ./run.sh youtube-key to enter it again.',
    'limit': 'Today\'s free YouTube searches are used up. Run this again tomorrow to continue where it stopped.',
    'failed': 'YouTube is not answering. Check your connection and run this again later.',
}


def main(topics, rounds):
    with create_app().app_context():
        from app.routes.main import engine
        total = 0
        try:
            print('Renewing saved courses...', flush=True)
            result = refresh_saved(engine, lambda done, count: print(f'  {done} of {count}', flush=True) if done // 1000 > (done - 50) // 1000 else None)
            print(f"Renewed {result['renewed']}, removed {result['removed']} that no longer exist.")
        except YouTubeProblem as problem:
            sys.exit(PROBLEMS[problem.status])
        for n, topic in enumerate(topics, 1):
            result = find_on_youtube(engine, topic, rounds, timeout=30)
            if result['status'] in PROBLEMS:
                print(PROBLEMS[result['status']])
                break
            total += result['added']
            print(f"[{n}/{len(topics)}] {topic}: " + ('already saved' if result['status'] == 'saved' else f"{result['added']} new"), flush=True)
        count = db.session.query(Course.id).filter_by(platform='youtube').count()
        print(f'Added {total} courses. You now have {count} from YouTube.')


if __name__ == '__main__':
    chosen = sys.argv[1:]
    main(chosen or TOPICS, len(ROUNDS) if chosen else 1)
