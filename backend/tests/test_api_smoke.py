"""Smoke tests for the API. They use a temporary database, never instance/smartcourse.db."""
import os
import sys
import uuid

import pytest

BACKEND = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, BACKEND)


@pytest.fixture(scope="session")
def app(tmp_path_factory):
    os.chdir(BACKEND)  # data paths are relative to backend/
    db_file = tmp_path_factory.mktemp("db") / "test.db"
    os.environ["DATABASE_URL"] = f"sqlite:///{db_file}"
    os.environ["JWT_SECRET_KEY"] = "test-only-secret-that-is-at-least-32-bytes"
    os.environ.pop("GEMINI_API_KEY", None)

    from app import create_app
    from app.services.recommendation import sync_db_with_csv
    from scripts.seed_problems import seed

    application = create_app()
    with application.app_context():
        sync_db_with_csv()
    seed()
    return application


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def auth(client):
    name = "u" + uuid.uuid4().hex[:10]
    res = client.post("/api/auth/register", json={
        "username": name, "email": f"{name}@example.com", "password": "passw0rd1"})
    assert res.status_code == 201
    return name, {"Authorization": f"Bearer {res.get_json()['access_token']}"}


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


def test_challenge_submission(client, auth):
    _, headers = auth
    code = ("def twoSum(nums, target):\n    seen = {}\n    for i, n in enumerate(nums):\n"
            "        if target - n in seen:\n            return [seen[target - n], i]\n        seen[n] = i\n")
    res = client.post("/api/problems/two-sum/submit", headers=headers,
                      json={"code": code, "language": "python"})
    assert res.status_code == 200 and res.get_json()["passed"] is True
    res = client.post("/api/problems/two-sum/run",
                      json={"code": "def twoSum(a, b):\n    return []", "language": "python"})
    assert res.get_json()["passed"] is False


def test_social_endpoints(client, auth):
    _, headers = auth
    assert client.get("/api/leaderboard").status_code == 200
    assert client.get("/api/feed", headers=headers).status_code == 200
