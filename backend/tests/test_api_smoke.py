"""Smoke tests for the main API routes."""
import os

BACKEND = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


def test_catalogue_is_complete(app):
    from app.models.course import Course
    with app.app_context():
        assert Course.query.count() == 4248
        assert {p for (p,) in Course.query.with_entities(Course.platform).distinct()} == {
            "udemy", "coursera", "youtube"}


def test_embeddings_match_catalogue():
    import joblib
    import pandas as pd
    embeddings = joblib.load(os.path.join(BACKEND, "ml/models/course_embeddings.joblib"))
    assert len(embeddings) == len(pd.read_csv(os.path.join(BACKEND, "ml/data/courses.csv")))


def test_keyword_search(client):
    res = client.post("/api/search", json={
        "query": "python programming", "model": "tfidf", "platforms": ["udemy"]})
    assert res.status_code == 200
    results = res.get_json()["results"]
    assert results and all(r["platform"] == "udemy" for r in results)
    assert "NaN" not in res.get_data(as_text=True)


def test_login_and_profile(client, auth):
    name, headers = auth
    assert client.post("/api/auth/login", json={
        "identifier": name, "password": "passw0rd1"}).status_code == 200
    assert client.post("/api/auth/login", json={
        "identifier": name, "password": "wrong"}).status_code == 401
    assert client.get("/api/auth/me", headers=headers).status_code == 200
    assert client.get(f"/api/profile/{name}").status_code == 200
    assert client.get(f"/api/profile/{name}/activity").status_code == 200


def test_bookmarks_require_login_and_work(client, auth):
    _, headers = auth
    assert client.get("/api/bookmarks").status_code == 401
    from app.models.course import Course
    with client.application.app_context():
        course_id = Course.query.first().id
    assert client.post("/api/bookmarks", headers=headers, json={"course_id": course_id}).status_code in (200, 201)
    assert client.get(f"/api/bookmarks/check/{course_id}", headers=headers).get_json()["bookmarked"] is True


def test_invalid_bookmark_requests_leave_bookmarks_empty(client, auth):
    _, headers = auth
    for body in ([1], {}, {"course_id": True}, {"course_id": [1]},
                 {"course_id": "1"}, {"course_id": 1.5}, {"course_id": 0},
                 {"course_id": -1}, {"course_id": 2**63}):
        res = client.post("/api/bookmarks", headers=headers, json=body)
        assert res.status_code == 400, body
        assert res.get_json()["error"]

    res = client.post("/api/bookmarks", headers=headers, json={"course_id": 999999999})
    assert res.status_code == 404
    assert client.get("/api/bookmarks", headers=headers).get_json()["count"] == 0


def test_challenge_submission(client, auth):
    _, headers = auth
    code = ("def twoSum(nums, target):\n    seen = {}\n    for i, n in enumerate(nums):\n"
            "        if target - n in seen:\n            return [seen[target - n], i]\n        seen[n] = i\n")
    res = client.post("/api/problems/two-sum/submit", headers=headers,
                      json={"code": code, "language": "python"})
    assert res.status_code == 200 and res.get_json()["passed"] is True
    res = client.post("/api/problems/two-sum/run", headers=headers,
                      json={"code": "def twoSum(a, b):\n    return []", "language": "python"})
    assert res.get_json()["passed"] is False


def test_social_endpoints(client, auth):
    _, headers = auth
    assert client.get("/api/leaderboard").status_code == 200
    assert client.get("/api/feed", headers=headers).status_code == 200
