"""Ranks courses for a learning goal and, when signed in, for the learner.

Every score is a weighted sum of parts between 0 and 1. Parts that are unknown
are left out and the remaining weights are scaled to 100, so a learner is never
marked down for something they have not told us.
"""
import math
import re
from dataclasses import dataclass, field, replace

from .skills import SKILLS, course_skills, find_skills, skill_name

WEIGHTS = {'match': 40, 'skill': 25, 'level': 15, 'budget': 10, 'feedback': 10}
LABELS = {'match': 'Matches your search', 'skill': 'Fits your goals', 'level': 'Right level',
          'budget': 'Within budget', 'feedback': 'Like courses you chose'}
LEVELS = ('beginner', 'intermediate', 'advanced')

# Similarity at which a course counts as a full match. Few real matches score higher.
NEURAL_FULL, TFIDF_FULL = 0.70, 0.45
# Chosen with scripts/evaluate_search.py: tuned on half the queries, checked on the rest
NEURAL_SHARE = 0.9
MIN_RELEVANCE = 0.25
# Below this a course is only loosely related to the topic
CLOSE_RELEVANCE = 0.5

_LEVEL_WORDS = [
    ('beginner', r"\bbeginners?\b|\bbasics?\b|\bfrom (?:scratch|zero)\b|\bnew to\b|\bintro(?:duction)?(?: to)?\b|\bnever (?:tried|done|used)\b"),
    ('advanced', r'\badvanced\b|\bexperts?\b|\bin[- ]depth\b|\bmaster(?:class)?\b'),
    ('intermediate', r'\bintermediate\b'),
]
_LIMIT = r'(?:under|below|less than|up to|at most|max(?:imum)?(?: of)?|within)'
_PRICE = re.compile(rf'{_LIMIT}\s*(?:\$\s*(\d+)|(\d+)\s*(?:dollars?|usd|\$))', re.I)
_HOURS = re.compile(rf'{_LIMIT}\s*(\d+)\s*(?:hours?|hrs?|h)\b', re.I)
_FREE = re.compile(r'(?<!royalty )(?<!royalty-)\b(?:for )?free\b|\bno cost\b', re.I)
# Opening words that carry no topic, such as "I want to learn" or "a good course on"
_OPENING = re.compile(
    r"^(?:(?:i(?:'m| am)? ?(?:want|need|would like|looking|trying)|i'd like|teach me|show me|help me|find me|please|"
    r"learn(?:ing)?|how to|to|for|about|on|in|a|an|the|some|good|best|complete|(?:courses?|tutorials?|classes|lessons?))\b[\s,]*)+", re.I)
_CLOSING = re.compile(r"(?:\b(?:as|for|in|on|with|a|an|the|complete|total|absolute|courses?|tutorials?|classes|lessons?)\b[\s,.!?]*)+$", re.I)


@dataclass
class Goal:
    """What a typed search asks for."""
    topic: str
    level: str | None = None
    max_price: float | None = None
    max_hours: float | None = None

    def to_dict(self):
        return {'topic': self.topic, 'level': self.level, 'max_price': self.max_price, 'max_hours': self.max_hours}


def read_goal(query):
    """Separate the topic from limits such as "free", "beginner" or "under 5 hours"."""
    text, goal = query, Goal(query)
    if m := _PRICE.search(text):
        goal.max_price = float(m[1] or m[2])
        text = _PRICE.sub(' ', text)
    if m := _HOURS.search(text):
        goal.max_hours = float(m[1])
        text = _HOURS.sub(' ', text)
    if _FREE.search(text):
        goal.max_price = 0.0
        text = _FREE.sub(' ', text)
    for level, words in _LEVEL_WORDS:
        if re.search(words, text, re.I):
            goal.level = level
            text = re.sub(rf'(?:\bfor )?(?:{words})', ' ', text, flags=re.I)
            break
    text = re.sub(r'\s+', ' ', text).strip(' ,.!?')
    text = _CLOSING.sub('', _OPENING.sub('', text)).strip(' ,.!?')
    goal.topic = text if len(text) > 1 else query
    return goal


def topic_skills(topic):
    """Skills a search is about. A skill's own name always counts, even a short one such as "Go"."""
    return set(find_skills(topic)) | {s for s in SKILLS if skill_name(s).lower() == topic.lower()}


def relevance(neural, tfidf, model='both'):
    """How well a course matches the topic, 0 to 1, from the two engines' similarities."""
    meaning = min(1.0, max(0.0, float(neural)) / NEURAL_FULL)
    words = min(1.0, float(tfidf) / TFIDF_FULL)
    if model == 'neural':
        return meaning
    if model == 'tfidf':
        return words
    return NEURAL_SHARE * meaning + (1 - NEURAL_SHARE) * words


