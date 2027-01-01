"""Finding courses on YouTube and searching the saved ones."""
import uuid

import pytest

from app.models.course import Course
from app.services import youtube_service as yt


def video(n, title, hours=2.0, views=1000):
    key = f"v{n}".ljust(11, "x")
    return {"url": f"https://www.youtube.com/watch?v={key}", "title": title, "hours": hours, "videos": None,
            "channel": "Test Channel", "views": views, "image": key}


def playlist(n, title, videos=12):
    return {"url": f"https://www.youtube.com/playlist?list=PL{n}", "title": title, "hours": None, "videos": videos,
            "channel": "Test Channel", "views": None, "image": "abcdefghijk"}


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
    assert first["youtube"]["status"] == "live" and first["youtube"]["added"] == 2 and len(asked) == 3
    found = {c["title"]: c for c in first["results"]}
    assert found["Complete beekeeping lessons"]["videos"] == 12
    assert found["Complete beekeeping lessons"]["duration"] is None and found["Complete beekeeping lessons"]["views"] is None
    course = found["Beekeeping full course for beginners"]
    assert (course["difficulty"], course["duration"], course["views"], course["subject"]) == ("Beginner", 2.0, 1000, "")

    again = search(client, "Beekeeping")
    assert again["youtube"]["status"] == "saved" and len(asked) == 3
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
    assert len(asked) == 6 and len(set(asked)) == 6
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
    titles = [c["title"] for c in search(client, "ukulele")["results"]]
    assert titles[0] == "Ukulele full course for beginners"
    assert titles.index("Ukulele full course for beginners") < titles.index("Golden Evening by The Strollers ukulele tutorial")


@pytest.mark.parametrize("text,hours", [("3:14:29", 3.24), ("45:00", 0.75), ("", None), ("LIVE", None), (None, None)])
def test_length_is_never_guessed(text, hours):
    assert yt.parse_hours(text) == hours


@pytest.mark.parametrize("text,views", [("219,032 views", 219032), ("1.2M views", 1_200_000), ("54K", 54_000), ("", None), ("No views", None)])
def test_views(text, views):
    assert yt.parse_views(text) == views


@pytest.mark.parametrize("title,level", [
    ("Python for beginners", "Beginner"), ("Advanced SQL", "Advanced"), ("Excel from beginner to advanced", "All Levels"),
    ("Java zero to hero", "All Levels"), ("Premiere Pro tutorial", "All Levels")])
def test_level_comes_from_the_title(title, level):
    assert yt.level_from_title(title) == level


def test_reading_youtube_entries():
    item = {"videoId": "abcdefghijk", "title": {"runs": [{"text": "C# full course"}]}, "lengthText": {"simpleText": "1:30:00"},
            "ownerText": {"runs": [{"text": "Someone"}]}, "viewCountText": {"simpleText": "10 views"}}
    assert yt.read_video(item)["hours"] == 1.5
    assert yt.read_video({**item, "lengthText": {"simpleText": "0:45"}}) is None  # a clip
    assert yt.read_video({**item, "lengthText": None}) is None  # a live stream
    entry = {"contentType": "LOCKUP_CONTENT_TYPE_PLAYLIST", "contentId": "PL1", "contentImage": {
        "url": "https://i.ytimg.com/vi/abcdefghijk/hq.jpg", "badge": {"text": "28 videos"}},
        "metadata": {"lockupMetadataViewModel": {"title": {"content": "C# lessons"}, "metadata": {"contentMetadataViewModel": {
            "metadataRows": [{"metadataParts": [{"text": {"content": "Someone"}}]}]}}}}}
    found = yt.read_playlist(entry)
    assert (found["videos"], found["channel"], found["image"]) == (28, "Someone", "abcdefghijk")


def test_symbols_reach_youtube_intact(monkeypatch):
    monkeypatch.undo()
    urls = []
    monkeypatch.setattr(yt, "get_videos", lambda url, *a: urls.append(url) or [])
    yt.fetch("c# & .net", "video")
    assert "c%23+%26+.net&sp=" in urls[0]
