"""Gathers what a learner has told us and done."""
import json

from .. import db
from ..models.course import Bookmark, Course
from ..models.enrollment import Enrollment
from ..models.learner import DismissedCourse, LearnerPreference
from ..models.problem import Problem, SolvedProblem
from .course_tests import LearnerResults
from .ranking import Learner
from .skills import CODE_TESTS, course_skills, problem_skills, skill_name

# Best evidence first
STATUSES = ('Test passed', 'Course finished', 'Practising', 'Learning')


def skill_profile(user_id):
    """{skill: best status}, worked out from tests, courses and solved challenges."""
    found = {}

    def add(skill, status):
        if skill and (skill not in found or STATUSES.index(status) < STATUSES.index(found[skill])):
            found[skill] = status

    results = LearnerResults(user_id)
    for skill in results.passed_skills:
        add(skill, 'Test passed')
    for skill, tests in CODE_TESTS.items():
        if any(results.passed_code_test(skill, test) for test in tests):
            add(skill, 'Test passed')
    for enrollment in Enrollment.query.filter_by(user_id=user_id):
        if enrollment.course:
            add(next(iter(course_skills(enrollment.course)), None),
                'Course finished' if enrollment.finished_at else 'Learning')
    for solve, problem in db.session.query(SolvedProblem, Problem).join(Problem).filter(SolvedProblem.user_id == user_id):
        add(solve.language if solve.language in ('python', 'javascript') else None, 'Practising')
        if 'algorithms' in problem_skills(problem):
            add('algorithms', 'Practising')
    return found


def skill_profile_list(user_id):
    return [{'slug': s, 'name': skill_name(s), 'status': status} for s, status in sorted(
        skill_profile(user_id).items(), key=lambda item: (STATUSES.index(item[1]), skill_name(item[0])))]


def load_learner(user_id):
    if not user_id:
        return Learner()

    def main_skills(ids):
        rows = Course.query.filter(Course.id.in_(ids)) if ids else []
        return {skills[0] for c in rows if (skills := course_skills(c))}

    def course_ids(model):
        return {i for (i,) in db.session.query(model.course_id).filter_by(user_id=user_id)}

    enrolled, dismissed = course_ids(Enrollment), course_ids(DismissedCourse)
    liked = main_skills(enrolled | course_ids(Bookmark))
    preference = db.session.get(LearnerPreference, user_id)
    return Learner(
        goals=json.loads(preference.goals) if preference else [],
        level=preference.level if preference else None,
        budget=preference.budget if preference else None,
        known={s for s, status in skill_profile(user_id).items() if status in STATUSES[:2]},
        liked=liked, disliked=main_skills(dismissed) - liked, dismissed=dismissed, enrolled=enrolled)
