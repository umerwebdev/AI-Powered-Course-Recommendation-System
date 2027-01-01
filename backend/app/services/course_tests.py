"""Course tests: coding challenges for skills the editor supports, quizzes for the rest."""
import json
import math
import os
import random

from ..models.problem import Problem, SolvedProblem, Submission
from ..models.quiz_attempt import QuizAttempt
from .skills import TEST_LANGUAGE, code_test_slugs, course_skills, skill_name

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
        self.solved, self.solved_in, self.passed_skills = set(), set(), set()
        if user_id:
            solves = Problem.query.join(SolvedProblem).filter(SolvedProblem.user_id == user_id)
            accepted = Problem.query.join(Submission).filter(Submission.user_id == user_id, Submission.status == 'Accepted')
            # A solve keeps only its latest language, so earlier ones come from the submissions
            self.solved_in = {tuple(row) for row in solves.with_entities(Problem.slug, SolvedProblem.language)}
            self.solved_in |= {tuple(row) for row in accepted.with_entities(Problem.slug, Submission.language)}
            self.solved = {slug for slug, _ in self.solved_in}
            self.passed_skills = {a.skill for a in QuizAttempt.query.filter_by(user_id=user_id, passed=True)}

    def solved_for(self, skill, slug):
        """Whether a challenge counts towards a skill: a JavaScript test needs JavaScript."""
        language = TEST_LANGUAGE.get(skill)
        return (slug, language) in self.solved_in if language else slug in self.solved

    def passed_code_test(self, skill, slugs):
        return all(self.solved_for(skill, slug) for slug in slugs)


def course_test(course, results):
    """The course's test and whether the learner has passed it, or None if it has no test."""
    skills = course_skills(course)
    if not skills:
        return None
    skill = skills[0]
    test = {'skill': {'slug': skill, 'name': skill_name(skill)}}
    slugs = code_test_slugs(skill, course.difficulty)
    if slugs:
        return {**test, 'kind': 'code', 'challenges': slugs, 'language': TEST_LANGUAGE.get(skill),
                'passed': results.passed_code_test(skill, slugs)}
    return {**test, 'kind': 'quiz', 'passed': skill in results.passed_skills}
