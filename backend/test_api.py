import requests

try:
    # Test 'both' model
    r = requests.post('http://localhost:5002/api/search', json={'query': 'python', 'model': 'both'})
    d = r.json()
    count = d.get('count', 0)
    results = d.get('results', [])
    print(f"Status: {r.status_code}")
    print(f"[BOTH] Total results: {count}")
    
    # Check unique thumbnails
    thumbnails = [c.get('thumbnail') for c in results]
    unique_thumbnails = set(thumbnails)
    print(f"Unique thumbnails: {len(unique_thumbnails)} out of {len(thumbnails)}")
    
    # Check price range
    prices = [c.get('price', 0) for c in results]
    print(f"Price range: min={min(prices)}, max={max(prices)}")
    
    # Check difficulty values
    diffs = set([c.get('difficulty', 'N/A') for c in results])
    print(f"Difficulty values: {diffs}")
    
    # Check duration values
    durs = [c.get('duration', 0) for c in results]
    print(f"Duration range: min={min(durs)}, max={max(durs)}")
    
    print("\nFirst result sample:")
    if results:
        r0 = results[0]
        for k in ['id', 'title', 'platform', 'price', 'rating', 'difficulty', 'duration', 'thumbnail', 'match']:
            print(f"  {k}: {r0.get(k)}")
            
except Exception as e:
    print(f"Error: {e}")
