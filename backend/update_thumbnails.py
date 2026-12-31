import pandas as pd
import random

# Curated Unsplash photo IDs for each subject category
# These are real Unsplash photo IDs for specific topics
SUBJECT_IMAGES = {
    "Web Development": [
        "https://images.unsplash.com/photo-1547658719-da2b51169166?w=400&h=225&fit=crop",  # HTML/CSS code
        "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=400&h=225&fit=crop",  # Code on screen
        "https://images.unsplash.com/photo-1593720213428-28a5b9e94613?w=400&h=225&fit=crop",  # Web dev
        "https://images.unsplash.com/photo-1627398242454-45a1465c2479?w=400&h=225&fit=crop",  # JavaScript
        "https://images.unsplash.com/photo-1633356122102-3fe601e05bd2?w=400&h=225&fit=crop",  # React
        "https://images.unsplash.com/photo-1581276879432-15e50529f34b?w=400&h=225&fit=crop",  # Coding laptop
        "https://images.unsplash.com/photo-1517180102446-f3ece451e9d8?w=400&h=225&fit=crop",  # Code purple
        "https://images.unsplash.com/photo-1504639725590-34d0984388bd?w=400&h=225&fit=crop",  # Code screen
        "https://images.unsplash.com/photo-1587620962725-abab19836100?w=400&h=225&fit=crop",  # Coding
        "https://images.unsplash.com/photo-1542831371-29b0f74f9713?w=400&h=225&fit=crop",  # Code black
        "https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=400&h=225&fit=crop",  # Code orange
        "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=400&h=225&fit=crop",  # Laptop code
        "https://images.unsplash.com/photo-1516116216624-53e697fedbea?w=400&h=225&fit=crop",  # Python
        "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=400&h=225&fit=crop",  # Matrix
        "https://images.unsplash.com/photo-1515879218367-8466d910aaa4?w=400&h=225&fit=crop",  # Code green
        "https://images.unsplash.com/photo-1523437113738-bbd3cc89fb19?w=400&h=225&fit=crop",  # Terminal
        "https://images.unsplash.com/photo-1599507593499-a3f7d7d97667?w=400&h=225&fit=crop",  # Code editor
        "https://images.unsplash.com/photo-1531297484001-80022131f5a1?w=400&h=225&fit=crop",  # Dev setup
        "https://images.unsplash.com/photo-1525373698358-041e3a460346?w=400&h=225&fit=crop",  # Laptop dark
        "https://images.unsplash.com/photo-1537432376769-00f5c2f4c8d2?w=400&h=225&fit=crop",  # Code blue
    ],
    "Business Finance": [
        "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=400&h=225&fit=crop",  # Charts
        "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=400&h=225&fit=crop",  # Business meeting
        "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=400&h=225&fit=crop",  # Analytics
        "https://images.unsplash.com/photo-1579621970795-87facc2f976d?w=400&h=225&fit=crop",  # Finance graph
        "https://images.unsplash.com/photo-1560221328-12fe60f83ab8?w=400&h=225&fit=crop",  # Stock market
        "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=400&h=225&fit=crop",  # Business buildings
        "https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=400&h=225&fit=crop",  # Business suit
        "https://images.unsplash.com/photo-1553729459-efe14ef6055d?w=400&h=225&fit=crop",  # Finance laptop
        "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=400&h=225&fit=crop",  # Business meeting
        "https://images.unsplash.com/photo-1565514020179-026b92b84bb6?w=400&h=225&fit=crop",  # Finance
        "https://images.unsplash.com/photo-1635840420799-f75738b01053?w=400&h=225&fit=crop",  # Trading
        "https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=400&h=225&fit=crop",  # Charts
        "https://images.unsplash.com/photo-1559526324-593bc073d938?w=400&h=225&fit=crop",  # Business tech
        "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400&h=225&fit=crop",  # Data viz
        "https://images.unsplash.com/photo-1573164713988-8665fc963095?w=400&h=225&fit=crop",  # Digital finance
    ],
    "Graphic Design": [
        "https://images.unsplash.com/photo-1561070791-2526d30994b5?w=400&h=225&fit=crop",  # Design
        "https://images.unsplash.com/photo-1572044162444-ad60f128bdea?w=400&h=225&fit=crop",  # UI design
        "https://images.unsplash.com/photo-1558655146-9f40138edfeb?w=400&h=225&fit=crop",  # Graphic design
        "https://images.unsplash.com/photo-1636207543865-acf3ad382295?w=400&h=225&fit=crop",  # Design tools
        "https://images.unsplash.com/photo-1609921212029-bb5a28e60960?w=400&h=225&fit=crop",  # Typography
        "https://images.unsplash.com/photo-1512486130939-2c4f79935e4f?w=400&h=225&fit=crop",  # Color design
        "https://images.unsplash.com/photo-1626785774573-4b799315345d?w=400&h=225&fit=crop",  # Adobe
        "https://images.unsplash.com/photo-1634942537034-2531766767d1?w=400&h=225&fit=crop",  # Figma
        "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=225&fit=crop",  # Design workspace
        "https://images.unsplash.com/photo-1613909671501-f9678ffc1d33?w=400&h=225&fit=crop",  # UI/UX
    ],
    "Musical Instruments": [
        "https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=400&h=225&fit=crop",  # Piano
        "https://images.unsplash.com/photo-1510915361894-db8b60106cb1?w=400&h=225&fit=crop",  # Guitar
        "https://images.unsplash.com/photo-1507838153414-b4b713384a76?w=400&h=225&fit=crop",  # Music
        "https://images.unsplash.com/photo-1516924962500-2b4b3b99ea02?w=400&h=225&fit=crop",  # Drums
        "https://images.unsplash.com/photo-1520523839897-bd0b52f945a0?w=400&h=225&fit=crop",  # Violin
        "https://images.unsplash.com/photo-1465821185615-20b3c2fbf41b?w=400&h=225&fit=crop",  # Headphones
        "https://images.unsplash.com/photo-1486218119243-13301143773a?w=400&h=225&fit=crop",  # Studio
        "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=225&fit=crop",  # Guitar close
        "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400&h=225&fit=crop",  # Concert
        "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=400&h=225&fit=crop",  # Synthesizer
    ],
}

# Default tech images for any unlisted subjects
DEFAULT_IMAGES = SUBJECT_IMAGES["Web Development"]

def get_thumbnail(course_id, subject):
    subject = str(subject).strip()
    pool = SUBJECT_IMAGES.get(subject, DEFAULT_IMAGES)
    # Use course_id to deterministically pick from pool (same course always same image)
    idx = int(course_id) % len(pool)
    return pool[idx]

# Load CSV
df = pd.read_csv('ml/data/courses.csv')
print(f"Total rows: {len(df)}")
print(f"Subjects: {df['subject'].value_counts().to_dict()}")

# Update thumbnails
df['thumbnail'] = df.apply(lambda row: get_thumbnail(row['id'], row['subject']), axis=1)

# Save back
df.to_csv('ml/data/courses.csv', index=False)
print("Thumbnails updated with subject-relevant images!")
print("\nSample thumbnails:")
print(df[['id', 'subject', 'thumbnail']].head(8).to_string())
