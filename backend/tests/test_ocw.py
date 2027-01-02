"""MIT OpenCourseWare in the catalogue."""
from app.models.course import Course
from app.services.skills import find_skills
from scripts.fetch_ocw import plain, read

COURSE = {
    "course_title": "Introduction to Algorithms", "license": "https://creativecommons.org/licenses/by-nc-sa/4.0/",
    "topics": [["Engineering", "Computer Science", "Algorithms and Data Structures"], ["Mathematics"]],
    "level": ["Undergraduate"], "instructors": [{"title": "Prof. A"}, {"title": "Dr. B"}], "year": "2020",
    "learning_resource_types": ["Lecture Videos"], "course_description": "**Sorting** and [trees](/x).\n{{< br >}}More.",
    "image_src": "/a.jpg", "course_image_metadata": {"license": "https://creativecommons.org/licenses/by-nc-sa/4.0/"},
}


def test_reading_a_course():
    row = read("6-006", COURSE)
    assert (row["instructor"], row["difficulty"], row["subject"]) == ("Prof. A, Dr. B", "Undergraduate", "Engineering")
    assert row["description"] == "Sorting and trees.\nMore." and row["tags"].endswith("Lecture Videos")
    assert row["thumbnail"] == "https://ocw.mit.edu/a.jpg"


def test_only_openly_licensed_material_is_used():
    assert read("x", {**COURSE, "license": "https://en.wikipedia.org/wiki/All_rights_reserved"}) is None
    other = {"license": "https://en.wikipedia.org/wiki/All_rights_reserved"}
    assert read("x", {**COURSE, "course_image_metadata": other})["thumbnail"] == ""


def test_plain_text():
    assert plain('Java{{< sup "®" >}} &amp; more') == "Java® & more"


def test_skills_follow_the_topics():
    assert find_skills("Introduction to Algorithms", "Engineering, Computer Science", "Engineering", "ocw")[0] == "algorithms"
    assert find_skills("Vector Calculus", "Mathematics, Calculus", "Mathematics", "ocw") == []
    assert find_skills("Structural Design", "Engineering, Civil Engineering", "Engineering", "ocw") == []


def test_searching_opencourseware(client):
    data = client.post("/api/search", json={"query": "linear algebra", "platforms": ["ocw"]}).get_json()
    assert data["youtube"] is None and "Linear Algebra" in data["results"][0]["title"]
    for course in data["results"]:
        assert course["platform"] == "ocw" and course["price"] == 0
        assert course["duration"] is course["reviews"] is course["views"] is None and course["thumbnail"]
    nothing = client.post("/api/compare", json={"query": "physics", "platform_a": "ocw", "platform_b": "udemy"})
    assert nothing.status_code == 200


def test_existing_databases_receive_new_catalogue_courses(app):
    from app import db
    from app.services.recommendation import sync_db_with_csv
    with app.app_context():
        total = Course.query.count()
        db.session.delete(Course.query.filter_by(platform="ocw").first())
        db.session.commit()
        sync_db_with_csv()
        sync_db_with_csv()
        assert Course.query.count() == total
