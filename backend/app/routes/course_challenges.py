from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, verify_jwt_in_request
from .. import db
from ..models.course_challenge import CourseChallenge
from ..models.problem import SolvedProblem
from ..services.challenge_generator import generate_course_challenge
from ..services.code_runner import run_raw_code
import json
import traceback

course_challenges_bp = Blueprint('course_challenges', __name__)

def _get_current_user_id_optional():
    try:
        verify_jwt_in_request(optional=True)
        ident = get_jwt_identity()
        return int(ident) if ident else None
    except Exception:
        return None

@course_challenges_bp.route('/<course_id>', methods=['POST'])
def get_or_create_challenge(course_id):
    data = request.json or {}
    course_title = data.get('course_title', f"Course {course_id}")
    tags = data.get('tags', [])
    platform = data.get('platform', 'unknown')
    
    try:
        challenge = generate_course_challenge(course_title, tags, platform)
        
        # We need to know if current user has solved this
        user_id = _get_current_user_id_optional()
        solved = False
        if user_id:
            solved = SolvedProblem.query.filter_by(user_id=user_id, course_challenge_id=challenge.id).first() is not None
            
        chal_dict = challenge.to_dict(include_hidden=False)
        chal_dict['solved'] = solved
        
        return jsonify({'challenge': chal_dict})
    except Exception as e:
        print(f"Error in get_or_create_challenge: {e}")
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@course_challenges_bp.route('/slug/<slug>', methods=['GET'])
def get_challenge_by_slug(slug):
    challenge = CourseChallenge.query.filter_by(slug=slug).first()
    if not challenge:
        return jsonify({'error': 'Challenge not found'}), 404
        
    user_id = _get_current_user_id_optional()
    solved = False
    last_solve = None
    if user_id:
        solve_entry = SolvedProblem.query.filter_by(user_id=user_id, course_challenge_id=challenge.id).first()
        if solve_entry:
            solved = True
            last_solve = {
                'language': solve_entry.language,
                'code': solve_entry.code,
                'solved_at': solve_entry.solved_at.isoformat()
            }
            
    chal_dict = challenge.to_dict(include_hidden=False)
    chal_dict['solved'] = solved
    chal_dict['last_solve'] = last_solve
    return jsonify(chal_dict)

@course_challenges_bp.route('/<int:challenge_id>/run', methods=['POST'])
def run_challenge(challenge_id):
    challenge = CourseChallenge.query.get_or_404(challenge_id)
    data = request.json
    code = data.get('code', '')
    language = data.get('language', 'python')
    
    test_cases_str = challenge.test_cases
    try:
        test_cases = json.loads(test_cases_str) if test_cases_str else []
    except json.JSONDecodeError:
        test_cases = []
        
    visible_cases = [tc for tc in test_cases if not tc.get('hidden', False)]
    
    return _evaluate_cases(challenge, code, language, visible_cases, is_submit=False)

@course_challenges_bp.route('/<int:challenge_id>/submit', methods=['POST'])
@jwt_required()
def submit_challenge(challenge_id):
    challenge = CourseChallenge.query.get_or_404(challenge_id)
    data = request.json
    code = data.get('code', '')
    language = data.get('language', 'python')
    
    test_cases_str = challenge.test_cases
    try:
        test_cases = json.loads(test_cases_str) if test_cases_str else []
    except json.JSONDecodeError:
        test_cases = []
        
    result = _evaluate_cases(challenge, code, language, test_cases, is_submit=True)
    
    user_id = int(get_jwt_identity())
    
    response_data, status_code = result
    response_json = response_data.get_json()
    
    is_new_solve = False
    
    if response_json.get('passed'):
        existing = SolvedProblem.query.filter_by(user_id=user_id, course_challenge_id=challenge_id).first()
        if not existing:
            new_solve = SolvedProblem(
                user_id=user_id,
                course_challenge_id=challenge_id,
                language=language,
                code=code
            )
            db.session.add(new_solve)
            db.session.commit()
            is_new_solve = True
            
    response_json['is_new_solve'] = is_new_solve
    return jsonify(response_json), status_code

