from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, verify_jwt_in_request
from .. import db
from ..models.problem import Problem, SolvedProblem, Submission
from ..models.user import User
from ..models.course import Course
from ..services.code_runner import evaluate_solution
from ..services.skills import course_skills, problem_skills, skill_dicts
from .main import engine
import json

challenges_bp = Blueprint('challenges', __name__)

def _get_current_user_id_optional():
    """Returns user_id if valid JWT is provided in headers, else None."""
    try:
        verify_jwt_in_request(optional=True)
        ident = get_jwt_identity()
        return int(ident) if ident else None
    except Exception:
        return None

def _courses_teaching(problem, skills, limit=3):
    """Courses whose main skill this challenge practises, closest in wording first."""
    text = ' '.join([problem.title, (problem.tags or '').replace(',', ' '), *(s['name'] for s in skill_dicts(skills))])
    ids = [int(r['id']) for r in engine.tfidf_search(text, top_n=300)]
    found = {c.id: c for c in Course.query.filter(Course.id.in_(ids))}
    ranked = [found[i] for i in ids if i in found and course_skills(found[i])[:1]]
    # The first skill is the one the challenge practises most
    ranked = [c for skill in skills for c in ranked if course_skills(c)[0] == skill]
    return [{'id': c.id, 'title': c.title, 'platform': c.platform, 'price': c.price} for c in ranked[:limit]]


# ── GET /api/problems ──────────────────────────────────────────────────────
@challenges_bp.route('', methods=['GET'])
def get_problems():
    """
    List all coding challenges.
    If authenticated, marks which problems the user has solved.
    """
    user_id = _get_current_user_id_optional()
    solved_set = set()
    if user_id:
        user_solves = SolvedProblem.query.filter_by(user_id=user_id).all()
        solved_set = {sp.problem_id for sp in user_solves}

    difficulty = request.args.get('difficulty', '').lower().strip()
    tag = request.args.get('tag', '').strip()
    search = request.args.get('q', '').strip().lower()

    query = Problem.query

    if difficulty and difficulty != 'all':
        query = query.filter_by(difficulty=difficulty)

    if tag:
        query = query.filter(Problem.tags.ilike(f'%{tag}%'))

    if search:
        query = query.filter(Problem.title.ilike(f'%{search}%'))

    problems = query.order_by(Problem.id.asc()).all()

    # Share of submissions that were accepted, from real submissions only
    totals = dict(db.session.query(Submission.problem_id, db.func.count(Submission.id))
                  .group_by(Submission.problem_id).all())
    accepted = dict(db.session.query(Submission.problem_id, db.func.count(Submission.id))
                    .filter(Submission.status == 'Accepted').group_by(Submission.problem_id).all())

    items = []
    for p in problems:
        tags_list = [t.strip() for t in p.tags.split(',') if t.strip()] if p.tags else []
        items.append({
            'id': p.id,
            'slug': p.slug,
            'title': p.title,
            'difficulty': p.difficulty,
            'tags': tags_list,
            'acceptance': round(100 * accepted.get(p.id, 0) / totals[p.id]) if p.id in totals else None,
            'solved': p.id in solved_set,
        })

    # Summary statistics
    total = len(items)
    solved_count = sum(1 for p in items if p['solved'])
    easy_total = sum(1 for p in items if p['difficulty'] == 'easy')
    easy_solved = sum(1 for p in items if p['difficulty'] == 'easy' and p['solved'])
    medium_total = sum(1 for p in items if p['difficulty'] == 'medium')
    medium_solved = sum(1 for p in items if p['difficulty'] == 'medium' and p['solved'])
    hard_total = sum(1 for p in items if p['difficulty'] == 'hard')
    hard_solved = sum(1 for p in items if p['difficulty'] == 'hard' and p['solved'])

    return jsonify({
        'problems': items,
        'stats': {
            'total': total,
            'solved': solved_count,
            'easy_total': easy_total,
            'easy_solved': easy_solved,
            'medium_total': medium_total,
            'medium_solved': medium_solved,
            'hard_total': hard_total,
            'hard_solved': hard_solved,
        }
    }), 200


