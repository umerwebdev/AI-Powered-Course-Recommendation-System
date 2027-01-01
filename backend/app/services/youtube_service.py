"""Finds courses on YouTube for any topic, and keeps them searchable afterwards.

Each round runs three YouTube searches side by side, for videos and for playlists. What they
find is saved, so the next search for the topic is instant and also works without internet.
"""
import hashlib
import itertools
import re
from concurrent.futures import ThreadPoolExecutor, wait
from datetime import datetime, timedelta
from urllib.parse import quote_plus

import numpy as np
from scipy.sparse import vstack
from scrapetube.scrapetube import get_videos
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.exc import IntegrityError

from ..models.course import Course, db
from ..models.youtube import YouTubeDetails, YouTubeSearch

# Every round looks deeper into the topic
ROUNDS = [
    [('{} full course', 'video'), ('{} tutorial', 'video'), ('{} full course', 'playlist')],
    [('{} advanced', 'video'), ('{} lectures', 'video'), ('{} lectures', 'playlist')],
    [('{} for beginners', 'video'), ('{} explained', 'video'), ('{} tutorial', 'playlist')],
]
PER_SEARCH = 40  # two YouTube pages
FRESH_FOR = timedelta(days=7)
TIMEOUT = 8  # seconds
MIN_HOURS = 0.2  # shorter videos are clips, not lessons
MIN_VIDEOS = 3

# YouTube's own codes for "only videos" and "only playlists", and the names of their entries
_KINDS = {'video': ('CAASAhAB', 'videoRenderer'), 'playlist': ('CAASAhAD', 'lockupViewModel')}


# ── Reading YouTube's answers ────────────────────────────────────────────────
def parse_hours(text):
    """"3:14:29" as hours, or None for live streams and anything unclear."""
    parts = (text or '').split(':')
    if not 2 <= len(parts) <= 3 or not all(p.isdigit() for p in parts):
        return None
    seconds = 0
    for part in parts:
        seconds = seconds * 60 + int(part)
    return round(seconds / 3600, 2)


def parse_views(text):
    """"219,032 views" or "1.2M views" as a number, or None."""
    m = re.match(r'([\d.,]+)\s*([KMB])?\b', text or '', re.I)
    if not m:
        return None
    number = float(m[1].replace(',', '').rstrip('.') or 0)
    return int(number * {'K': 1e3, 'M': 1e6, 'B': 1e9}.get((m[2] or '').upper(), 1))


def level_from_title(title):
    """The level a title claims. "Beginner to advanced" suits everyone."""
    beginner = re.search(r'\bbeginners?\b|\bbasics?\b|\bfrom scratch\b|\bfrom zero\b|\bzero to\b', title, re.I)
    advanced = re.search(r'\badvanced?\b|\bexperts?\b|\bzero to hero\b|\bpro\b', title, re.I)
    if beginner and not advanced:
        return 'Beginner'
    if advanced and not beginner and re.search(r'\badvanced\b', title, re.I):
        return 'Advanced'
    return 'All Levels'


_COURSE_WORDS = re.compile(r'\b(?:courses?|beginners?|basics?|full|complete|lessons?|learn|class(?:es)?|lectures?|roadmap|guide|'
                           r'intro(?:duction)?|fundamentals|crash|boot ?camp|master ?class|chapter|part|how to|explained)\b', re.I)


def course_likeness(course):
    """1 when a title promises to teach a subject, lower for the rest, such as songs and compilations.

    A short "tutorial" often covers a single song or trick, so the word only counts for longer ones.
    """
    long = bool(course.youtube and course.youtube.videos) or (course.duration or 0) >= 1
    if _COURSE_WORDS.search(course.title) or long and re.search(r'\b(?:tutorials?|training)\b', course.title, re.I):
        return 1
    return 0.9 if long else 0.8


def _text(node):
    if isinstance(node, dict):
        return node.get('simpleText') or ''.join(r.get('text', '') for r in node.get('runs', []))
    return node or ''


def read_video(item):
    hours = parse_hours(_text(item.get('lengthText')))
    title = _text(item.get('title')).strip()
    if not item.get('videoId') or len(title) < 5 or hours is None or hours < MIN_HOURS:
        return None
    return {'url': f"https://www.youtube.com/watch?v={item['videoId']}", 'title': title, 'hours': hours, 'videos': None,
            'channel': _text(item.get('ownerText') or item.get('shortBylineText')).strip(),
            'views': parse_views(_text(item.get('viewCountText')) or _text(item.get('shortViewCountText'))),
            'image': item['videoId']}


