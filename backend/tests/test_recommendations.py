"""Ranking, personal recommendations, Compare and the skill profile."""
import json

import pytest

from app.models.course import Course
from app.services import ranking
from app.services.course_tests import QUIZZES
from app.services.ranking import Learner, read_goal
from app.services.skills import SKILLS, skill_name


@pytest.fixture(autouse=True)
def no_live_youtube(monkeypatch):
    monkeypatch.setattr("app.routes.main.live_fetch_youtube_courses", lambda *a, **k: [])


def search(client, query, headers=None, **extra):
    res = client.post("/api/search", headers=headers, json={"query": query, **extra})
    assert res.status_code == 200
    return res.get_json()


@pytest.mark.parametrize("query,topic,level,price,hours", [
    ("free beginner web development course", "web development", "beginner", 0, None),
    ("machine learning with tensorflow for free", "machine learning with tensorflow", None, 0, None),
    ("I want to learn guitar as a complete beginner", "guitar", "beginner", None, None),
    ("advanced excel under $30", "excel", "advanced", 30, None),
    ("python under 5 hours", "python", None, None, 5),
    ("royalty free music", "royalty free music", None, None, None),
    ("free", "free", None, 0, None),
])
def test_reading_a_search(query, topic, level, price, hours):
    goal = read_goal(query)
    assert (goal.topic, goal.level, goal.max_price, goal.max_hours) == (topic, level, price, hours)


def test_free_search_returns_only_free_courses(client):
    data = search(client, "free beginner web development course", platforms=["udemy", "youtube"])
    assert data["results"] and all(c["price"] == 0 for c in data["results"])
    assert data["understood"]["level"] == "beginner"


def test_scores_are_explained_and_ordered(client):
    for model in ("both", "neural", "tfidf"):
        results = search(client, "python for beginners", model=model)["results"]
        assert [c["match"] for c in results] == sorted((c["match"] for c in results), reverse=True)
        for course in results[:20]:
            assert abs(sum(p["max"] for p in course["breakdown"]) - 100) <= 2
            assert abs(sum(p["points"] for p in course["breakdown"]) - course["match"]) <= 2
    assert client.post("/api/search", json={}).status_code == 400


def test_invented_values_are_never_sent(client):
    results = search(client, "data analysis")["results"]
    assert all("rating" not in c for c in results)
    coursera = [c for c in results if c["platform"] == "coursera"]
    assert coursera and all(c["price"] is c["duration"] is c["reviews"] is c["instructor"] is None for c in coursera)


def test_recommendations_follow_goals(client, auth):
    _, headers = auth
    empty = client.get("/api/recommendations", headers=headers).get_json()
    assert empty == {"recommendations": [], "has_goals": False}
    assert client.get("/api/recommendations").status_code == 401

    saved = client.put("/api/preferences", headers=headers, json={"goals": ["guitar", "python"], "level": "beginner", "budget": 0})
    assert saved.status_code == 200
    courses = client.get("/api/recommendations?limit=6", headers=headers).get_json()["recommendations"]
    reasons = [" ".join(c["reasons"]) for c in courses]
    assert len(courses) == 6 and sum("Guitar" in r for r in reasons) == 3 and sum("Python" in r for r in reasons) == 3
    assert all(c["price"] in (0, None) for c in courses)

    first = courses[0]["id"]
    assert client.post(f"/api/dismissed/{first}", headers=headers).status_code == 200
    client.post("/api/enrollments", headers=headers, json={"course_id": courses[1]["id"]})
    after = {c["id"] for c in client.get("/api/recommendations?limit=6", headers=headers).get_json()["recommendations"]}
    assert not after & {first, courses[1]["id"]}
    client.delete(f"/api/dismissed/{first}", headers=headers)
    again = client.get("/api/recommendations?limit=6", headers=headers).get_json()["recommendations"]
    assert first in {c["id"] for c in again}


@pytest.mark.parametrize("body", [
    {}, {"goals": ["nonsense"]}, {"goals": [["a"]]}, {"goals": ["python"], "level": "expert"}, {"goals": [], "budget": -1},
    {"goals": [], "budget": True}, {"goals": ["python", "java", "go", "php", "git", "react"]}])
def test_bad_preferences_are_rejected(client, auth, body):
    assert client.put("/api/preferences", headers=auth[1], json=body).status_code == 400


