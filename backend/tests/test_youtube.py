"""Finding courses on YouTube and searching the saved ones."""
import uuid

import pytest

from app.models.course import Course
from app.services import youtube_service as yt


def video(n, title, hours=2.0, views=1000):
    key = f"v{n}".ljust(11, "x")
    return {"url": f"https://www.youtube.com/watch?v={key}", "title": title, "hours": hours, "videos": None,
            "channel": "Test Channel", "views": views, "image": f"https://i.ytimg.com/vi/{key}/hqdefault.jpg", "about": "What you will learn"}


def playlist(n, title, videos=12):
    return {"url": f"https://www.youtube.com/playlist?list=PL{n}", "title": title, "hours": None, "videos": videos,
            "channel": "Test Channel", "views": None, "image": "", "about": ""}


@pytest.fixture()
def youtube(monkeypatch):
    """Answers every YouTube search from a list and records what was asked."""
    asked, answers = [], []

    def fetch(search, kind):
        asked.append((search, kind))
        return [a for a in answers if bool(a["videos"]) == (kind == "playlist")]
    monkeypatch.setattr(yt, "fetch", fetch)
    return asked, answers


def search(client, query, **extra):
    return client.post("/api/search", json={"query": query, "platforms": ["youtube"], **extra}).get_json()


def test_new_topic_is_found_saved_and_reused(client, youtube, monkeypatch):
    asked, answers = youtube
    tag = uuid.uuid4().hex[:8]
    answers += [video(f"{tag}a", "Beekeeping full course for beginners"), playlist(tag, "Complete beekeeping lessons")]
    first = search(client, "beekeeping")
    assert first["youtube"]["status"] == "live" and first["youtube"]["added"] == 2 and len(asked) == 2
    found = {c["title"]: c for c in first["results"]}
    assert found["Complete beekeeping lessons"]["videos"] == 12
    assert found["Complete beekeeping lessons"]["duration"] is None and found["Complete beekeeping lessons"]["views"] is None
    course = found["Beekeeping full course for beginners"]
    assert (course["difficulty"], course["duration"], course["views"], course["subject"]) == ("Beginner", 2.0, 1000, "")

    again = search(client, "Beekeeping")
    assert again["youtube"]["status"] == "saved" and len(asked) == 2
    assert [c["id"] for c in again["results"]] == [c["id"] for c in first["results"]]

    # Saved videos answer related searches even without internet
    def offline(search, kind):
        raise ConnectionError
    monkeypatch.setattr(yt, "fetch", offline)
    related = search(client, "keeping honey bees")
    assert related["youtube"]["status"] == "failed"
    assert course["id"] in {c["id"] for c in related["results"][:3]}
    # A cooking or bee course is not a programming course
    assert client.get(f"/api/courses/{course['id']}").get_json()["skills"] == []


def test_asking_for_more_goes_deeper(client, youtube):
    asked, _ = youtube
    assert search(client, "origami")["youtube"]["rounds"] == 1
    assert search(client, "origami", youtube_rounds=2)["youtube"]["rounds"] == 2
    assert len(asked) == 4 and len(set(asked)) == 4
    deepest = search(client, "origami", youtube_rounds=99)["youtube"]
    assert deepest["rounds"] == deepest["max_rounds"] == 3


def test_youtube_is_not_asked_for_other_platforms(client, youtube):
    data = client.post("/api/search", json={"query": "pottery", "platforms": ["udemy"]}).get_json()
    assert data["youtube"] is None and youtube[0] == []


def test_a_partly_failed_search_is_tried_again(client, monkeypatch):
    def half(search, kind):
        if kind == "playlist":
            raise ConnectionError
        return []
    monkeypatch.setattr(yt, "fetch", half)
    assert search(client, "falconry")["youtube"]["status"] == "live"
    assert search(client, "falconry")["youtube"]["status"] == "live"


def test_song_lessons_rank_below_courses(client, youtube):
    youtube[1].extend([video("sg1", "Golden Evening by The Strollers ukulele tutorial", 0.3, 9_000_000),
                       video("sg2", "Ukulele full course for beginners", 3.0, 50)])
    youtube[1].append(video("sg3", "The best of ukulele to listen to", 2.0, 9_000_000))
    youtube[1].append(video("sg4", "I turned ukulele into my FULL TIME job", 0.4, 9_000_000))
    titles = [c["title"] for c in search(client, "ukulele")["results"]]
    assert titles.index("Ukulele full course for beginners") < titles.index("I turned ukulele into my FULL TIME job")
    assert titles[0] == "Ukulele full course for beginners"
    assert titles.index("Ukulele full course for beginners") < titles.index("Golden Evening by The Strollers ukulele tutorial")


@pytest.mark.parametrize("text,hours", [("PT3H14M29S", 3.24), ("PT45M", 0.75), ("P1DT2H", 26), ("P0D", None), ("", None), (None, None)])
def test_length_is_never_guessed(text, hours):
    assert yt.parse_hours(text) == hours


@pytest.mark.parametrize("title,level", [
    ("Python for beginners", "Beginner"), ("Advanced SQL", "Advanced"), ("Excel from beginner to advanced", "All Levels"),
    ("Java zero to hero", "All Levels"), ("Premiere Pro tutorial", "All Levels")])
def test_level_comes_from_the_title(title, level):
    assert yt.level_from_title(title) == level


# ── The official API ─────────────────────────────────────────────────────────
class Answer:
    def __init__(self, data, status=200):
        self.data, self.status_code, self.ok = data, status, status < 400

    def json(self):
        return self.data


def refusal(reason, message="", status=403):
    return Answer({"error": {"message": message, "errors": [{"reason": reason}]}}, status)


