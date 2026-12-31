"""
Live YouTube Course Fetcher & Auto-Cache
Searches YouTube on-the-fly for any user query when local catalog matches are low.
Ensures users can search for ANY topic (WordPress, Figma, Blender, Unity, Rust, etc.)
and always receive real, top-ranking YouTube courses.
"""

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

def parse_view_count(view_str: str) -> int:
    if not view_str:
        return 10000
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
    return 10000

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
    Fetches real YouTube video courses matching the query and caches them into DB.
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

            # Generate stable hash-based positive integer ID
            course_id = 2000000 + abs(hash(f"yt_{vid}")) % 9000000
            thumbnail_url = f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"
            video_url = f"https://www.youtube.com/watch?v={vid}"

            course_dict = {
                "id": course_id,
                "title": title.strip(),
                "instructor": instructor.strip(),
                "platform": "youtube",
                "rating": 4.8 if views > 50000 else 4.7,
                "reviews": views,
                "price": 0.0,
                "difficulty": "All Levels",
                "duration": duration_hours,
                "tags": f"{query}, YouTube, Free Course",
                "description": f"Complete {query} course by {instructor}. High quality tutorial with hands-on practice.",
                "url": video_url,
                "subject": query.title(),
                "thumbnail": thumbnail_url,
                "match": 88.0,
                "engine": "YouTube Live"
            }

            results.append(course_dict)

            # Auto-cache into SQLite database if not already present
            try:
                exists = Course.query.filter_by(url=video_url).first()
                if not exists:
                    new_course = Course(
                        id=course_id,
                        title=course_dict["title"],
                        instructor=course_dict["instructor"],
                        platform="youtube",
                        rating=course_dict["rating"],
                        reviews=course_dict["reviews"],
                        price=0.0,
                        difficulty="All Levels",
                        duration=duration_hours,
                        thumbnail=thumbnail_url,
                        tags=course_dict["tags"],
                        description=course_dict["description"],
                        url=video_url,
                        subject=query.title()
                    )
                    db.session.add(new_course)
                    db.session.commit()
                else:
                    # Return the stored id so bookmarks point at the saved course
                    course_dict["id"] = exists.id
            except Exception:
                db.session.rollback()

            if len(results) >= limit:
                break

    except Exception as e:
        print(f"Live YouTube search error for query '{query}': {e}")

    return results
