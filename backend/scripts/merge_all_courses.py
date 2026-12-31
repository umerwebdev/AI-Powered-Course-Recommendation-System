"""
Course Dataset Merger
Merges Udemy, YouTube, and Coursera course datasets into a single unified
backend/ml/data/courses.csv file for the database and recommendation engine.
"""

import os
import pandas as pd

REQUIRED_COLUMNS = [
    "id", "title", "instructor", "platform", "rating", "reviews",
    "price", "difficulty", "duration", "tags", "description",
    "url", "subject", "thumbnail"
]

def clean_and_normalize(df: pd.DataFrame, platform_name: str, id_base: int) -> pd.DataFrame:
    df = df.copy()

    # Ensure all required columns exist
    for col in REQUIRED_COLUMNS:
        if col not in df.columns:
            df[col] = ""

    df["platform"] = platform_name
    df["title"] = df["title"].fillna("Untitled Course").astype(str).str.strip()
    df["instructor"] = df["instructor"].fillna(f"{platform_name.title()} Instructor").astype(str).str.strip()
    df["rating"] = pd.to_numeric(df["rating"], errors="coerce").fillna(4.5).clip(0.0, 5.0)
    df["reviews"] = pd.to_numeric(df["reviews"], errors="coerce").fillna(100).astype(int)
    df["price"] = pd.to_numeric(df["price"], errors="coerce").fillna(0.0)
    df["difficulty"] = df["difficulty"].fillna("All Levels").astype(str)
    df["duration"] = pd.to_numeric(df["duration"], errors="coerce").fillna(1.0)
    df["tags"] = df["tags"].fillna(platform_name).astype(str)
    df["description"] = df["description"].fillna("").astype(str)
    df["url"] = df["url"].fillna("").astype(str)
    df["subject"] = df["subject"].fillna("Computer Science").astype(str)
    df["thumbnail"] = df["thumbnail"].fillna("").astype(str)

    # Assign clean, non-colliding integer IDs
    df["id"] = pd.to_numeric(df["id"], errors="coerce")
    null_ids = df["id"].isna() | (df["id"] <= 0)
    df.loc[null_ids, "id"] = [id_base + i for i in range(null_ids.sum())]
    df["id"] = df["id"].astype(int)

    # Drop exact duplicate titles
    df = df.drop_duplicates(subset=["title", "platform"])

    return df[REQUIRED_COLUMNS]

def merge_all(
    udemy_path="ml/data/courses.csv",
    youtube_path="ml/data/youtube_courses.csv",
    coursera_path="ml/data/coursera_courses.csv",
    output_path="ml/data/courses.csv"
):
    print("=== Merging All Multi-Platform Courses ===")
    frames = []

    # 1. Udemy
    if os.path.exists(udemy_path):
        try:
            udemy_df = pd.read_csv(udemy_path)
            # Filter to existing udemy courses if it was already mixed
            if "platform" in udemy_df.columns:
                udemy_df = udemy_df[udemy_df["platform"].str.lower() == "udemy"]
            udemy_clean = clean_and_normalize(udemy_df, "udemy", 1000000)
            frames.append(udemy_clean)
            print(f"Loaded Udemy: {len(udemy_clean)} courses")
        except Exception as e:
            print(f"Warning loading Udemy: {e}")

    # 2. YouTube
    if os.path.exists(youtube_path):
        try:
            yt_df = pd.read_csv(youtube_path)
            yt_clean = clean_and_normalize(yt_df, "youtube", 2000000)
            frames.append(yt_clean)
            print(f"Loaded YouTube: {len(yt_clean)} courses")
        except Exception as e:
            print(f"Warning loading YouTube: {e}")
    else:
        print("YouTube courses file not found. Run fetch_youtube.py first.")

    # 3. Coursera
    if os.path.exists(coursera_path):
        try:
            coursera_df = pd.read_csv(coursera_path)
            coursera_clean = clean_and_normalize(coursera_df, "coursera", 3000000)
            frames.append(coursera_clean)
            print(f"Loaded Coursera: {len(coursera_clean)} courses")
        except Exception as e:
            print(f"Warning loading Coursera: {e}")
    else:
        print("Coursera courses file not found. Run fetch_coursera.py first.")

    if not frames:
        print("Error: No course data found to merge!")
        return

    merged = pd.concat(frames, ignore_index=True)
    # Ensure IDs are 100% unique across all platforms
    merged["id"] = range(1, len(merged) + 1)

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    merged.to_csv(output_path, index=False, encoding="utf-8")

    print("\n--- Merge Summary ---")
    counts = merged["platform"].value_counts()
    for plat, count in counts.items():
        print(f"  • {plat.upper()}: {count} courses")
    print(f"  Total Unified Catalog: {len(merged)} courses")
    print(f"Saved to: {output_path}")

if __name__ == "__main__":
    merge_all()
