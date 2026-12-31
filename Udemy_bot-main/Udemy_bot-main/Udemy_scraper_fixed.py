"""
Udemy Course Scraper - Fetches free courses and saves to CSV
Focuses on web development courses with search functionality
Optimized for speed with concurrent requests
"""

import requests
import pandas as pd
import csv
import os
from bs4 import BeautifulSoup
from time import sleep, time
import threading
from datetime import datetime
from concurrent.futures import ThreadPoolExecutor, as_completed

### CONFIG ###
categories_list = [
    'development',
    'web-development',
    'programming-languages',
    'it-and-software',
    'mobile-development',
    'data-science',
    'databases',
    'software-engineering'
]

rating_stars = 3.5  # Minimum rating
rating_people = 50  # Minimum number of reviews
max_courses = 5000  # Target number of courses
max_workers = 5  # Concurrent threads
request_timeout = 8

#### END OF CONFIG ###

class UdemyCoursesScraper:
    def __init__(self):
        self.courses_data = []
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        })
        self.lock = threading.Lock()
        self.base_url = "https://www.udemyfreebies.com"
        self.failed_courses = 0

    def find_last_page(self, category):
        """Find the last page of a category"""
        try:
            url = f"{self.base_url}/course-category/{category}/"
            response = self.session.get(url, timeout=request_timeout)
            response.raise_for_status()
            
            soup = BeautifulSoup(response.content, 'lxml')
            pagination = soup.find("ul", {"class": "theme-pagination"})
            
            if pagination:
                pages = pagination.find_all("li")
                if len(pages) >= 2:
                    try:
                        lastpage = int(pages[-2].text) + 1
                        return min(lastpage, 20)  # Cap at 20 pages per category for speed
                    except:
                        return 2
            return 2
        except Exception as e:
            print(f"\n[ERROR] Error finding last page for {category}: {e}")
            return 1

    def get_course_details(self, udemy_url):
        """Fetch detailed course information from Udemy"""
        try:
            response = self.session.get(udemy_url, timeout=request_timeout)
            response.raise_for_status()
            soup = BeautifulSoup(response.content, 'lxml')
            
            # Get course rating
            try:
                rating = float(soup.find("span", {"data-purpose": "rating-number"}).text)
            except:
                rating = 0.0
            
            # Get number of reviews
            try:
                reviews_text = soup.find("div", {"data-purpose": "rating"}).text
                num_reviews = int(reviews_text.split("(")[1].split(" ")[0].replace(',', ''))
            except:
                num_reviews = 0
            
            # Get course title
            try:
                title = soup.find("h1", {"data-purpose": "safely-set-inner-html:page-title-headline"}).text
            except:
                title = "N/A"
            
            # Get course description
            try:
                description = soup.find("div", {"data-purpose": "safely-set-inner-html:course-headline"}).text
            except:
                description = "N/A"
            
            # Get instructor name
            try:
                instructor = soup.find("div", {"class": "instructor"}).find("a").text
            except:
                try:
                    instructor = soup.find("span", {"class": "instructor-name"}).text
                except:
                    instructor = "N/A"
            
            # Get thumbnail/image URL
            try:
                img_tag = soup.find("img", {"class": "course-card--header-image--fMxpY"})
                if not img_tag:
                    img_tag = soup.find("img", {"data-purpose": "course-image"})
                thumbnail = img_tag['src'] if img_tag else "N/A"
            except:
                thumbnail = "N/A"
            
            # Get course price (should be free with coupon)
            try:
                price = soup.find("span", {"class": "price-text--price-part--Tu6MH"}).text
            except:
                price = "Free"
            
            return {
                'title': title,
                'rating': rating,
                'reviews': num_reviews,
                'instructor': instructor,
                'description': description,
                'thumbnail_url': thumbnail,
                'price': price,
                'url': udemy_url
            }
        except Exception as e:
            return None

    def is_rate_valid(self, udemy_url):
        """Check if course meets rating criteria"""
        try:
            details = self.get_course_details(udemy_url)
            if details is None:
                return False
            
            return (details['rating'] >= rating_stars and 
                    details['reviews'] >= rating_people)
        except:
            return False

    def process_course_element(self, element):
        """Extract course link from element"""
        try:
            button = element.find("a", {"class": "button-icon"})
            if not button:
                return None
            
            # Check if not expired
            if "Expired" in button.text:
                return None
            
            link1 = button['href']
            
            # Follow the redirect to get actual Udemy link
            try:
                response = self.session.get(link1, timeout=request_timeout, allow_redirects=True)
                soup = BeautifulSoup(response.content, 'lxml')
                final_link = soup.find("a", {"class": "button-icon"})
                if final_link and 'href' in final_link.attrs:
                    return final_link['href']
            except:
                return link1
            
            return link1
        except Exception as e:
            return None

    def process_course_parallel(self, element, category):
        """Process course in parallel"""
        if len(self.courses_data) >= max_courses:
            return
        
        try:
            udemy_url = self.process_course_element(element)
            if udemy_url and udemy_url not in [c['url'] for c in self.courses_data]:
                if self.is_rate_valid(udemy_url):
                    details = self.get_course_details(udemy_url)
                    if details:
                        with self.lock:
                            if len(self.courses_data) < max_courses:
                                self.courses_data.append(details)
                                print(f'\r[OK] Scraped: {len(self.courses_data):,} courses', end='', flush=True)
        except Exception as e:
            with self.lock:
                self.failed_courses += 1

    def scrape_category_page(self, category, page):
        """Scrape a single page of a category"""
        try:
            url = f"{self.base_url}/course-category/{category}/{page}/" if page > 1 else f"{self.base_url}/course-category/{category}/"
            response = self.session.get(url, timeout=request_timeout)
            response.raise_for_status()
            
            soup = BeautifulSoup(response.content, 'lxml')
            course_elements = soup.find_all("div", {"class": "col-md-4 col-sm-6"})
            
            # Process elements with concurrent threads
            with ThreadPoolExecutor(max_workers=3) as executor:
                futures = []
                for element in course_elements:
                    if len(self.courses_data) >= max_courses:
                        break
                    futures.append(executor.submit(self.process_course_parallel, element, category))
                
                for future in as_completed(futures):
                    try:
                        future.result()
                    except:
                        pass
        
        except Exception as e:
            print(f"\n[ERROR] Error scraping {category} page {page}: {e}")

    def scrape_all_courses(self):
        """Scrape courses from all categories"""
        start_time = time()
        print("Starting course scraping...")
        print(f"Target: {max_courses:,} courses")
        print(f"Categories: {', '.join(categories_list)}\n")
        
        for category in categories_list:
            if len(self.courses_data) >= max_courses:
                break
            
            print(f"\nProcessing: {category}")
            try:
                last_page = self.find_last_page(category)
                print(f"   Found {last_page - 1} pages")
                
                for page in range(1, last_page):
                    if len(self.courses_data) >= max_courses:
                        break
                    
                    self.scrape_category_page(category, page)
                    sleep(0.2)  # Minimal delay between pages
            except Exception as e:
                print(f"   [ERROR] Category error: {e}")
        
        elapsed = time() - start_time
        print(f"\n\n[DONE] Completed in {elapsed:.1f} seconds")
        print(f"Total courses scraped: {len(self.courses_data):,}")
        print(f"Failed validations: {self.failed_courses}")

    def save_to_csv(self, filename="udemy_courses.csv"):
        """Save courses to CSV file"""
        if not self.courses_data:
            print("[ERROR] No courses to save!")
            return False
        
        try:
            df = pd.DataFrame(self.courses_data)
            # Reorder columns
            df = df[['title', 'rating', 'reviews', 'instructor', 'description', 'thumbnail_url', 'price', 'url']]
            df = df.sort_values('rating', ascending=False)
            df.to_csv(filename, index=False, encoding='utf-8')
            print(f"\n[DONE] Saved {len(df):,} courses to {filename}")
            
            print("\nSample courses:")
            print(df.head(3).to_string())
            
            return True
        except Exception as e:
            print(f"[ERROR] Error saving to CSV: {e}")
            return False

    def search_courses(self, keyword, filename="udemy_courses.csv"):
        """Search courses by keyword"""
        if not os.path.exists(filename):
            print(f"[ERROR] File {filename} not found. Run scraper first.")
            return []
        
        try:
            df = pd.read_csv(filename)
            keyword = keyword.lower()
            
            # Search in title and description
            results = df[
                (df['title'].str.lower().str.contains(keyword, na=False)) |
                (df['description'].str.lower().str.contains(keyword, na=False))
            ]
            
            return results.sort_values('rating', ascending=False)
        except Exception as e:
            print(f"[ERROR] Error searching: {e}")
            return []

    def print_search_results(self, results, limit=20):
        """Pretty print search results"""
        if len(results) == 0:
            print("[ERROR] No courses found matching your search.")
            return
        
        print(f"\nFound {len(results):,} courses:\n")
        print("-" * 120)
        
        for idx, (_, row) in enumerate(results.head(limit).iterrows(), 1):
            print(f"\n{idx}. {row['title']}")
            print(f"   Rating: {row['rating']}* ({int(row['reviews'])} reviews)")
            print(f"   Instructor: {row['instructor']}")
            print(f"   Price: {row['price']}")
            print(f"   Thumbnail: {row['thumbnail_url'][:80]}...")
            print(f"   Description: {row['description'][:80]}...")
            print(f"   Link: {row['url']}")
        
        if len(results) > limit:
            print(f"\nand {len(results) - limit:,} more courses")

def main():
    import sys
    
    scraper = UdemyCoursesScraper()
    
    if len(sys.argv) > 1:
        # Search mode
        search_term = " ".join(sys.argv[1:])
        print(f"Searching for: {search_term}\n")
        results = scraper.search_courses(search_term)
        scraper.print_search_results(results)
    else:
        # Scrape mode
        scraper.scrape_all_courses()
        scraper.save_to_csv()
        print("\n\nYou can now search for courses:")
        print("   python Udemy_scraper.py angular")
        print("   python Udemy_scraper.py react")
        print("   python Udemy_scraper.py python")
        print("   python Udemy_scraper.py machine learning")

if __name__ == "__main__":
    main()
