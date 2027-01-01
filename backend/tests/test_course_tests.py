"""Courses connect to skills, challenges and tests."""
from app.models.course import Course
from app.services.course_tests import QUIZZES
from app.services.skills import CODE_TESTS, SKILLS, course_skills, find_skills


def course_with(client, skill, level=None):
    with client.application.app_context():
        return next(c.id for c in Course.query.order_by(Course.id)
                    if course_skills(c)[:1] == [skill] and (level is None or c.difficulty == level))


def quiz_answers(skill, wrong=0):
    return {str(n): "nonsense" if n < wrong else q["answer"] for n, q in enumerate(QUIZZES[skill])}


def test_every_skill_has_one_kind_of_test(app):
    assert set(QUIZZES) == set(SKILLS) - set(CODE_TESTS)
    from app.models.problem import Problem
    with app.app_context():
        known = {p.slug for p in Problem.query}
    assert all(set(level) <= known for levels in CODE_TESTS.values() for level in levels)


def test_skills_match_the_course():
    assert find_skills("Blues Guitar for Beginners", "Musical Instruments", "Musical Instruments", "udemy")[0] == "guitar"
    assert find_skills("JavaScript for beginners", "", "Web Development", "udemy")[0] == "javascript"
    assert find_skills("Java OOP in One Shot", "Java, OOP", "Computer Science", "youtube")[0] == "java"
    # Coursera's stored tags are not trusted
    assert find_skills("Vital Signs", "Machine Learning, AI", "Data Science", "coursera") == []


def test_quiz_flow(client, auth):
    _, headers = auth
    course = course_with(client, "guitar")
    url = f"/api/courses/{course}/test"
    body = client.get(url).get_json()["test"]
    assert body["kind"] == "quiz" and len(body["questions"]) == 8 and body["pass_mark"] == 6
    assert "answer" not in body["questions"][0]

    assert client.post(url, json={"answers": {}}).status_code == 401
    assert client.post(url, headers=headers, json={}).status_code == 400
    failed = client.post(url, headers=headers, json={"answers": quiz_answers("guitar", wrong=3)}).get_json()
    assert (failed["score"], failed["passed"], failed["wrong"]) == (5, False, [0, 1, 2])
    assert client.post(url, headers=headers, json={"answers": quiz_answers("guitar", wrong=2)}).get_json()["passed"]

    after = client.get(url, headers=headers).get_json()["test"]
    assert (after["passed"], after["best_score"], after["attempts"]) == (True, 6, 2)
    client.post("/api/enrollments", headers=headers, json={"course_id": course})
    assert client.get("/api/enrollments", headers=headers).get_json()["enrollments"][0]["test"]["passed"] is True


def test_code_test_uses_challenges(client, auth):
    from tests.test_challenges import PYTHON
    _, headers = auth
    course = course_with(client, "python", "Beginner")
    detail = client.get(f"/api/courses/{course}", headers=headers).get_json()
    assert detail["skills"][0]["slug"] == "python" and detail["practice"]
    assert detail["test"]["kind"] == "code" and detail["test"]["passed"] is False
    assert client.post(f"/api/courses/{course}/test", headers=headers, json={"answers": {}}).status_code == 400

    for slug in detail["test"]["challenges"]:
        assert client.post(f"/api/problems/{slug}/submit", headers=headers,
                           json={"code": PYTHON[slug], "language": "python"}).get_json()["passed"]
    test = client.get(f"/api/courses/{course}/test", headers=headers).get_json()["test"]
    assert test["passed"] is True and all(c["solved"] for c in test["challenges"])


def test_language_tests_need_their_language(client, auth):
    from app.services.skills import find_skills
    from tests.test_challenges import JAVASCRIPT, PYTHON
    name, headers = auth
    assert find_skills("Data Structures Easy to Advanced from a Google Engineer", "DSA")[0] == "algorithms"

    def passed():
        skills = client.get(f"/api/profile/{name}").get_json()["user"]["skills"]
        return {s["slug"] for s in skills if s["status"] == "Test passed"}

    def solve(solutions, language):
        for slug in ("slugify", "word-count"):
            assert client.post(f"/api/problems/{slug}/submit", headers=headers,
                               json={"code": solutions[slug], "language": language}).get_json()["passed"]
    solve(PYTHON, "python")
    assert "javascript" not in passed()
    solve(JAVASCRIPT, "javascript")
    assert "javascript" in passed()
    client.post("/api/problems/group-totals/submit", headers=headers, json={"code": PYTHON["group-totals"], "language": "python"})
    assert {"javascript", "python"} <= passed()  # the earlier Python answers still count


def test_unclear_course_has_no_test(client):
    with client.application.app_context():
        course = next(c.id for c in Course.query.filter_by(platform="coursera") if not course_skills(c))
    assert client.get(f"/api/courses/{course}").get_json()["test"] is None
    assert client.get(f"/api/courses/{course}/test").status_code == 404


def test_challenge_links_to_courses(client):
    body = client.get("/api/problems/two-sum").get_json()
    assert body["skills"][0]["slug"] == "algorithms" and len(body["courses"]) == 3
    assert client.post("/api/problems/two-sum/run", json={"code": "x"}).status_code == 401
