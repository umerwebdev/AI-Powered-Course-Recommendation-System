"""Finds courses on YouTube for any topic, and keeps them searchable afterwards.

Uses the official YouTube Data API with the key in YOUTUBE_API_KEY. A free key allows 100
searches a day, and each round uses two: one for videos and one for playlists. What they find
is saved, so the next search for the topic costs nothing and also works without internet.
YouTube asks for saved details to be renewed at least every 30 days: see refresh_saved.
"""
import hashlib
import os
import re
from concurrent.futures import ThreadPoolExecutor, wait
from datetime import datetime, timedelta

import numpy as np
import requests
from scipy.sparse import vstack
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.exc import IntegrityError

from ..models.course import Course, db
from ..models.youtube import YouTubeDetails, YouTubeSearch

API = 'https://www.googleapis.com/youtube/v3/'
# Every round looks deeper into the topic
ROUNDS = [
    [('{} full course', 'video'), ('{} course', 'playlist')],
    [('{} tutorial', 'video'), ('{} lectures', 'playlist')],
    [('{} for beginners', 'video'), ('{} tutorial', 'playlist')],
]
PER_SEARCH = 50  # the most the API gives for one search
FRESH_FOR = timedelta(days=25)
TIMEOUT = 8  # seconds
MIN_HOURS = 0.2  # shorter videos are clips, not lessons
MIN_VIDEOS = 3


class YouTubeProblem(Exception):
    """Why YouTube could not be asked: no_key, bad_key, limit (used up for today) or failed."""

    def __init__(self, status, detail=''):
        super().__init__(detail or status)
        self.status = status


# ── Asking YouTube ───────────────────────────────────────────────────────────
def ask(resource, **params):
    """One API request. The key goes in a header, so it never ends up in logs."""
    key = os.environ.get('YOUTUBE_API_KEY', '').strip()
    if not key:
        raise YouTubeProblem('no_key')
    try:
        answer = requests.get(API + resource, params=params, headers={'X-goog-api-key': key}, timeout=TIMEOUT)
        data = answer.json()
    except (requests.RequestException, ValueError) as problem:
        raise YouTubeProblem('failed', type(problem).__name__) from None
    if answer.ok:
        return data
    error = data.get('error', {})
    reasons = {e.get('reason') for e in error.get('errors', [])} | {d.get('reason') for d in error.get('details', [])}
    if answer.status_code == 429 or reasons & {'quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded'}:
        raise YouTubeProblem('limit', error.get('message', ''))
    if answer.status_code in (400, 401, 403) and (
            reasons & {'keyInvalid', 'API_KEY_INVALID', 'accessNotConfigured', 'SERVICE_DISABLED', 'forbidden',
                       'API_KEY_SERVICE_BLOCKED', 'ipRefererBlocked', 'keyExpired'} or 'API key' in error.get('message', '')):
        raise YouTubeProblem('bad_key', error.get('message', ''))
    raise YouTubeProblem('failed', f"{answer.status_code} {error.get('message', '')}")


def parse_hours(text):
    """"PT3H14M29S" as hours, or None for live streams and anything unclear."""
    m = re.fullmatch(r'P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?', text or '')
    days, hours, minutes, seconds = (int(g or 0) for g in m.groups()) if m else (0, 0, 0, 0)
    return round(days * 24 + hours + minutes / 60 + seconds / 3600, 2) or None


def level_from_title(title):
    """The level a title claims. "Beginner to advanced" suits everyone."""
    beginner = re.search(r'\bbeginners?\b|\bbasics?\b|\bfrom scratch\b|\bfrom zero\b|\bzero to\b', title, re.I)
    advanced = re.search(r'\badvanced?\b|\bexperts?\b|\bzero to hero\b|\bpro\b', title, re.I)
    if beginner and not advanced:
        return 'Beginner'
    if advanced and not beginner and re.search(r'\badvanced\b', title, re.I):
        return 'Advanced'
    return 'All Levels'


