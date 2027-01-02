"""Shared fixtures. Tests use a temporary database, never instance/smartcourse.db."""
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
    os.environ["YOUTUBE_API_KEY"] = ""
    os.environ["JWT_SECRET_KEY"] = "test-only-secret-that-is-at-least-32-bytes"

    from app import create_app
    from app.services.recommendation import sync_db_with_csv
    from scripts.seed_problems import seed

    application = create_app()
    with application.app_context():
        sync_db_with_csv()
    seed()
    return application


@pytest.fixture(autouse=True)
def no_internet(monkeypatch):
    """Tests never ask YouTube. Those about YouTube replace this with their own answers."""
    def offline(search, kind):
        raise ConnectionError("no internet in tests")
    monkeypatch.setattr("app.services.youtube_service.fetch", offline)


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
