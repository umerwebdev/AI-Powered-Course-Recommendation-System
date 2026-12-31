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

csv_files = glob.glob("../Course Data/*.csv")
new_dfs = []

for f in csv_files:
    try:
        df = pd.read_csv(f)
        df['course_id'] = pd.to_numeric(df['course_id'], errors='coerce')
        df = df.dropna(subset=['course_id'])
        df['course_id'] = df['course_id'].astype(int)
        
        rating_col = 'rating' if 'rating' in df.columns else 'Rating'
        df[rating_col] = pd.to_numeric(df[rating_col], errors='coerce').fillna(0.0)
        
        mapped = pd.DataFrame()
        mapped['id'] = df['course_id']
        mapped['title'] = df['course_title']
        mapped['subject'] = df['subject'].apply(clean_subject)
        mapped['rating'] = df[rating_col]
        mapped['file'] = os.path.basename(f)
        
        new_dfs.append(mapped)
    except Exception as e:
        print(f"Error {f}: {e}")

all_df = pd.concat(new_dfs, ignore_index=True)
print("Total rows loaded:", all_df.shape[0])
print("Unique IDs:", all_df['id'].nunique())
print("\nUnique files and row counts:")
print(all_df['file'].value_counts())