def _evaluate_cases(challenge, code, language, test_cases, is_submit=False):
    if not code:
        return jsonify({"error": "No code provided"}), 400
        
    if language not in ['python', 'javascript']:
        return jsonify({"error": f"Language {language} not currently supported"}), 400
        
    if not test_cases:
        return jsonify({
            "status": "Success",
            "passed": True,
            "passed_count": 0,
            "total_count": 0,
            "runtime_ms": 0,
            "results": []
        }), 200

    results = []
    all_passed = True
    total_runtime = 0
    
    # Simple boilerplate wrapper for running test cases
    if language == 'python':
        wrapper = f"{code}\n\nimport json\nimport sys\n"
        for i, tc in enumerate(test_cases):
            inp = tc.get('input', [])
            wrapper += f"res_{i} = {challenge.entry_point}({', '.join(repr(x) for x in inp)})\n"
            wrapper += f"print(json.dumps({{'index': {i}, 'actual': res_{i}}}))\n"
            
        exec_res = run_raw_code(wrapper, 'python')
        if exec_res['status'] != 'Success':
            return jsonify({
                "status": exec_res['status'],
                "passed": False,
                "passed_count": 0,
                "total_count": len(test_cases),
                "runtime_ms": exec_res['runtime_ms'],
                "error": exec_res['stderr'],
                "results": []
            }), 200
            
        try:
            lines = exec_res['stdout'].strip().split('\n')
            outputs = [json.loads(l) for l in lines if l.strip().startswith('{')]
            
            for tc, out in zip(test_cases, outputs):
                passed = tc.get('expected') == out.get('actual')
                if not passed: all_passed = False
                results.append({
                    "passed": passed,
                    "input": tc.get('input'),
                    "expected": tc.get('expected'),
                    "actual": out.get('actual'),
                    "hidden": tc.get('hidden', False) if is_submit else False
                })
        except Exception as e:
            return jsonify({"error": f"Error parsing output: {e}"}), 500
            
    elif language == 'javascript':
        wrapper = f"{code}\n\n"
        for i, tc in enumerate(test_cases):
            inp = tc.get('input', [])
            wrapper += f"const res_{i} = {challenge.entry_point}({', '.join(json.dumps(x) for x in inp)});\n"
            wrapper += f"console.log(JSON.stringify({{index: {i}, actual: res_{i}}}));\n"
            
        exec_res = run_raw_code(wrapper, 'javascript')
        if exec_res['status'] != 'Success':
            return jsonify({
                "status": exec_res['status'],
                "passed": False,
                "passed_count": 0,
                "total_count": len(test_cases),
                "runtime_ms": exec_res['runtime_ms'],
                "error": exec_res['stderr'],
                "results": []
            }), 200
            
        try:
            lines = exec_res['stdout'].strip().split('\n')
            outputs = [json.loads(l) for l in lines if l.strip().startswith('{')]
            
            for tc, out in zip(test_cases, outputs):
                passed = tc.get('expected') == out.get('actual')
                if not passed: all_passed = False
                results.append({
                    "passed": passed,
                    "input": tc.get('input'),
                    "expected": tc.get('expected'),
                    "actual": out.get('actual'),
                    "hidden": tc.get('hidden', False) if is_submit else False
                })
        except Exception as e:
             return jsonify({"error": f"Error parsing output: {e}"}), 500
             
    passed_count = sum(1 for r in results if r['passed'])
    return jsonify({
        "status": "Accepted" if all_passed else "Wrong Answer",
        "passed": all_passed,
        "passed_count": passed_count,
        "total_count": len(test_cases),
        "runtime_ms": exec_res.get('runtime_ms', 0),
        "results": results
    }), 200
