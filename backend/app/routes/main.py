from flask import Blueprint, request, jsonify
from ..models.course import Course, SearchHistory, Bookmark, db
from ..services.recommendation import RecommendationEngine, sync_db_with_csv
from ..services.youtube_service import live_fetch_youtube_courses
import datetime

main_bp = Blueprint('main', __name__)
engine = RecommendationEngine()

@main_bp.route('/', methods=['GET'])
def index():
    return jsonify({
        'status': 'online',
        'project': 'SmartCourse AI Backend',
        'endpoints': ['/api/search', '/api/compare', '/api/history', '/api/init-db']
    })

@main_bp.route('/api/search', methods=['POST'])
def search():
    data = request.json
    query = data.get('query', '')
    model_type = data.get('model', 'both') # tfidf, neural, both
    platforms = data.get('platforms', [])
    
    difficulty = data.get('difficulty', 'all')
    max_price = data.get('priceRange', 200)
    min_rating = data.get('rating', 'any')

    if not query:
        return jsonify({'error': 'No query provided'}), 400
        
    results = []
    
    if model_type == 'tfidf':
        results = engine.tfidf_search(query, top_n=200)
    elif model_type == 'neural':
        results = engine.neural_search(query, top_n=200)
    elif model_type == 'both':
        # Merge both. We'll prioritize Neural but mention both matches.
        tfidf_res = {r['id']: r for r in engine.tfidf_search(query, top_n=200)}
        neural_res = {r['id']: r for r in engine.neural_search(query, top_n=200)}
        
        # Combine. If in both, take average.
        all_ids = set(tfidf_res.keys()) | set(neural_res.keys())
        merged = []
        for rid in all_ids:
            if rid in tfidf_res and rid in neural_res:
                item = neural_res[rid]
                item['match'] = round((tfidf_res[rid]['match'] + neural_res[rid]['match']) / 2, 1)
                item['engine'] = 'Merged'
            elif rid in neural_res:
                item = neural_res[rid]
                item['engine'] = 'Neural'
            else:
                item = tfidf_res[rid]
                item['engine'] = 'TF-IDF'
            merged.append(item)
            
        results = sorted(merged, key=lambda x: x['match'], reverse=True)
         
    # Filter by platform if needed (mostly legacy support)
    if platforms and 'all' not in platforms:
        results = [r for r in results if r['platform'] in platforms]

    # Live on-demand YouTube course fetch:
    # If user wants YouTube courses, check how many YouTube results actually contain the query keywords in title/tags
    want_youtube = not platforms or 'all' in platforms or 'youtube' in platforms
    query_words = [w.lower() for w in query.split() if len(w) > 2]

    keyword_yt = [
        r for r in results
        if r.get('platform') == 'youtube'
        and any(qw in r.get('title', '').lower() or qw in r.get('tags', '').lower() for qw in query_words)
    ]

    if want_youtube and len(keyword_yt) < 6:
        live_yt = live_fetch_youtube_courses(query, limit=12)
        existing_urls = {r.get('url') for r in results}
        added = 0
        for i, yt in enumerate(live_yt):
            if yt.get('url') not in existing_urls:
                yt['match'] = max(round(96.0 - (added * 1.5), 1), 80.0)
                results.insert(added, yt)
                existing_urls.add(yt.get('url'))
                added += 1

        # Keep sorted by match percentage
        results = sorted(results, key=lambda x: x.get('match', 0), reverse=True)

    # Save search history
    history = SearchHistory(query=query, model_type=model_type)
    db.session.add(history)
    db.session.commit()
    
    return jsonify({
        'results': results,
        'count': len(results)
    })

@main_bp.route('/api/compare', methods=['POST'])
def compare():
    data = request.json
    query = data.get('query', '')
    platform_a = data.get('platform_a', '')
    platform_b = data.get('platform_b', '')
    
    if not query or not platform_a or not platform_b:
        return jsonify({'error': 'Missing query or platforms'}), 400
        
    # Get results for both platforms using neural (most accurate)
    all_results = engine.neural_search(query, top_n=20)
    
    results_a = [r for r in all_results if r['platform'] == platform_a]
    results_b = [r for r in all_results if r['platform'] == platform_b]
    
    # Calculate summary
    avg_match_a = sum([r['match'] for r in results_a]) / len(results_a) if results_a else 0
    avg_match_b = sum([r['match'] for r in results_b]) / len(results_b) if results_b else 0
    
    winner = platform_a if avg_match_a >= avg_match_b else platform_b
    
    return jsonify({
        'platform_a': {
            'name': platform_a.capitalize(),
            'results': results_a,
            'avg_match': round(avg_match_a, 1)
        },
        'platform_b': {
            'name': platform_b.capitalize(),
            'results': results_b,
            'avg_match': round(avg_match_b, 1)
        },
        'winner': winner.capitalize(),
        'verdict': f"{winner.capitalize()} offers the most relevant content for your search goal based on semantic similarity."
    })

@main_bp.route('/api/history', methods=['GET'])
def get_history():
    history = SearchHistory.query.order_by(SearchHistory.timestamp.desc()).limit(10).all()
    return jsonify([{'query': h.query, 'timestamp': h.timestamp.isoformat()} for h in history])

@main_bp.route('/api/init-db', methods=['GET'])
def init_db():
    sync_db_with_csv()
    return jsonify({'message': 'Database initialized from CSV.'})
