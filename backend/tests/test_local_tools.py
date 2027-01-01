"""The password reset and demo account commands."""
import pytest

from app.models.user import User


def login(client, name, password):
    return client.post("/api/auth/login", json={"identifier": name, "password": password})


def test_reset_password_also_ends_a_login_pause(client, auth):
    from scripts.reset_password import reset_password
    name, _ = auth
    for _ in range(10):
        login(client, name, "wrong")
    assert login(client, name, "passw0rd1").status_code == 429
    with client.application.app_context():
        for bad in ("short1", "no-number-here"):
            with pytest.raises(ValueError):
                reset_password(name, bad)
        with pytest.raises(ValueError):
            reset_password("nobody_here", "newpassw0rd")
        reset_password(f"{name}@example.com", "newpassw0rd")
    assert login(client, name, "newpassw0rd").status_code == 200
    assert login(client, name, "passw0rd1").status_code == 401


def test_demo_account_is_complete_and_repeatable(client, auth):
    from scripts.demo_account import PASSWORD, USERNAME, create_demo
    other, _ = auth
    for _ in range(2):
        with client.application.app_context():
            create_demo()
    with client.application.app_context():
        assert User.query.filter_by(username=USERNAME).count() == 1
        assert User.query.filter_by(username=other).count() == 1

    headers = {"Authorization": f"Bearer {login(client, USERNAME, PASSWORD).get_json()['access_token']}"}
    skills = {s["slug"]: s["status"] for s in client.get(f"/api/profile/{USERNAME}").get_json()["user"]["skills"]}
    assert skills["python"] == skills["databases"] == skills["git"] == "Test passed"
    assert skills["machine-learning"] == "Learning"
    assert client.get(f"/api/profile/{USERNAME}/activity").get_json()["current_streak"] == 5
    assert len(client.get("/api/enrollments", headers=headers).get_json()["enrollments"]) == 4
    assert len(client.get("/api/bookmarks", headers=headers).get_json()["bookmarks"]) == 3
    assert len(client.get("/api/recommendations", headers=headers).get_json()["recommendations"]) == 6


def test_demo_never_replaces_a_real_account(client):
    from scripts.demo_account import EMAIL, USERNAME, create_demo, remove_user
    from app import db
    with client.application.app_context():
        for user in User.query.filter_by(username=USERNAME):
            remove_user(user)
        db.session.add(User(username=USERNAME, email="someone@example.com", password_hash="x"))
        db.session.commit()
        with pytest.raises(ValueError):
            create_demo()
        assert User.query.filter_by(username=USERNAME).one().email == "someone@example.com"
        remove_user(User.query.filter_by(username=USERNAME).one())
        db.session.commit()