@dataclass
class Learner:
    """What is known about the person searching. Empty when signed out."""
    goals: list = field(default_factory=list)
    level: str | None = None
    budget: float | None = None
    known: set = field(default_factory=set)       # test passed or course finished
    liked: set = field(default_factory=set)       # main skills of saved and enrolled courses
    disliked: set = field(default_factory=set)    # main skills only seen in dismissed courses
    dismissed: set = field(default_factory=set)   # course ids
    enrolled: set = field(default_factory=set)    # course ids


def course_level(difficulty):
    """0 beginner, 1 intermediate, 2 advanced, or None when it suits all levels."""
    text = (difficulty or '').lower()
    for number, words in enumerate((('beginner',), ('intermediate',), ('advanced', 'expert'))):
        if text.startswith(words):
            return number
    return None


def _skill_part(main, skills, difficulty, learner):
    if not learner.goals:
        return None, None
    wanted = next((s for s in skills[:2] if s in learner.goals), None)
    if not wanted:
        return 0.2, None
    if wanted in learner.known:
        if course_level(difficulty) == 0:
            return 0.3, None
        return 0.8, f'Next step in {skill_name(wanted)}'
    return (1.0 if wanted == main else 0.8), f'Part of your goal: {skill_name(wanted)}'


def _level_part(wanted, difficulty):
    if not wanted:
        return None, None
    level = course_level(difficulty)
    if level is None:
        return 0.75, None
    gap = abs(level - LEVELS.index(wanted))
    return (1.0, 0.4, 0.0)[gap], f'Suits {wanted} learners' if gap == 0 else None


def _budget_part(limit, price):
    if limit is None or price is None:
        return None, None
    if price <= limit:
        return 1.0, 'Free' if price == 0 else f'Within your ${limit:g} budget'
    return max(0.0, 1 - (price - limit) / 100), None


def _feedback_part(main, learner):
    if not (learner.liked or learner.disliked) or not main:
        return None, None
    if main in learner.liked:
        return 1.0, f'You chose other {skill_name(main)} courses'
    return (0.0 if main in learner.disliked else 0.5), None


def score_course(course, relevance_score, goal, learner):
    """Returns (score 0-100, reasons, breakdown) for one course."""
    skills = course_skills(course)
    main = skills[0] if skills else None
    price = course.known_price

    wanted_level = goal.level
    if not wanted_level and learner.level:
        # A learner who already knows this skill is ready for the next level
        step = 1 if main in learner.known else 0
        wanted_level = LEVELS[min(2, LEVELS.index(learner.level) + step)]

    parts = {
        'match':    (relevance_score, None),
        'skill':    _skill_part(main, skills, course.difficulty, learner),
        'level':    _level_part(wanted_level, course.difficulty),
        'budget':   _budget_part(learner.budget if goal.max_price is None else goal.max_price, price),
        'feedback': _feedback_part(main, learner),
    }
    used = {name: part for name, part in parts.items() if part[0] is not None}
    scale = 100 / sum(WEIGHTS[name] for name in used)

    score, breakdown = 0.0, []
    for name, (value, _) in used.items():
        points, most = value * WEIGHTS[name] * scale, WEIGHTS[name] * scale
        score += points
        breakdown.append({'label': LABELS[name], 'points': round(points), 'max': round(most)})
    reasons = [reason for _, reason in used.values() if reason]
    return score, reasons[:3], breakdown


def popularity(course):
    """0 to 1 from Udemy reviews or YouTube views. Only used to order equal scores."""
    most = {'udemy': 5, 'youtube': 7.5}.get(course.platform)  # powers of ten
    return min(1.0, math.log10((course.reviews or 0) + 1) / most) if most else 0.5


def within_limits(course, goal):
    """Limits typed in the search are strict. Courses with an unknown price or length stay in."""
    if goal.max_price is not None and course.known_price is not None and course.known_price > goal.max_price:
        return False
    return goal.max_hours is None or course.known_duration is None or course.known_duration <= goal.max_hours


def rank(candidates, goal, learner, limit=200):
    """candidates: (course, relevance 0-1) pairs. Returns course dictionaries, best first."""
    if not topic_skills(goal.topic) & set(learner.goals):
        # They searched for something else, so their goals must not pull the results away from it
        learner = replace(learner, goals=[])
    scored = []
    for course, relevance_score in candidates:
        if course.id in learner.dismissed or not within_limits(course, goal):
            continue
        score, reasons, breakdown = score_course(course, relevance_score, goal, learner)
        scored.append((score, relevance_score, course, reasons, breakdown))
    # Between equal scores, the course more people chose comes first
    scored.sort(key=lambda item: (-round(item[0]), -popularity(item[2]), -item[0], item[2].id))
    return [{**course.to_dict(), 'match': round(score), 'reasons': reasons, 'breakdown': breakdown}
            for score, _, course, reasons, breakdown in scored[:limit]]