def test_same_search_differs_between_learners():
    beginner = Course(id=1, title="Python for beginners", platform="udemy", difficulty="Beginner Level", price=0, tags="", subject="")
    expert = Course(id=2, title="Python expert patterns", platform="udemy", difficulty="Expert Level", price=150, tags="", subject="")
    pairs, goal = [(beginner, 0.8), (expert, 0.8)], read_goal("python")

    def order(**learner):
        return [c["id"] for c in ranking.rank(pairs, goal, Learner(**learner))]
    assert order(goals=["python"], level="beginner", budget=20) == [1, 2]
    assert order(goals=["python"], level="advanced") == [2, 1]
    assert order(goals=["python"], level="intermediate", known={"python"}) == [2, 1]
    assert order(dismissed={1}) == [2]


def test_goals_do_not_override_a_different_search():
    web = Course(id=1, title="Web development bootcamp", platform="udemy", difficulty="All Levels", price=0, tags="", subject="")
    python = Course(id=2, title="Python programming", platform="udemy", difficulty="All Levels", price=0, tags="", subject="")
    ranked = ranking.rank([(web, 0.8), (python, 0.6)], read_goal("web development"), Learner(goals=["python"]))
    assert [c["id"] for c in ranked] == [1, 2]
    assert "Fits your goals" not in [p["label"] for p in ranked[0]["breakdown"]]


@pytest.mark.parametrize("skill", SKILLS)
def test_every_skill_name_is_recognised(skill):
    # Recommendations search by skill name, so each name must lead back to its skill
    assert skill in ranking.topic_skills(skill_name(skill))


def test_compare_is_fair(client):
    data = client.post("/api/compare", json={"query": "guitar", "platform_a": "coursera", "platform_b": "udemy"}).get_json()
    assert data["winner"] is None and "too few" in data["reason"]
    data = client.post("/api/compare", json={"query": "web development", "platform_a": "youtube", "platform_b": "udemy"}).get_json()
    assert len(data["platform_a"]["results"]) == len(data["platform_b"]["results"]) == 5
    lead = data["platform_a"]["avg_match"] - data["platform_b"]["avg_match"]
    assert data["winner"] == (None if abs(lead) < 3 else "youtube" if lead > 0 else "udemy")
    nothing = client.post("/api/compare", json={"query": "zzqx", "platform_a": "youtube", "platform_b": "udemy"}).get_json()
    assert nothing["winner"] is None and not nothing["platform_a"]["results"]
    assert search(client, "zzqx")["close_match"] is False and search(client, "guitar")["close_match"] is True
    assert client.post("/api/compare", json={"query": "x", "platform_a": "udemy", "platform_b": "udemy"}).status_code == 400


def test_profile_shows_skills_and_activity(client, auth):
    name, headers = auth
    from app.services.skills import course_skills
    with client.application.app_context():
        guitar, piano = (next(c.id for c in Course.query if course_skills(c)[:1] == [s]) for s in ("guitar", "piano"))
    client.post(f"/api/courses/{guitar}/test", headers=headers,
                json={"answers": {str(n): q["answer"] for n, q in enumerate(QUIZZES["guitar"])}})
    client.post("/api/enrollments", headers=headers, json={"course_id": piano})
    skills = client.get(f"/api/profile/{name}").get_json()["user"]["skills"]
    assert [(s["slug"], s["status"]) for s in skills] == [("guitar", "Test passed"), ("piano", "Learning")]
    client.patch(f"/api/enrollments/{piano}", headers=headers, json={"progress": 100})
    activity = client.get(f"/api/profile/{name}/activity").get_json()
    assert activity["total_activity_year"] == 2 and activity["current_streak"] == 1


def test_private_profiles_and_unsafe_links(client, auth):
    name, headers = auth
    assert client.put("/api/auth/me", headers=headers, json={"github_url": "javascript:alert(1)"}).status_code == 400
    client.put("/api/auth/me", headers=headers, json={"is_public": False})
    assert client.get(f"/api/profile/{name}/followers").status_code == 403
    assert client.get(f"/api/profile/{name}/followers", headers=headers).status_code == 200


def test_login_stops_after_many_failures(client, auth):
    name, _ = auth

    def login(password):
        return client.post("/api/auth/login", json={"identifier": name, "password": password}).status_code
    assert login("passw0rd1") == 200
    assert [login("wrong") for _ in range(10)] == [401] * 10
    assert login("passw0rd1") == 429


def test_search_quality_does_not_drop(app):
    from app.routes.main import engine
    from scripts.evaluate_search import evaluate
    results = evaluate(engine)
    quality = {method: sum(s[1] for s in scores) / len(scores) for method, scores in results.items()}
    assert quality["New ranking"] >= 0.80
    assert quality["New ranking"] > quality["Old: average of both"] + 0.05