_COURSE_WORDS = re.compile(r'\b(?:courses?|beginners?|basics?|full (?:tutorial|series|playlist)|complete|lessons?|learn|class(?:es)?|lectures?|roadmap|guide|'
                           r'intro(?:duction)?|fundamentals|crash|boot ?camp|master ?class|chapter|part|how to|explained)\b', re.I)


def course_likeness(course):
    """1 when a title promises to teach a subject, lower for the rest, such as songs and compilations.

    A short "tutorial" often covers a single song or trick, so the word only counts for longer ones.
    """
    long = bool(course.youtube and course.youtube.videos) or (course.duration or 0) >= 1
    if _COURSE_WORDS.search(course.title) or long and re.search(r'\b(?:tutorials?|training)\b', course.title, re.I):
        return 1
    return 0.9 if long else 0.8


def _common(item):
    about = item['snippet']
    pictures = about.get('thumbnails') or {}
    picture = next((pictures[size]['url'] for size in ('high', 'medium', 'default') if size in pictures), '')
    return {'title': about['title'].strip(), 'channel': about.get('channelTitle', ''), 'image': picture,
            'about': (about.get('description') or '').strip()[:1500]}


def read_video(item):
    views = item.get('statistics', {}).get('viewCount')
    return {**_common(item), 'url': f"https://www.youtube.com/watch?v={item['id']}", 'videos': None,
            'hours': parse_hours(item.get('contentDetails', {}).get('duration')),
            'views': None if views is None else int(views)}


def read_playlist(item):
    return {**_common(item), 'url': f"https://www.youtube.com/playlist?list={item['id']}", 'hours': None,
            'videos': item.get('contentDetails', {}).get('itemCount'), 'views': None}


def details(ids, kind):
    """Up to 50 videos or playlists by id. Private and deleted ones are missing from the answer."""
    if kind == 'video':
        data = ask('videos', part='snippet,contentDetails,statistics', id=','.join(ids), maxResults=50)
        return [read_video(item) for item in data.get('items', [])]
    data = ask('playlists', part='snippet,contentDetails', id=','.join(ids), maxResults=50)
    return [read_playlist(item) for item in data.get('items', [])]


def fetch(search, kind):
    """One YouTube search. Returns plain dictionaries and never touches the database."""
    only = {'videoDuration': 'long', 'videoEmbeddable': 'true'} if kind == 'video' else {}  # long: over 20 minutes
    data = ask('search', part='id', q=search, type=kind, maxResults=PER_SEARCH, safeSearch='strict', **only)
    ids = [item['id'][f'{kind}Id'] for item in data.get('items', []) if item.get('id', {}).get(f'{kind}Id')]
    found = details(ids, kind) if ids else []
    if kind == 'video':
        return [c for c in found if (c['hours'] or 0) >= MIN_HOURS]
    return [c for c in found if (c['videos'] or 0) >= MIN_VIDEOS]


# ── Finding and saving ───────────────────────────────────────────────────────
def _key(url):
    """(id, kind) of a YouTube address."""
    m = re.search(r'[?&](v|list)=([\w-]+)', url or '')
    return (m[2], 'video' if m[1] == 'v' else 'playlist') if m else (None, None)


def _course_id(url):
    """The same id every time for the same video or playlist."""
    return 2_000_000 + int(hashlib.sha256(_key(url)[0].encode()).hexdigest(), 16) % 1_000_000_000


def _fill(course, c):
    """Copy YouTube's details onto a course."""
    what = f"playlist of {c['videos']} videos" if c['videos'] else 'video'
    course.title, course.instructor = c['title'][:200], (c['channel'] or 'YouTube Instructor')[:100]
    course.reviews, course.duration, course.thumbnail = c['views'], c['hours'], c['image']
    course.difficulty = level_from_title(c['title'])
    course.description = c['about'] or f'A free YouTube {what}' + (f" by {c['channel']}." if c['channel'] else '.')


