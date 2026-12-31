@echo off
echo.
echo ========================================
echo  Udemy Course Scraper - Quick Start
echo ========================================
echo.

if not exist udemy_courses.csv (
    echo No courses database found. Scraping courses...
    echo This will take approximately 1-2 hours.
    echo.
    python Udemy_scraper.py
) else (
    echo Courses database found!
    echo.
    echo Example searches:
    echo   Udemy_scraper.py angular
    echo   Udemy_scraper.py react
    echo   Udemy_scraper.py python
    echo.
    set /p search="Enter search term (or leave blank to scrape new data): "
    if not "!search!"=="" (
        python Udemy_scraper.py !search!
    ) else (
        echo Running full scrape...
        python Udemy_scraper.py
    )
)
echo.
pause