# ── GET /api/problems/<slug> ────────────────────────────────────────────────
@challenges_bp.route('/<slug>', methods=['GET'])
def get_problem_detail(slug):
    """
    Get detailed problem specifications by slug.
    """
    problem = Problem.query.filter_by(slug=slug).first()
    if not problem:
        return jsonify({'error': 'Problem not found'}), 404

    user_id = _get_current_user_id_optional()
    is_solved = False
    last_solved_code = None
    if user_id:
        sp = SolvedProblem.query.filter_by(user_id=user_id, problem_id=problem.id).first()
        if sp:
            is_solved = True
            last_solved_code = {
                'language': sp.language,
                'code': sp.code,
                'solved_at': sp.solved_at.isoformat()
            }

    data = problem.to_dict(include_hidden=False)
    data['solved'] = is_solved
    data['last_solve'] = last_solved_code
    skills = problem_skills(problem)
    data['skills'] = skill_dicts(skills)
    data['courses'] = _courses_teaching(problem, skills)
    return jsonify(data), 200


# ── POST /api/problems/<slug>/run ───────────────────────────────────────────
@challenges_bp.route('/<slug>/run', methods=['POST'])
@jwt_required()
def run_problem_code(slug):
    """
    Run user code against visible sample test cases.
    Does not write to database.
    """
    problem = Problem.query.filter_by(slug=slug).first()
    if not problem:
        return jsonify({'error': 'Problem not found'}), 404

    body = request.get_json(silent=True) or {}
    code = body.get('code', '').strip()
    language = body.get('language', 'python').strip()

    if not code:
        return jsonify({'error': 'Please provide code to run'}), 400

    try:
        all_cases = json.loads(problem.test_cases or '[]')
    except Exception:
        all_cases = []

    # Filter to only visible (sample) test cases for "Run Code"
    sample_cases = [c for c in all_cases if not c.get('hidden', False)]
    if not sample_cases and all_cases:
        sample_cases = all_cases[:2]

    result = evaluate_solution(
        code=code,
        language=language,
        entry_point=problem.entry_point or 'solution',
        test_cases=sample_cases
    )

    return jsonify(result), 200


# ── POST /api/problems/<slug>/submit ────────────────────────────────────────
@challenges_bp.route('/<slug>/submit', methods=['POST'])
@jwt_required()
def submit_problem_code(slug):
    """
    Submit user code against ALL test cases (visible + hidden).
    Writes to Submission table. If all pass, updates SolvedProblem.
    """
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404

    problem = Problem.query.filter_by(slug=slug).first()
    if not problem:
        return jsonify({'error': 'Problem not found'}), 404

    body = request.get_json(silent=True) or {}
    code = body.get('code', '').strip()
    language = body.get('language', 'python').strip()

    if not code:
        return jsonify({'error': 'Please provide code to submit'}), 400

    try:
        all_cases = json.loads(problem.test_cases or '[]')
    except Exception:
        all_cases = []

    if not all_cases:
        return jsonify({'error': 'No test cases configured for this problem'}), 500

    # Evaluate against ALL test cases
    result = evaluate_solution(
        code=code,
        language=language,
        entry_point=problem.entry_point or 'solution',
        test_cases=all_cases
    )

    status = result.get('status', 'Wrong Answer')
    passed_cases = result.get('passed_count', 0)
    total_cases = result.get('total_count', len(all_cases))
    runtime_ms = result.get('runtime_ms', 0)

    # Record submission
    submission = Submission(
        user_id=user_id,
        problem_id=problem.id,
        code=code,
        language=language,
        status=status,
        runtime_ms=runtime_ms,
        passed_cases=passed_cases,
        total_cases=total_cases
    )
    db.session.add(submission)

    is_new_solve = False
    if status == 'Accepted':
        solved_rec = SolvedProblem.query.filter_by(user_id=user_id, problem_id=problem.id).first()
        if not solved_rec:
            solved_rec = SolvedProblem(
                user_id=user_id,
                problem_id=problem.id,
                language=language,
                code=code
            )
            db.session.add(solved_rec)
            is_new_solve = True
        else:
            solved_rec.language = language
            solved_rec.code = code

    db.session.commit()

    result['is_new_solve'] = is_new_solve
    result['total_user_solved'] = len(user.solved_problems)
    return jsonify(result), 200


# ── GET /api/problems/<slug>/submissions ────────────────────────────────────
@challenges_bp.route('/<slug>/submissions', methods=['GET'])
@jwt_required()
def get_problem_submissions(slug):
    """
    Get user's past submissions for this problem.
    """
    user_id = int(get_jwt_identity())
    problem = Problem.query.filter_by(slug=slug).first()
    if not problem:
        return jsonify({'error': 'Problem not found'}), 404

    subs = Submission.query.filter_by(user_id=user_id, problem_id=problem.id)\
        .order_by(Submission.submitted_at.desc())\
        .limit(30)\
        .all()

    return jsonify({
        'submissions': [s.to_dict() for s in subs]
    }), 200