def _save(engine, found):
    """Store new videos and playlists. Returns how many were new."""
    found = {c['url']: c for c in found}
    known = {url for (url,) in db.session.query(Course.url).filter(Course.url.in_(found))}
    new = {_course_id(url): c for url, c in found.items() if url not in known}
    taken = {i for (i,) in db.session.query(Course.id).filter(Course.id.in_(new))}
    new = {i: c for i, c in new.items() if i not in taken}
    if not new:
        return 0
    vectors = engine.encode([c['title'] for c in new.values()])
    for (course_id, c), vector in zip(new.items(), vectors):
        course = Course(id=course_id, platform='youtube', price=0.0, tags='YouTube, Free Course', url=c['url'], subject='')
        _fill(course, c)
        db.session.add(course)
        db.session.add(YouTubeDetails(course_id=course_id, videos=c['videos'], fetched_at=datetime.utcnow(),
                                      vector=vector.astype('float32').tobytes()))
    return len(new)


def find_on_youtube(engine, topic, rounds=1, timeout=2 * TIMEOUT):
    """Look a topic up on YouTube unless that was done recently.

    Returns {'status': 'live' | 'saved' | 'no_key' | 'bad_key' | 'limit' | 'failed', 'added': n, 'rounds': n}.
    """
    topic = ' '.join(topic.lower().split())[:200]
    rounds = min(max(rounds, 1), len(ROUNDS))
    past = db.session.get(YouTubeSearch, topic)
    done = past.rounds if past and datetime.utcnow() - past.searched_at < FRESH_FOR else 0
    if done >= rounds:
        return {'status': 'saved', 'added': 0, 'rounds': done}

    searches = [s for r in ROUNDS[done:rounds] for s in r]
    pool = ThreadPoolExecutor(len(searches))
    jobs = [pool.submit(fetch, words.format(topic), kind) for words, kind in searches]
    finished, _ = wait(jobs, timeout=timeout)
    pool.shutdown(wait=False, cancel_futures=True)
    worked = [job for job in finished if not job.exception()]
    if not worked:
        problem = next((job.exception() for job in finished), YouTubeProblem('failed', 'no answer in time'))
        status = problem.status if isinstance(problem, YouTubeProblem) else 'failed'
        if status != 'no_key':
            print(f'YouTube search failed for "{topic}": {status} {problem}')
        return {'status': status, 'added': 0, 'rounds': done}

    try:
        added = _save(engine, [c for job in worked for c in job.result()])
        if len(worked) == len(jobs):  # otherwise try again next time
            db.session.merge(YouTubeSearch(topic=topic, rounds=rounds, searched_at=datetime.utcnow()))
        db.session.commit()
    except IntegrityError:  # someone searched for the same thing at the same moment
        db.session.rollback()
        added = 0
    return {'status': 'live', 'added': added, 'rounds': rounds}


# ── Renewing what was saved ──────────────────────────────────────────────────
def _in_use(ids):
    """Courses that a learner has joined, saved, tested or hidden."""
    used = set()
    for table in db.metadata.sorted_tables:
        for column in table.columns:
            if table.name != 'youtube_details' and any(f.target_fullname == 'course.id' for f in column.foreign_keys):
                used |= {i for (i,) in db.session.query(column).filter(column.in_(ids))}
    return used


