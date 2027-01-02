"""Adds MIT OpenCourseWare to the catalogue, from the data file the site publishes for each course.

Usage (from backend/): python scripts/fetch_ocw.py [folder for downloaded files]

The material is licensed CC BY-NC-SA 4.0 (https://ocw.mit.edu/pages/privacy-and-terms-of-use/)
and the site's robots.txt allows automated access. Downloads are kept in the folder, so an
interrupted run continues where it stopped.
"""
import csv
import html
import json
import os
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import joblib
import numpy as np
import pandas as pd
import requests

BACKEND = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
sys.path.insert(0, BACKEND)

SITE = 'https://ocw.mit.edu'
LICENCE = 'creativecommons.org/licenses/by-nc-sa/4.0'
CATALOGUE = os.path.join(BACKEND, 'ml/data/courses.csv')
EMBEDDINGS = os.path.join(BACKEND, 'ml/models/course_embeddings.joblib')
FIRST_ID = 10_001
WORKERS = 8  # with the pause below, at most a few requests a second


def get(url):
    for attempt in range(3):
        try:
            answer = requests.get(url, timeout=40, headers={'User-Agent': 'course-catalogue-student-project'})
            if answer.status_code == 404:
                return None
            answer.raise_for_status()
            return answer
        except requests.RequestException:
            time.sleep(3 * (attempt + 1))
    return None


def download(folder):
    os.makedirs(folder, exist_ok=True)
    slugs = sorted(set(re.findall(r'<loc>https://ocw\.mit\.edu/courses/([^/<]+)/sitemap\.xml', get(f'{SITE}/sitemap.xml').text)))

    def one(slug):
        path = os.path.join(folder, f'{slug}.json')
        if os.path.exists(path):
            return True
        answer = get(f'{SITE}/courses/{slug}/data.json')
        time.sleep(0.5)
        if not answer:
            return False
        with open(path, 'w', encoding='utf-8') as f:
            f.write(answer.text)
        return True

    with ThreadPoolExecutor(WORKERS) as pool:
        for n, _ in enumerate(pool.map(one, slugs), 1):
            if n % 200 == 0:
                print(f'{n} of {len(slugs)}', flush=True)
    return [s for s in slugs if os.path.exists(os.path.join(folder, f'{s}.json'))]


def plain(text):
    """Markdown and the site's own shortcodes as plain text."""
    text = re.sub(r'\{\{[<%]\s*su[bp]\s+"([^"]*)"\s*[%>]\}\}', r'\1', text or '')
    text = re.sub(r'\{\{%\s*resource_link\s+"[^"]*"\s+"([^"]*)".*?%\}\}', r'\1', text)
    text = re.sub(r'\{\{.*?\}\}|<[^>]+>', ' ', text, flags=re.S)
    text = re.sub(r'!\[[^\]]*\]\([^)]*\)', '', text.replace('\\', ''))
    text = re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', text)
    text = re.sub(r'[*_`]{1,3}(\S(?:.*?\S)?)[*_`]{1,3}', r'\1', text)
    text = re.sub(r'^#+\s*|^\s*[*-]\s+', '', html.unescape(text), flags=re.M)
    return re.sub(r'[ \t]+', ' ', re.sub(r'\s*\n\s*', '\n', text)).strip()


def read(slug, data):
    """One catalogue row, or None when the course is not under the open licence."""
    title = plain(data.get('course_title'))
    if not title or LICENCE not in str(data.get('license')):
        return None
    topics = list(dict.fromkeys(t for path in data.get('topics') or [] for t in path))
    resources = data.get('learning_resource_types') or []
    picture = data.get('course_image_metadata') or {}
    licensed = 'creativecommons.org/licenses/' in str(picture.get('license')) and data.get('image_src')
    level = data.get('level') or []
    return {
        'title': title[:200], 'platform': 'ocw', 'rating': 0.0, 'reviews': 0, 'price': 0.0, 'duration': 0.0,
        'instructor': ', '.join(i['title'] for i in data.get('instructors') or [] if i.get('title'))[:100] or 'MIT Instructor',
        'difficulty': ', '.join([level] if isinstance(level, str) else level) or 'All Levels',
        'tags': ', '.join(t.replace(',', '') for t in topics + (['Lecture Videos'] if 'Lecture Videos' in resources else []))[:500],
        'description': plain(data.get('course_description'))[:1500],
        'url': f'{SITE}/courses/{slug}/', 'subject': topics[0] if topics else '',
        'thumbnail': SITE + data['image_src'] if licensed else '',
        '_key': (data.get('primary_course_number'), title.lower()),
        '_best': ('Lecture Videos' in resources, int(data.get('year') or 0)),
    }


def main(folder):
    rows = {}
    for slug in download(folder):
        with open(os.path.join(folder, f'{slug}.json'), encoding='utf-8') as f:
            row = read(slug, json.load(f))
        # The same course from several years: keep the one with lecture videos, then the newest
        if row and (row['_key'] not in rows or row['_best'] > rows[row['_key']]['_best']):
            rows[row['_key']] = row

    old = pd.read_csv(CATALOGUE, keep_default_na=False)
    vectors = joblib.load(EMBEDDINGS)
    assert len(old) == len(vectors), 'The embeddings do not match the catalogue'
    ids = dict(zip(old['url'], old['id']))  # a course keeps its id when this is run again
    free = max([FIRST_ID - 1, *old.loc[old['platform'] == 'ocw', 'id']])
    new = sorted(rows.values(), key=lambda r: r['url'])
    for row in new:
        if row['url'] not in ids:
            free += 1
            ids[row['url']] = free
        row['id'] = ids[row['url']]

    from app.services.recommendation import RecommendationEngine, search_texts
    others = (old['platform'] != 'ocw').to_numpy()
    added = pd.DataFrame(new)[list(old.columns)]
    merged = pd.concat([old[others], added], ignore_index=True)
    merged.to_csv(CATALOGUE, index=False, encoding='utf-8', quoting=csv.QUOTE_MINIMAL)
    os.chdir(BACKEND)
    encoded = RecommendationEngine().encode(search_texts(added).tolist())
    joblib.dump(np.vstack([vectors[others], encoded]), EMBEDDINGS)
    print(f'{len(added)} MIT OpenCourseWare courses. The catalogue now has {len(merged)} courses.')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'ocw-downloads')
