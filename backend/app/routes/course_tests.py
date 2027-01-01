from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from .. import db
from ..models.course import Course
from ..models.problem import Problem
from ..models.quiz_attempt import QuizAttempt
from ..models.user import User
from ..services.course_tests import (
    LearnerResults, QUIZZES, course_test, mark_quiz, pass_mark, quiz_questions)
from .courses import _optional_user_id

course_tests_bp = Blueprint('course_tests', __name__)


# ── GET /api/courses/<course_id>/test ────────────────────────────────────────
@course_tests_bp.route('/courses/<int:course_id>/test', methods=['GET'])
def get_test(course_id):
    """The course's quiz questions or coding challenges, with the learner's results if signed in."""
    course = db.session.get(Course, course_id)
    if not course:
        return jsonify({'error': 'Course not found'}), 404

    user_id = _optional_user_id()
    results = LearnerResults(user_id)
    test = course_test(course, results)
    if not test:
        return jsonify({'error': 'This course has no test yet'}), 404

    skill = test['skill']['slug']
    if test['kind'] == 'code':
        found = {p.slug: p for p in Problem.query.filter(Problem.slug.in_(test['challenges']))}
        test['challenges'] = [
            {'slug': s, 'title': found[s].title, 'difficulty': found[s].difficulty, 'solved': results.solved_for(skill, s)}
            for s in test['challenges'] if s in found]
    else:
        test['questions'] = quiz_questions(skill)
        test['pass_mark'] = pass_mark(len(test['questions']))
        tries = QuizAttempt.query.filter_by(user_id=user_id, skill=skill).all() if user_id else []
        test['attempts'] = len(tries)
        test['best_score'] = max((a.score for a in tries), default=None)
    return jsonify({'course': {'id': course.id, 'title': course.title}, 'test': test}), 200


# ── POST /api/courses/<course_id>/test ───────────────────────────────────────
@course_tests_bp.route('/courses/<int:course_id>/test', methods=['POST'])
@jwt_required()
def submit_quiz(course_id):
    """Mark a quiz. Body: {"answers": {"<question id>": "<chosen option>"}}."""
    user_id = int(get_jwt_identity())
    if not db.session.get(User, user_id):
        return jsonify({'error': 'Please sign in again'}), 401
    course = db.session.get(Course, course_id)
    if not course:
        return jsonify({'error': 'Course not found'}), 404

    test = course_test(course, LearnerResults(None))
    if not test or test['kind'] != 'quiz':
        return jsonify({'error': 'This course does not have a quiz'}), 400
    answers = (request.get_json(silent=True) or {}).get('answers')
    if not isinstance(answers, dict):
        return jsonify({'error': 'answers are required'}), 400

    skill = test['skill']['slug']
    total = len(QUIZZES[skill])
    wrong = mark_quiz(skill, answers)
    score = total - len(wrong)
    passed = score >= pass_mark(total)
    db.session.add(QuizAttempt(user_id=user_id, course_id=course_id, skill=skill,
                               score=score, total=total, passed=passed))
    db.session.commit()
    return jsonify({'score': score, 'total': total, 'pass_mark': pass_mark(total),
                    'passed': passed, 'wrong': wrong}), 200
