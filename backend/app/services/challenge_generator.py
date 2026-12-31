import os
import json
import re
import google.generativeai as genai
from ..models.course_challenge import CourseChallenge
from .. import db
import uuid

def normalize_topic(tags):
    if not tags:
        return 'general-programming'
    
    # Just take the first few tags and combine them, or simple logic
    # Make a deterministic string from tags
    if isinstance(tags, str):
        tags_list = [t.strip().lower() for t in tags.split(',')]
    else:
        tags_list = [t.strip().lower() for t in tags]
    
    valid_tags = [re.sub(r'[^a-z0-9]', '', t) for t in tags_list if t]
    if not valid_tags:
        return 'general-programming'
        
    return '-'.join(valid_tags[:3])

def generate_course_challenge(course_title, tags, platform, difficulty='medium'):
    topic_key = normalize_topic(tags)
    
    # Check if we already have it
    existing = CourseChallenge.query.filter_by(topic_key=topic_key).first()
    if existing:
        return existing

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise Exception("GEMINI_API_KEY not configured")

    genai.configure(api_key=api_key)
    
    # We ask for JSON response
    model = genai.GenerativeModel('gemini-1.5-flash', generation_config={"response_mime_type": "application/json"})
    
    prompt = f\"\"\"
    You are a senior software engineer creating a LeetCode-style coding challenge 
    for someone studying a course titled: "{course_title}".
    
    Core topics: {tags}
    
    Generate ONE professional coding challenge appropriate for this domain.
    The challenge must:
    - Be solvable in Python and JavaScript (and optionally Java/C++)
    - Have a clear function signature
    - Test real skills relevant to the course (not generic array sorting)
    - Be at {difficulty} level

    Return ONLY valid JSON with this exact structure (no markdown wrapper, just JSON):
    {{
      "title": "...",
      "description": "... (markdown, 200-300 words)",
      "examples": [{{"input": "...", "output": "...", "explanation": "..."}}],
      "constraints": ["1 <= n <= 1000", "..."],
      "entry_point": "functionName",
      "starter_python": "def functionName(...):\n    pass",
      "starter_javascript": "function functionName(...) {{\n    \n}}",
      "starter_java": "class Solution {{\n    public void functionName(...) {{\n        \n    }}\n}}",
      "starter_cpp": "class Solution {{\npublic:\n    void functionName(...) {{\n        \n    }}\n}};",
      "test_cases": [
        {{"input": [...], "expected": ..., "hidden": false}},
        {{"input": [...], "expected": ..., "hidden": true}}
      ]
    }}
    \"\"\"

    try:
        response = model.generate_content(prompt)
        content = response.text
        
        # In case the model wrapped it in markdown
        if content.startswith('`json'):
            content = content[7:-3]
        elif content.startswith('`'):
            content = content[3:-3]
            
        data = json.loads(content.strip())
        
        # Generate a slug
        slug = re.sub(r'[^a-z0-9]+', '-', data['title'].lower()).strip('-')
        
        # Ensure unique slug
        if CourseChallenge.query.filter_by(slug=slug).first():
            slug = f"{slug}-{str(uuid.uuid4())[:8]}"

        challenge = CourseChallenge(
            topic_key=topic_key,
            course_title=course_title,
            title=data['title'],
            slug=slug,
            difficulty=difficulty,
            description=data.get('description', ''),
            examples=json.dumps(data.get('examples', [])),
            constraints=json.dumps(data.get('constraints', [])),
            starter_python=data.get('starter_python', ''),
            starter_javascript=data.get('starter_javascript', ''),
            starter_java=data.get('starter_java', ''),
            starter_cpp=data.get('starter_cpp', ''),
            entry_point=data.get('entry_point', ''),
            test_cases=json.dumps(data.get('test_cases', []))
        )
        
        db.session.add(challenge)
        db.session.commit()
        
        return challenge
    except Exception as e:
        print("Error generating challenge:", e)
        # Fallback challenge
        fallback = CourseChallenge(
            topic_key=topic_key,
            course_title=course_title,
            title=f"Fundamentals of {course_title}",
            slug=f"fundamentals-{str(uuid.uuid4())[:8]}",
            difficulty=difficulty,
            description="Write a function that returns 'Hello World'. This is a fallback challenge.",
            examples=json.dumps([{"input": "[]", "output": "'Hello World'", "explanation": ""}]),
            constraints=json.dumps([]),
            starter_python="def solve():\n    return 'Hello World'",
            starter_javascript="function solve() {\n    return 'Hello World';\n}",
            starter_java="class Solution {\n    public String solve() {\n        return \"Hello World\";\n    }\n}",
            starter_cpp="#include <string>\nclass Solution {\npublic:\n    std::string solve() {\n        return \"Hello World\";\n    }\n};",
            entry_point="solve",
            test_cases=json.dumps([{"input": [], "expected": "Hello World", "hidden": False}])
        )
        db.session.add(fallback)
        db.session.commit()
        return fallback
