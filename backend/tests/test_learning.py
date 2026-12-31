"""Course details, enrollment and progress."""


def _course_id(client):
    from app.models.course import Course
    with client.application.app_context():
        return Course.query.filter_by(platform="youtube").first().id


def test_course_page_data(client, auth):
    course_id = _course_id(client)
    data = client.get(f"/api/courses/{course_id}").get_json()
    assert data["course"]["id"] == course_id
    assert data["enrollment"] is None and data["bookmarked"] is False
    assert len(data["similar"]) == 4
    assert course_id not in [c["id"] for c in data["similar"]]
    assert client.get("/api/courses/999999999").status_code == 404


def test_enroll_progress_finish_and_leave(client, auth):
    _, headers = auth
    course_id = _course_id(client)
    url = f"/api/enrollments/{course_id}"

    assert client.post("/api/enrollments", json={"course_id": course_id}).status_code == 401
    assert client.patch(url, headers=headers, json={"progress": 10}).status_code == 404
    assert client.post("/api/enrollments", headers=headers, json={"course_id": course_id}).status_code == 201
    assert client.post("/api/enrollments", headers=headers, json={"course_id": course_id}).status_code == 200

    assert client.patch(url, headers=headers, json={"progress": 40}).get_json()["enrollment"]["status"] == "learning"
    for bad in (-1, 101, "50", 1.5, True, None):
        assert client.patch(url, headers=headers, json={"progress": bad}).status_code == 400
    assert client.patch(url, headers=headers, json={"progress": 100}).get_json()["enrollment"]["status"] == "finished"

    items = client.get("/api/enrollments", headers=headers).get_json()["enrollments"]
    assert [(i["course"]["id"], i["progress"]) for i in items] == [(course_id, 100)]
    assert client.get(f"/api/courses/{course_id}", headers=headers).get_json()["enrollment"]["progress"] == 100

    assert client.delete(url, headers=headers).status_code == 200
    assert client.get("/api/enrollments", headers=headers).get_json()["count"] == 0


def test_learners_cannot_see_each_others_courses(client, auth):
    _, headers = auth
    course_id = _course_id(client)
    client.post("/api/enrollments", headers=headers, json={"course_id": course_id})
    other = client.post("/api/auth/register", json={
        "username": "other_learner", "email": "other@example.com", "password": "passw0rd1"}).get_json()
    other_headers = {"Authorization": f"Bearer {other['access_token']}"}
    assert client.get("/api/enrollments", headers=other_headers).get_json()["count"] == 0


def test_stats_are_real(client):
    data = client.get("/api/stats").get_json()
    assert data["courses"] == sum(data["platforms"].values()) >= 4248
    assert data["challenges"] == 23


def test_broken_token_asks_for_sign_in(client):
    headers = {"Authorization": "Bearer x.y.z"}
    assert client.get("/api/auth/me", headers=headers).status_code == 401
