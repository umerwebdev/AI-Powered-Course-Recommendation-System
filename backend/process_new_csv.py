import pandas as pd
import numpy as np
import os
import re
import hashlib

def process_udemy_csv(input_path='../Course Data/udemy_courses.csv', output_path='app/ml/data/courses.csv'):
    # Ensure the input file exists
    if not os.path.exists(input_path):
        # Check current directory if running from backend root
        input_path_fallback = 'Course Data/udemy_courses.csv'
        if os.path.exists(input_path_fallback):
            input_path = input_path_fallback
        elif os.path.exists('../' + input_path_fallback):
            input_path = '../' + input_path_fallback
        else:
            print(f"Error: Input file not found at {input_path}")
            return

    print(f"Loading raw data from {input_path}...")
    try:
        df = pd.read_csv(input_path)
    except Exception as e:
        print(f"Error reading CSV: {e}")
        return

    print(f"Loaded {len(df)} rows. Processing...")

    # Create new dataframe for the processed data
    processed_df = pd.DataFrame()

    # 1. ID
    processed_df['id'] = df['course_id']

    # 2. Title
    processed_df['title'] = df['course_title']

    # 3. Instructor (Not in dataset, set default)
    processed_df['instructor'] = 'Udemy Instructor'

    # 4. Platform
    processed_df['platform'] = 'udemy'

    # 5. Rating (Synthetic calculation based on subscribers and reviews)
    # Give a base rating, bump it up based on subscriber count and review ratio
    # This is purely synthetic since the dataset lacks real ratings
    def calculate_synthetic_rating(row):
        subs = row['num_subscribers']
        revs = row['num_reviews']
        
        # Base rating
        rating = 3.5
        
        # Boost based on engagement (reviews / subscribers)
        if subs > 0:
            engagement = revs / subs
            # Typical engagement is 1-5%. If higher, bump rating
            if engagement > 0.1: rating += 0.8
            elif engagement > 0.05: rating += 0.5
            elif engagement > 0.01: rating += 0.2
            
        # Boost based on sheer volume
        if subs > 10000: rating += 0.5
        elif subs > 1000: rating += 0.2
        
        # Add slight pseudo-random variation based on course_id to make it look organic
        # but deterministic
        variation = (row['course_id'] % 10) / 20.0  # 0.0 to 0.45
        
        final_rating = rating + variation
        return round(min(5.0, max(3.0, final_rating)), 1)
        
    processed_df['rating'] = df.apply(calculate_synthetic_rating, axis=1)

    # 6. Reviews
    processed_df['reviews'] = df['num_reviews']

    # 7. Price
    def parse_price(val):
        if pd.isna(val): return 0.0
        val_str = str(val).strip().lower()
        if val_str == 'free' or val_str == 'true': # Handle 'True' edge cases
            return 0.0
        # Extract digits
        match = re.search(r'[\d.]+', val_str)
        if match:
            return float(match.group())
        return 0.0
        
    processed_df['price'] = df['price'].apply(parse_price)

    # 8. Difficulty (Level)
    processed_df['difficulty'] = df['level'].fillna('All Levels')

    # 9. Duration
    def parse_duration(val):
        if pd.isna(val): return 0.0
        val_str = str(val).lower()
        
        if 'hour' in val_str:
            match = re.search(r'([\d.]+)', val_str)
            if match: return float(match.group(1))
        elif 'min' in val_str:
            match = re.search(r'([\d.]+)', val_str)
            if match: return round(float(match.group(1)) / 60.0, 2)
        elif 'question' in val_str:
            # It's a practice test
            return 0.0
            
        match = re.search(r'([\d.]+)', val_str)
        if match: return float(match.group(1))
        return 0.0
        
    processed_df['duration'] = df['content_duration'].apply(parse_duration)

    # 10. Tags (Use subject)
    processed_df['tags'] = df['subject'].fillna('General')

    # 11. Description (Synthesize from title and subject)
    processed_df['description'] = df.apply(lambda row: f"Learn {row['subject']} with this comprehensive course: {row['course_title']}. This course includes {row['num_lectures']} lectures.", axis=1)

    # 12. URL
    processed_df['url'] = df['url']

    # 13. Subject
    processed_df['subject'] = df['subject'].fillna('General')

    def generate_thumbnail(row):
        course_id = int(row['course_id']) if pd.notna(row['course_id']) else 0
        return f"https://picsum.photos/seed/{course_id}/400/225"

    processed_df['thumbnail'] = df.apply(generate_thumbnail, axis=1)

    # Ensure output directory exists
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    
    # Drop duplicates
    processed_df = processed_df.drop_duplicates(subset=['id'])
    
    # Save to CSV
    print(f"Saving processed data to {output_path}...")
    processed_df.to_csv(output_path, index=False)
    print("Done!")

if __name__ == "__main__":
    # Adjust paths based on where script is run from
    current_dir = os.getcwd()
    print(f"Current directory: {current_dir}")
    
    if current_dir.endswith('backend'):
        input_path = '../Course Data/udemy_courses.csv'
        output_path = 'ml/data/courses.csv'
    else:
        input_path = 'd:/FYP/Course Data/udemy_courses.csv'
        output_path = 'd:/FYP/backend/ml/data/courses.csv'
        
    process_udemy_csv(input_path, output_path)