def refresh_saved(engine, tell=lambda done, total: None):
    """Renew the details of saved videos older than FRESH_FOR from the official API.

    One request covers 50 courses and does not count as a search. Videos that no longer exist
    are deleted, unless a learner uses them. Returns {'renewed': n, 'removed': n}.
    """
    old = datetime.utcnow() - FRESH_FOR
    rows = db.session.query(Course.id, Course.url).outerjoin(YouTubeDetails).filter(
        Course.platform == 'youtube', (YouTubeDetails.fetched_at.is_(None)) | (YouTubeDetails.fetched_at < old)).all()
    renewed = removed = done = 0
    for kind in ('video', 'playlist'):
        todo = [(i, _key(url)[0]) for i, url in rows if _key(url)[1] == kind]
        for start in range(0, len(todo), 50):
            batch = dict(todo[start:start + 50])
            answers = {_key(c['url'])[0]: c for c in details(list(batch.values()), kind)}
            courses = {c.id: c for c in Course.query.filter(Course.id.in_(batch))}
            gone = {i for i, key in batch.items() if key not in answers}
            gone -= _in_use(gone) if gone else set()

            changed = [c for i, c in courses.items() if (new := answers.get(batch[i]))
                       and (c.youtube is None or c.title != new['title'][:200])]
            titles = [answers[batch[c.id]]['title'] for c in changed]
            vectors = dict(zip([c.id for c in changed], engine.encode(titles))) if changed else {}
            for i, course in courses.items():
                if i in gone:
                    db.session.delete(course)
                    removed += 1
                    continue
                if not course.youtube:
                    vector = vectors[i] if i in vectors else engine.encode([course.title])[0]
                    course.youtube = YouTubeDetails(vector=vector.astype('float32').tobytes())
                elif i in vectors:
                    course.youtube.vector = vectors[i].astype('float32').tobytes()
                if answer := answers.get(batch[i]):
                    _fill(course, answer)
                    course.youtube.videos = answer['videos']
                    renewed += 1
                course.youtube.fetched_at = datetime.utcnow()
            db.session.commit()
            done += len(batch)
            tell(done, len(rows))
    return {'renewed': renewed, 'removed': removed}


# ── Searching what was saved ─────────────────────────────────────────────────
class SavedVideos:
    """The saved videos that are not part of the catalogue file, kept in memory for searching."""

    def __init__(self, engine):
        self.engine = engine
        self._forget()

    def _forget(self):
        self.ids, self.vectors, self.words = [], None, None

    def _refresh(self):
        catalogue = {int(i) for i in self.engine.df['id']}
        saved = {i for (i,) in db.session.query(YouTubeDetails.course_id)} - catalogue
        if not set(self.ids) <= saved:
            self._forget()

        # Videos saved by earlier versions have no vector, and were labelled with the words
        # someone searched for instead of what the video is about
        old = [c for c in Course.query.filter_by(platform='youtube') if c.id not in catalogue and c.id not in saved]
        if old:
            for course, vector in zip(old, self.engine.encode([c.title for c in old])):
                course.tags, course.subject = 'YouTube, Free Course', ''
                course.difficulty = level_from_title(course.title)
                db.session.add(YouTubeDetails(course_id=course.id, vector=vector.astype('float32').tobytes()))
            db.session.commit()

        have = set(self.ids)
        rows = [r for r in db.session.query(YouTubeDetails.course_id, YouTubeDetails.vector, Course.title).join(Course)
                if r.course_id not in have and r.course_id not in catalogue] if len(saved) + len(old) != len(have) else []
        if rows:
            vectors = np.stack([np.frombuffer(r.vector, dtype='float32') for r in rows])
            words = self.engine.tfidf_vectorizer.transform([r.title for r in rows])
            self.ids += [r.course_id for r in rows]
            self.vectors = vectors if self.vectors is None else np.vstack([self.vectors, vectors])
            self.words = words if self.words is None else vstack([self.words, words])

    def scores(self, texts):
        """(course ids, neural, tfidf), with one row of scores per text."""
        self._refresh()
        if not self.ids:
            empty = np.zeros((len(texts), 0))
            return [], empty, empty
        return (self.ids, cosine_similarity(self.engine.encode(texts), self.vectors),
                cosine_similarity(self.engine.tfidf_vectorizer.transform(texts), self.words))


def all_scores(engine, saved, texts):
    """Scores for the whole catalogue and every saved video."""
    neural, tfidf = engine.scores(texts)
    ids, more_neural, more_tfidf = saved.scores(texts)
    return [int(i) for i in engine.df['id']] + ids, np.hstack([neural, more_neural]), np.hstack([tfidf, more_tfidf])
