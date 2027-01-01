"""
Live YouTube Course Fetcher & Auto-Cache
Searches YouTube on-the-fly for any user query when local catalog matches are low.
Ensures users can search for ANY topic (WordPress, Figma, Blender, Unity, Rust, etc.)
and always receive real, top-ranking YouTube courses.
"""

import hashlib
import re
import scrapetube
from ..models.course import Course, db

def parse_duration_hours(length_str: str) -> float:
    if not length_str:
        return 1.0
    try:
        parts = [int(p) for p in length_str.split(":") if p.strip().isdigit()]
        if len(parts) == 3:
            return round(parts[0] + parts[1] / 60.0 + parts[2] / 3600.0, 2)
        elif len(parts) == 2:
            return round(parts[0] / 60.0 + parts[1] / 3600.0, 2)
        elif len(parts) == 1:
            return round(parts[0] / 3600.0, 2)
    except Exception:
        pass
    return 1.0

def parse_view_count(view_str: str) -> int | None:
    if not view_str:
        return None
    try:
        cleaned = view_str.lower().replace("views", "").replace(",", "").strip()
        if "m" in cleaned:
            matches = re.findall(r"[\d\.]+", cleaned)
            if matches:
                return int(float(matches[0]) * 1_000_000)
        elif "k" in cleaned:
            matches = re.findall(r"[\d\.]+", cleaned)
            if matches:
                return int(float(matches[0]) * 1_000)
        digits = re.findall(r"\d+", cleaned)
        if digits:
            return int("".join(digits))
    except Exception:
        pass
    return None

def get_text_from_node(node) -> str:
    if not node:
        return ""
    if isinstance(node, str):
        return node
    if isinstance(node, dict):
        if "simpleText" in node:
            return str(node["simpleText"])
        if "runs" in node and isinstance(node["runs"], list):
            return "".join([r.get("text", "") for r in node["runs"]])
    return ""

def live_fetch_youtube_courses(query: str, limit: int = 10):
    """
    Finds YouTube courses for a topic and stores new ones. Returns Course rows.
    """
    search_q = f"{query} full course tutorial"
    results = []

    try:
        videos = scrapetube.get_search(search_q, limit=limit + 5)
        for v in videos:
            vid = v.get("videoId")
            if not vid:
                continue

            title = get_text_from_node(v.get("title"))
            if not title or len(title.strip()) < 5:
                continue

            instructor = (
                get_text_from_node(v.get("ownerText"))
                or get_text_from_node(v.get("shortBylineText"))
                or "YouTube Instructor"
            )

            duration_str = get_text_from_node(v.get("lengthText"))
            duration_hours = parse_duration_hours(duration_str)
            if duration_hours < 0.2:  # skip short clips < 12 mins
                continue

            view_str = get_text_from_node(v.get("viewCountText")) or get_text_from_node(v.get("shortViewCountText"))
            views = parse_view_count(view_str)

            video_url = f"https://www.youtube.com/watch?v={vid}"
            course = Course.query.filter_by(url=video_url).first()
            if not course:
                # An id that is the same every time for the same video
                course_id = 2_000_000 + int(hashlib.sha256(vid.encode()).hexdigest(), 16) % 1_000_000_000
                course = Course(
                    id=course_id,
                    title=title.strip()[:200],
                    instructor=instructor.strip()[:100],
                    platform="youtube",
                    reviews=views,  # view count
                    price=0.0,
                    difficulty="All Levels",
                    duration=duration_hours,
                    thumbnail=f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg",
                    tags=f"{query}, YouTube, Free Course"[:500],
                    description=f"A free YouTube course by {instructor.strip()}.",
                    url=video_url,
                    subject=query.title()[:200],
                )
                db.session.add(course)
                db.session.commit()
            results.append(course)

            if len(results) >= limit:
                break

    except Exception as e:
        db.session.rollback()
        print(f"Live YouTube search error for query '{query}': {e}")

    return results
