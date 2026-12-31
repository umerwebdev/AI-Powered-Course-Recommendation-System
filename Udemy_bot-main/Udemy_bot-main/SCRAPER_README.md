# Udemy Course Scraper - Web Development

An improved tool to scrape and search free Udemy courses, with focus on web development.

## Features
✅ Scrapes ~5000+ free Udemy courses  
✅ Filters by rating (4.0+ stars, 100+ reviews)  
✅ Saves to CSV for easy analysis  
✅ Search functionality - find courses by keyword  
✅ Web development focused categories  
✅ No Udemy account needed (just reads public data)

## Installation

All requirements are installed. You just need Python 3.7+.

## Usage

### 1. Scrape Courses (One-time setup - takes 1-2 hours)
```bash
python Udemy_scraper.py
```
This will:
- Fetch courses from web development categories
- Validate ratings and reviews
- Save everything to `udemy_courses.csv`

### 2. Search for Courses (Fast)
Once you have the CSV file, search anytime:

```bash
# Search for Angular courses
python Udemy_scraper.py angular

# Search for React courses
python Udemy_scraper.py react

# Search for Python courses
python Udemy_scraper.py python

# Multi-word search
python Udemy_scraper.py responsive web design
```

## Output
The `udemy_courses.csv` file contains:
- Course title
- Rating (0-5 stars)
- Number of reviews
- Instructor name
- Course description
- Price
- Thumbnail/Image URL
- Course URL

## Configurable Settings
Edit these in `Udemy_scraper.py`:
```python
categories_list = [
    'development',
    'web-development',
    'programming-languages'
]

rating_stars = 4.0      # Minimum rating
rating_people = 100     # Minimum number of reviews
max_courses = 5000      # Target number of courses
```

## Categories Available
- development
- web-development
- programming-languages
- it-and-software
- mobile-development
- design
- business

## Notes
- First run may take 1-2 hours to scrape all courses
- Subsequent searches are instant (reading from CSV)
- The scraper respects rate limits
- All courses listed are 100% free with valid coupons

## Troubleshooting
- If you get connection errors, the site may be temporarily down. Try again later.
- Some course links may expire - the scraper filters these out.
- Results are sorted by rating (highest first)

---
**Original Project**: Udemy Bot Auto-Enroller  
**Modified For**: Course Research & Search