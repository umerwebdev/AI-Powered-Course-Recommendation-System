"""Measures search quality on ml/data/search_benchmark.json.

Usage (from backend/): python scripts/evaluate_search.py

A result is graded 2 if its main skill is one the query asks for, 1 if a secondary
skill is, and 0 otherwise. The grade drops by 1 for the wrong level and to 0 for
breaking a price limit. Skills come from course titles and tags by rule, not from
human judges, so use the scores to compare methods, not as absolute quality.
"""
import json
import math
import os
import sys

BACKEND = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
sys.path.insert(0, BACKEND)
os.chdir(BACKEND)

import pandas as pd

from app.models.course import Course
from app.models.youtube import YouTubeDetails  # noqa: F401 (completes the Course model)
from app.services import ranking
from app.services.recommendation import RecommendationEngine
from app.services.skills import course_skills


def grade(course, wanted):
    skills = course_skills(course)
    if 'max_price' in wanted and (course.known_price or 0) > wanted['max_price']:
        return 0
    value = 2 if set(skills[:1]) & set(wanted['skills']) else 1 if set(skills) & set(wanted['skills']) else 0
    level = ranking.course_level(course.difficulty)
    if value and 'level' in wanted and level not in (None, ranking.LEVELS.index(wanted['level'])):
        value -= 1
    return value


def precision(grades, k=10):
    return sum(g > 0 for g in grades[:k]) / k


def ndcg(grades, every_grade, k=10):
    def dcg(values):
        return sum((2 ** g - 1) / math.log2(i + 2) for i, g in enumerate(values[:k]))
    best = dcg(sorted(every_grade, reverse=True))
    return dcg(grades) / best if best else 0.0


def old_average(neural, tfidf):
    """The previous method: average the two scores, or keep one if only one engine matched."""
    def top(scores, least):
        return {i: scores[i] for i in scores.argsort()[-200:] if scores[i] > least}
    a, b = top(neural, 0.18), top(tfidf, 0.02)
    merged = {i: (a[i] + b[i]) / 2 if i in a and i in b else a.get(i, b.get(i)) for i in a.keys() | b.keys()}
    return sorted(merged, key=lambda i: -merged[i])


def fused_ranks(neural, tfidf):
    """Reciprocal rank fusion, a common alternative."""
    score = {}
    for scores in (neural, tfidf):
        for place, i in enumerate(scores.argsort()[::-1][:200]):
            score[i] = score.get(i, 0) + 1 / (60 + place)
    return sorted(score, key=lambda i: -score[i])


def evaluate(engine=None):
    engine = engine or RecommendationEngine()
    rows = engine.df.where(pd.notna(engine.df), None).to_dict('records')
    columns = {c.name for c in Course.__table__.columns}
    courses = [Course(**{k: v for k, v in row.items() if k in columns}) for row in rows]
    place = {c.id: i for i, c in enumerate(courses)}
    with open('ml/data/search_benchmark.json', encoding='utf-8') as f:
        benchmark = json.load(f)

    raw = engine.scores([q['query'] for q in benchmark])
    goals = [ranking.read_goal(q['query']) for q in benchmark]
    clean = engine.scores([g.topic for g in goals])

    totals = {}
    for n, wanted in enumerate(benchmark):
        grades = [grade(c, wanted) for c in courses]
        neural, tfidf = raw[0][n], raw[1][n]
        pairs = [(courses[i], r) for i, (a, b) in enumerate(zip(clean[0][n], clean[1][n]))
                 if (r := ranking.relevance(a, b)) >= ranking.MIN_RELEVANCE]
        orders = {
            'Keywords only (TF-IDF)': tfidf.argsort()[::-1],
            'Meaning only (neural)': neural.argsort()[::-1],
            'Old: average of both': old_average(neural, tfidf),
            'Rank fusion': fused_ranks(neural, tfidf),
            'New ranking': [place[r['id']] for r in ranking.rank(pairs, goals[n], ranking.Learner())],
        }
        for method, order in orders.items():
            found = [grades[i] for i in order[:10]]
            totals.setdefault(method, []).append((precision(found), ndcg(found, grades), wanted['query']))
    return totals


if __name__ == '__main__':
    results = evaluate()
    print(f"{'Method':<26}{'Precision@10':>14}{'nDCG@10':>10}")
    for method, scores in results.items():
        print(f'{method:<26}{sum(s[0] for s in scores) / len(scores):>14.3f}{sum(s[1] for s in scores) / len(scores):>10.3f}')
    if '--worst' in sys.argv:
        for p, n, query in sorted(results['New ranking'], key=lambda s: s[1])[:10]:
            print(f'{p:.1f} {n:.2f} {query}')
