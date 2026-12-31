import pandas as pd
import glob
import os

def clean_subject(subj):
    if pd.isna(subj):
        return ""
    subj_str = str(subj).strip()
    if subj_str.lower().startswith("subject:"):
        return subj_str[len("subject:"):].strip()
    return subj_str

def process_and_merge():
    # 1. Load existing courses if any
    existing_path = 'ml/data/courses.csv'
    existing_df = None
    if os.path.exists(existing_path):
        try:
            existing_df = pd.read_csv(existing_path)
            print(f"Loaded existing courses: {existing_df.shape[0]} rows")
        except Exception as e:
            print(f"Error loading existing courses: {e}")

    # 2. Load and process new CSV files
    new_dfs = []
    csv_files = glob.glob("../Course Data/*.csv")
    print(f"Found {len(csv_files)} new CSV files to process.")

    # A helper to map unsplash photos based on subject to make it look beautiful
    subject_photos = {
        'web development': 'https://images.unsplash.com/photo-1547658719-da2b51169166?w=400&h=225&fit=crop',
        'design': 'https://images.unsplash.com/photo-1561070791-26c113006238?w=400&h=225&fit=crop',
        'business': 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400&h=225&fit=crop',
        'music': 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&h=225&fit=crop',
        'business finance': 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400&h=225&fit=crop',
    }
    default_photo = 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400&h=225&fit=crop'

    for f in csv_files:
        try:
            df = pd.read_csv(f)
            print(f"Processing {os.path.basename(f)}: {df.shape[0]} rows")
            
            # Drop rows where critical fields are missing or not parseable
            df['course_id'] = pd.to_numeric(df['course_id'], errors='coerce')
            df = df.dropna(subset=['course_id'])
            df['course_id'] = df['course_id'].astype(int)
            
            # Map rating/Rating
            rating_col = 'rating' if 'rating' in df.columns else 'Rating'
            df[rating_col] = pd.to_numeric(df[rating_col], errors='coerce').fillna(0.0)
            
            df['num_reviews'] = pd.to_numeric(df['num_reviews'], errors='coerce').fillna(0).astype(int)
            df['price'] = pd.to_numeric(df['price'], errors='coerce').fillna(0.0)
            df['content_duration'] = pd.to_numeric(df['content_duration'], errors='coerce').fillna(0.0)
            
            # Clean and map
            mapped = pd.DataFrame()
            mapped['id'] = df['course_id']
            mapped['title'] = df['course_title'].fillna("Untitled Course")
            mapped['instructor'] = "Udemy Instructor"
            mapped['platform'] = "udemy"
            mapped['rating'] = df[rating_col]
            
            # Scale rating to 5.0 if max rating is <= 1.0
            max_rating = df[rating_col].max()
            if max_rating <= 1.0 and max_rating > 0:
                print(f"  Note: Scaling ratings in {os.path.basename(f)} by 5.0 (max rating was {max_rating})")
                mapped['rating'] = (mapped['rating'] * 5.0).round(2)
            else:
                mapped['rating'] = mapped['rating'].round(2)

            mapped['reviews'] = df['num_reviews']
            mapped['price'] = df['price'].round(2)
            mapped['difficulty'] = df['level'].fillna("All Levels")
            mapped['duration'] = df['content_duration'].round().astype(int)
            
            # Subject tags
            subjects_cleaned = df['subject'].apply(clean_subject)
            mapped['tags'] = subjects_cleaned
            
            # Thumbnail selection based on subject
            mapped['thumbnail'] = subjects_cleaned.apply(
                lambda s: subject_photos.get(str(s).lower(), default_photo)
            )
            
            # Construct a description
            descriptions = []
            for _, r in df.iterrows():
                subj = clean_subject(r['subject'])
                title = r['course_title'] if not pd.isna(r['course_title']) else "Untitled Course"
                lvl = r['level'] if not pd.isna(r['level']) else "All Levels"
                lectures = int(r['num_lectures']) if not pd.isna(r['num_lectures']) else 0
                dur = r['content_duration'] if not pd.isna(r['content_duration']) else 0
                descriptions.append(f"Learn {title} on Udemy. This {lvl} course covers {subj} with {lectures} lectures over {dur} hours.")
            mapped['description'] = descriptions
            
            new_dfs.append(mapped)
        except Exception as e:
            print(f"Error processing file {f}: {e}")

    if not new_dfs:
        print("No new data processed.")
        return

    # Combine all new dataframes
    all_new_df = pd.concat(new_dfs, ignore_index=True)
    print(f"Total new courses loaded: {all_new_df.shape[0]}")

    # Combine with existing if any
    if existing_df is not None:
        combined_df = pd.concat([existing_df, all_new_df], ignore_index=True)
    else:
        combined_df = all_new_df

    # Drop duplicates by ID (keep first, or keep new)
    initial_len = combined_df.shape[0]
    combined_df = combined_df.drop_duplicates(subset=['id'], keep='first')
    final_len = combined_df.shape[0]
    print(f"Dropped {initial_len - final_len} duplicates. Final unique courses: {final_len}")

    # Ensure output dir exists
    os.makedirs(os.path.dirname(existing_path), exist_ok=True)
    
    # Save back to ml/data/courses.csv
    combined_df.to_csv(existing_path, index=False)
    print(f"Successfully saved {final_len} courses to {existing_path}")

if __name__ == "__main__":
    process_and_merge()