def read_playlist(item):
    if item.get('contentType') != 'LOCKUP_CONTENT_TYPE_PLAYLIST':
        return None
    data = item['metadata']['lockupMetadataViewModel']
    title = data['title']['content'].strip()
    picture = str(item.get('contentImage'))
    count = re.search(r"'text': '([\d,]+) videos?'", picture)
    image = re.search(r'ytimg\.com/vi/([\w-]{11})/', picture)
    videos = int(count[1].replace(',', '')) if count else 0
    if len(title) < 5 or videos < MIN_VIDEOS or not image:
        return None
    rows = data['metadata']['contentMetadataViewModel']['metadataRows']
    channel = next((p['text']['content'] for row in rows for p in row.get('metadataParts', []) if 'text' in p), '')
    return {'url': f"https://www.youtube.com/playlist?list={item['contentId']}", 'title': title, 'hours': None,
            'videos': videos, 'channel': '' if channel == 'Playlist' else channel, 'views': None, 'image': image[1]}


def fetch(search, kind):
    """One YouTube search. Returns plain dictionaries and never touches the database."""
    code, entry = _KINDS[kind]
    items = get_videos(f'https://www.youtube.com/results?search_query={quote_plus(search)}&sp={code}',
                       'https://www.youtube.com/youtubei/v1/search', 'contents', entry, PER_SEARCH, 0)
    found = []
    for item in itertools.islice(items, PER_SEARCH):
        try:
            course = read_video(item) if kind == 'video' else read_playlist(item)
        except (KeyError, TypeError, AttributeError):
            continue  # an entry in a form we do not know
        if course:
            found.append(course)
    return found


# ── Finding and saving ───────────────────────────────────────────────────────
def _course_id(url):
    """The same id every time for the same video or playlist."""
    key = re.search(r'(?:v|list)=([\w-]+)', url)[1]
    return 2_000_000 + int(hashlib.sha256(key.encode()).hexdigest(), 16) % 1_000_000_000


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
        what = f"playlist of {c['videos']} videos" if c['videos'] else 'video'
        db.session.add(Course(
            id=course_id, title=c['title'][:200], instructor=(c['channel'] or 'YouTube Instructor')[:100],
            platform='youtube', reviews=c['views'], price=0.0, difficulty=level_from_title(c['title']),
            duration=c['hours'], thumbnail=f"https://i.ytimg.com/vi/{c['image']}/hqdefault.jpg",
            tags='YouTube, Free Course', url=c['url'], subject='',
            description=f"A free YouTube {what}" + (f" by {c['channel']}." if c['channel'] else '.')))
        db.session.add(YouTubeDetails(course_id=course_id, videos=c['videos'], vector=vector.astype('float32').tobytes()))
    return len(new)


def find_on_youtube(engine, topic, rounds=1, timeout=TIMEOUT):
    """Look a topic up on YouTube unless that was done recently.

    Returns {'status': 'live' | 'saved' | 'failed', 'added': n, 'rounds': n}.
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
        problem = next((job.exception() for job in finished), 'no answer in time')
        print(f'YouTube search failed for "{topic}": {problem}')
        return {'status': 'failed', 'added': 0, 'rounds': done}

    try:
        added = _save(engine, [c for job in worked for c in job.result()])
        if len(worked) == len(jobs):  # otherwise try again next time
            db.session.merge(YouTubeSearch(topic=topic, rounds=rounds, searched_at=datetime.utcnow()))
        db.session.commit()
    except IntegrityError:  # someone searched for the same thing at the same moment
        db.session.rollback()
        added = 0
    return {'status': 'live', 'added': added, 'rounds': rounds}


# ── Searching what was saved ─────────────────────────────────────────────────
class SavedVideos:
    """The saved videos that are not part of the catalogue file, kept in memory for searching."""

    def __init__(self, engine):
        self.engine = engine
        self._forget()

    def _forget(self):
        self.ids, self.vectors, self.words = [], None, None

    def _refresh(self):
        saved = {i for (i,) in db.session.query(YouTubeDetails.course_id)}
        if not set(self.ids) <= saved:
            self._forget()
        catalogue = {int(i) for i in self.engine.df['id']}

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
                if r.course_id not in have] if len(saved) + len(old) != len(have) else []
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
