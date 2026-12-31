"""Course tests: coding challenges for skills the editor supports, quizzes for the rest."""
import json
import math
import os
import random

from ..models.problem import Problem, SolvedProblem
from ..models.quiz_attempt import QuizAttempt
from .skills import code_test_slugs, course_skills, skill_name

PASS_SHARE = 0.75

with open(os.path.join(os.path.dirname(__file__), '..', 'data', 'quizzes.json'), encoding='utf-8') as f:
    QUIZZES = json.load(f)


def pass_mark(total):
    return math.ceil(total * PASS_SHARE)


def quiz_questions(skill):
    """Questions without the answers. The order of the options is fixed but gives nothing away."""
    questions = []
    for number, item in enumerate(QUIZZES[skill]):
        options = [item['answer'], *item['others']]
        random.Random(item['question']).shuffle(options)
        questions.append({'id': number, 'question': item['question'], 'options': options})
    return questions


def mark_quiz(skill, answers):
    """Ids of the questions answered wrongly or left out."""
    return [n for n, item in enumerate(QUIZZES[skill]) if answers.get(str(n)) != item['answer']]


class LearnerResults:
    """What a learner has passed, loaded once so that many courses can be checked."""

    def __init__(self, user_id):
        self.solved, self.passed_skills = set(), set()
        if user_id:
            self.solved = {slug for (slug,) in Problem.query.join(SolvedProblem)
                           .filter(SolvedProblem.user_id == user_id).with_entities(Problem.slug)}
            self.passed_skills = {a.skill for a in QuizAttempt.query.filter_by(user_id=user_id, passed=True)}


def course_test(course, results):
    """The course's test and whether the learner has passed it, or None if it has no test."""
    skills = course_skills(course)
    if not skills:
        return None
    skill = skills[0]
    test = {'skill': {'slug': skill, 'name': skill_name(skill)}}
    slugs = code_test_slugs(skill, course.difficulty)
    if slugs:
        return {**test, 'kind': 'code', 'challenges': slugs, 'passed': results.solved.issuperset(slugs)}
    return {**test, 'kind': 'quiz', 'passed': skill in results.passed_skills}