@pytest.fixture()
def api(monkeypatch):
    """The real code with a pretend API. Set answers[resource]; requests are recorded in asked."""
    monkeypatch.undo()
    monkeypatch.setenv("YOUTUBE_API_KEY", "secret-test-key")
    asked, answers = [], {}

    def get(url, params, headers, timeout):
        resource = url.rsplit("/", 1)[1]
        asked.append((resource, url, params, headers))
        answer = answers[resource]
        return answer(params) if callable(answer) else answer
    monkeypatch.setattr(yt.requests, "get", get)
    return asked, answers


def item(key, title, length="PT2H", **extra):
    return {"id": key, "snippet": {"title": title, "channelTitle": "Someone", "description": "All about it",
                                   "thumbnails": {"high": {"url": f"https://i.ytimg.com/vi/{key}/hqdefault.jpg"}}},
            "contentDetails": {"duration": length}, "statistics": {"viewCount": "10"}, **extra}


def test_one_search_uses_the_official_api(api):
    asked, answers = api
    answers["search"] = Answer({"items": [{"id": {"videoId": k}} for k in ("aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc")]})
    answers["videos"] = Answer({"items": [item("aaaaaaaaaaa", "C# full course", "PT1H30M"), item("bbbbbbbbbbb", "A clip", "PT45S"),
                                          item("ccccccccccc", "Live now", "P0D", statistics={})]})
    found = yt.fetch("c# & .net", "video")
    assert [(c["title"], c["hours"], c["views"], c["about"]) for c in found] == [("C# full course", 1.5, 10, "All about it")]
    assert [a[0] for a in asked] == ["search", "videos"] and asked[0][2]["q"] == "c# & .net"
    assert all("secret-test-key" not in url + str(params) and headers["X-goog-api-key"] == "secret-test-key"
               for _, url, params, headers in asked)

    answers["search"] = Answer({"items": [{"id": {"playlistId": "PLx"}}]})
    answers["playlists"] = Answer({"items": [{**item("PLx", "C# lessons"), "contentDetails": {"itemCount": 28}}]})
    assert [(c["videos"], c["hours"], c["url"]) for c in yt.fetch("c#", "playlist")] == [(28, None, "https://www.youtube.com/playlist?list=PLx")]


@pytest.mark.parametrize("answer,status", [
    (refusal("quotaExceeded"), "limit"), (refusal("rateLimitExceeded", status=429), "limit"),
    (refusal("badRequest", "API key not valid. Please pass a valid API key.", 400), "bad_key"),
    (refusal("accessNotConfigured"), "bad_key"), (refusal("backendError", status=500), "failed")])
def test_problems_are_named_and_saved_courses_still_shown(client, api, answer, status):
    api[1]["search"] = answer
    data = search(client, "python")
    assert data["youtube"]["status"] == status and data["results"]
    assert "secret-test-key" not in str(data)


def test_without_a_key_nothing_is_asked(client, api, monkeypatch):
    monkeypatch.setenv("YOUTUBE_API_KEY", "")
    data = search(client, "javascript")
    assert data["youtube"]["status"] == "no_key" and data["results"] and api[0] == []


def test_saved_videos_are_renewed_or_removed(app, client, auth, api):
    from app import db
    from app.models.youtube import YouTubeDetails
    from app.routes.main import engine
    asked, answers = api
    tag = uuid.uuid4().hex[:8]
    keys = {name: f"{name}{tag}xx" for name in "abc"}  # a stays, b and c are gone from YouTube
    with app.app_context():
        # Everything else is up to date already
        for course in Course.query.filter_by(platform="youtube"):
            if not course.youtube:
                course.youtube = YouTubeDetails(vector=engine.encode([course.title])[0].tobytes())
            course.youtube.fetched_at = yt.datetime.utcnow()
        yt._save(engine, [{**video("x", f"Old title {name}"), "url": f"https://www.youtube.com/watch?v={key}"} for name, key in keys.items()])
        ids = {name: yt._course_id(f"https://www.youtube.com/watch?v={key}") for name, key in keys.items()}
        for i in ids.values():
            db.session.get(YouTubeDetails, i).fetched_at = yt.datetime.utcnow() - yt.timedelta(days=26)
        db.session.commit()
    assert client.post("/api/bookmarks", headers=auth[1], json={"course_id": ids["b"]}).status_code == 201

    answers["videos"] = lambda params: Answer({"items": [item(keys["a"], "New title", "PT3H")]})
    with app.app_context():
        assert yt.refresh_saved(engine) == {"renewed": 1, "removed": 1}
        assert len(asked) == 1  # one request for all of them
        renewed = db.session.get(Course, ids["a"])
        assert (renewed.title, renewed.duration, renewed.reviews) == ("New title", 3.0, 10)
        assert db.session.get(Course, ids["b"]) and not db.session.get(Course, ids["c"])  # b is saved by a learner
        assert yt.refresh_saved(engine) == {"renewed": 0, "removed": 0} and len(asked) == 1


def test_saving_the_key_keeps_other_settings(tmp_path):
    from scripts.youtube_key import save
    env = tmp_path / ".env"
    env.write_text("JWT_SECRET_KEY=abc\n# YOUTUBE_API_KEY=\n")
    save("first", env)
    save("second", env)
    assert env.read_text() == "JWT_SECRET_KEY=abc\nYOUTUBE_API_KEY=second\n"


def test_older_databases_get_the_new_column(app):
    from sqlalchemy import inspect, text
    from app import _add_missing_columns, db
    with app.app_context():
        db.session.execute(text("ALTER TABLE youtube_details DROP COLUMN fetched_at"))
        db.session.commit()
        for _ in range(2):  # the second time there is nothing to do
            _add_missing_columns()
        assert "fetched_at" in {c["name"] for c in inspect(db.engine).get_columns("youtube_details")}
