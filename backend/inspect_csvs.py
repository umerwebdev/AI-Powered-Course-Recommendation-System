import pandas as pd
import glob
import os

csv_files = glob.glob("../Course Data/*.csv")
print("Found CSV files:", csv_files)

for f in csv_files:
    try:
        df = pd.read_csv(f, nrows=5)
        print(f"\nFile: {os.path.basename(f)}")
        print(f"Columns: {list(df.columns)}")
        print(f"Shape: {df.shape}")
    except Exception as e:
        print(f"Error reading {f}: {e}")
