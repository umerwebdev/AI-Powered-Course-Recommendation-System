import re

from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request
from ..models.course import Course, SearchHistory, db
from ..services.recommendation import RecommendationEngine, sync_db_with_csv
from ..services.youtube_service import live_fetch_youtube_courses
from ..services.learner import load_learner
from ..services.ranking import CLOSE_RELEVANCE, MIN_RELEVANCE, rank, read_goal, relevance

main_bp = Blueprint('main', __name__)
engine = RecommendationEngine()

@main_bp.route('/', methods=['GET'])
def index():
    return jsonify({
        'status': 'online',
        'project': 'SmartCourse AI Backend',
        'endpoints': ['/api/search', '/api/compare', '/api/init-db']
    })

PLATFORMS = ('udemy', 'coursera', 'youtube')


def _optional_user_id():
    try:
        verify_jwt_in_request(optional=True)
        identity = get_jwt_identity()
        return int(identity) if identity else None
    except Exception:
        return None


def _find_courses(goal, model, platforms):
    """(course, relevance) pairs for a goal, from the catalogue and live YouTube."""
    neural, tfidf = engine.scores([goal.topic])
    matches = {}
    for course_id, a, b in zip(engine.df['id'], neural[0], tfidf[0]):
        value = relevance(a, b, model)
        if value >= MIN_RELEVANCE:
            matches[int(course_id)] = value
    candidates = [(c, matches[c.id]) for c in Course.query.filter(Course.platform.in_(platforms)) if c.id in matches]

    # Look on YouTube too when the catalogue has few videos about the words searched for
    words = [w for w in re.findall(r'\w+', goal.topic.lower()) if len(w) > 2]
    videos = sum(c.platform == 'youtube' and any(w in f'{c.title} {c.tags}'.lower() for w in words) for c, _ in candidates)
    if 'youtube' in platforms and videos < 6:
        known = {c.id for c, _ in candidates}
        live = [c for c in live_fetch_youtube_courses(goal.topic, limit=12) if c.id not in known]
        if live:
            neural, tfidf = engine.compare_texts(goal.topic, [c.title for c in live])
            candidates += [(c, value) for c, a, b in zip(live, neural, tfidf)
                           if (value := relevance(a, b, model)) >= MIN_RELEVANCE]
    return candidates


@main_bp.route('/api/search', methods=['POST'])
def search():
    """Ranked courses for a learning goal, personal to the learner when signed in."""
    data = request.get_json(silent=True) or {}
    query = str(data.get('query') or '').strip()[:500]
    model = data.get('model') if data.get('model') in ('tfidf', 'neural') else 'both'
    platforms = [p for p in data.get('platforms') or [] if p in PLATFORMS] or list(PLATFORMS)
    if not query:
        return jsonify({'error': 'No query provided'}), 400

    goal = read_goal(query)
    learner = load_learner(_optional_user_id())
    candidates = _find_courses(goal, model, platforms)
    results = rank(candidates, goal, learner)

    db.session.add(SearchHistory(query=query, model_type=model))
    db.session.commit()
    return jsonify({
        'results': results,
        'count': len(results),
        'understood': goal.to_dict(),
        'close_match': any(value >= CLOSE_RELEVANCE for _, value in candidates),
        'personal': bool(learner.goals or learner.level or learner.budget is not None or learner.liked),
    }), 200


# A smaller gap than this is too close to call
CLEAR_LEAD = 3
COMPARED = 5


@main_bp.route('/api/compare', methods=['POST'])
def compare():
    """The best courses on two platforms, each searched separately so that size does not decide."""
    data = request.get_json(silent=True) or {}
    query = str(data.get('query') or '').strip()[:500]
    names = [data.get('platform_a'), data.get('platform_b')]
    if not query or any(n not in PLATFORMS for n in names) or names[0] == names[1]:
        return jsonify({'error': 'Enter a goal and choose two different platforms'}), 400

    goal = read_goal(query)
    learner = load_learner(_optional_user_id())
    sides = []
    for name in names:
        close = [(c, value) for c, value in _find_courses(goal, 'both', [name]) if value >= CLOSE_RELEVANCE]
        results = rank(close, goal, learner, limit=None)
        top = results[:COMPARED]
        sides.append({
            'platform':  name,
            'results':   top,
            'found':     len(results),
            'avg_match': round(sum(r['match'] for r in top) / len(top)) if top else None,
            'free':      sum(r['price'] == 0 for r in top),
        })

    a, b = sides
    winner = None
    if not a['results'] and not b['results']:
        reason = 'Neither platform has a course that closely matches this goal.'
    elif min(len(a['results']), len(b['results'])) < 3:
        reason = 'One platform has too few closely matching courses for a fair comparison.'
    elif abs(a['avg_match'] - b['avg_match']) < CLEAR_LEAD:
        reason = f"Both platforms match this goal about equally well ({a['avg_match']} and {b['avg_match']} out of 100)."
    else:
        best, other = (a, b) if a['avg_match'] > b['avg_match'] else (b, a)
        winner = best['platform']
        reason = f"Its top {COMPARED} courses score {best['avg_match']} out of 100 on average, against {other['avg_match']}."
    return jsonify({'platform_a': a, 'platform_b': b, 'winner': winner, 'reason': reason}), 200

@main_bp.route('/api/init-db', methods=['GET'])
def init_db():
    sync_db_with_csv()
    return jsonify({'message': 'Database initialized from CSV.'})
