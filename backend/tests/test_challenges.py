"""Every challenge must be solvable, and learners' code must stay in the sandbox."""
import json

import pytest

from app.services.code_runner import evaluate_solution
from scripts.seed_problems import PROBLEMS

PYTHON = {
    "two-sum": "def twoSum(n, t):\n    return next([j, i] for i in range(len(n)) for j in range(i) if n[i] + n[j] == t)",
    "valid-parentheses": "def isValid(s):\n    while any(p in s for p in ('()', '[]', '{}')):\n        s = s.replace('()', '').replace('[]', '').replace('{}', '')\n    return s == ''",
    "palindrome-number": "def isPalindrome(x):\n    return str(x) == str(x)[::-1]",
    "reverse-string": "def reverseString(s):\n    return s[::-1]",
    "fizz-buzz": "def fizzBuzz(n):\n    return ['Fizz' * (i % 3 == 0) + 'Buzz' * (i % 5 == 0) or str(i) for i in range(1, n + 1)]",
    "binary-search": "def search(nums, target):\n    return nums.index(target) if target in nums else -1",
    "maximum-subarray": "def maxSubArray(n):\n    return max(sum(n[i:j]) for i in range(len(n)) for j in range(i + 1, len(n) + 1))",
    "container-with-most-water": "def maxArea(h):\n    return max(min(h[i], h[j]) * (j - i) for i in range(len(h)) for j in range(i + 1, len(h)))",
    "longest-substring": "def lengthOfLongestSubstring(s):\n    return max((j - i for i in range(len(s)) for j in range(i + 1, len(s) + 1) if len(set(s[i:j])) == j - i), default=0)",
    "climbing-stairs": "def climbStairs(n):\n    a, b = 1, 1\n    for _ in range(n):\n        a, b = b, a + b\n    return a",
    "best-time-buy-sell-stock": "def maxProfit(p):\n    return max([0] + [p[j] - p[i] for i in range(len(p)) for j in range(i + 1, len(p))])",
    "merge-intervals": "def merge(v):\n    out = []\n    for a, b in sorted(v):\n        if out and a <= out[-1][1]:\n            out[-1][1] = max(out[-1][1], b)\n        else:\n            out.append([a, b])\n    return out",
    "valid-palindrome": "def isPalindrome(s):\n    t = [c.lower() for c in s if c.isalnum()]\n    return t == t[::-1]",
    "trapping-rain-water": "def trap(h):\n    return sum(min(max(h[:i + 1]), max(h[i:])) - h[i] for i in range(len(h)))",
    "3sum": "from itertools import combinations\ndef threeSum(n):\n    return [list(t) for t in {tuple(sorted(c)) for c in combinations(n, 3) if sum(c) == 0}]",
    "word-count": "def wordCount(text):\n    words = text.lower().split()\n    return {w: words.count(w) for w in words}",
    "group-totals": "def groupTotals(rows):\n    out = {}\n    for r in rows:\n        out[r['category']] = out.get(r['category'], 0) + r['amount']\n    return out",
    "moving-average": "def movingAverage(v, k):\n    return [sum(v[i:i + k]) / k for i in range(len(v) - k + 1)]",
    "slugify": "import re\ndef slugify(t):\n    return re.sub('[^a-z0-9]+', '-', t.lower()).strip('-')",
    "paginate": "def paginate(items, page, size):\n    return {'items': items[(page - 1) * size:page * size], 'pages': -(-len(items) // size)}",
    "parse-query-string": "def parseQuery(q):\n    out = {}\n    for part in q.lstrip('?').split('&'):\n        if part:\n            name, _, value = part.partition('=')\n            out[name] = value\n    return out",
    "flatten-object": "def flatten(d):\n    out = {}\n    for k, v in d.items():\n        if isinstance(v, dict):\n            out.update({f'{k}.{n}': x for n, x in flatten(v).items()})\n        else:\n            out[k] = v\n    return out",
    "match-route": "def matchRoute(pattern, path):\n    a, b = pattern.split('/'), path.split('/')\n    out = {}\n    if len(a) != len(b):\n        return None\n    for x, y in zip(a, b):\n        if x.startswith(':') and y:\n            out[x[1:]] = y\n        elif x != y:\n            return None\n    return out",
}
JAVASCRIPT = {
    "two-sum": "const twoSum = (n, t) => { for (let i = 0; i < n.length; i++) for (let j = 0; j < i; j++) if (n[i] + n[j] === t) return [i, j]; };",
    "word-count": "function wordCount(t) { const o = {}; for (const w of t.toLowerCase().split(' ').filter(Boolean)) o[w] = (o[w] || 0) + 1; return o; }",
    "group-totals": "function groupTotals(rows) { const o = {}; for (const r of rows) o[r.category] = (o[r.category] || 0) + r.amount; return o; }",
    "moving-average": "function movingAverage(v, k) { const o = []; for (let i = 0; i + k <= v.length; i++) o.push(v.slice(i, i + k).reduce((a, b) => a + b) / k); return o; }",
    "slugify": "function slugify(t) { return t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }",
    "paginate": "function paginate(items, page, size) { return { items: items.slice((page - 1) * size, page * size), pages: Math.ceil(items.length / size) }; }",
    "parse-query-string": "function parseQuery(q) { const o = {}; for (const p of q.replace(/^\\?/, '').split('&')) { if (!p) continue; const i = p.indexOf('='); if (i < 0) o[p] = ''; else o[p.slice(0, i)] = p.slice(i + 1); } return o; }",
    "flatten-object": "function flatten(d, pre = '') { const o = {}; for (const [k, v] of Object.entries(d)) { if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(o, flatten(v, pre + k + '.')); else o[pre + k] = v; } return o; }",
    "match-route": "function matchRoute(p, u) { const a = p.split('/'), b = u.split('/'), o = {}; if (a.length !== b.length) return null; for (let i = 0; i < a.length; i++) { if (a[i][0] === ':' && b[i]) o[a[i].slice(1)] = b[i]; else if (a[i] !== b[i]) return null; } return o; }",
}
BY_SLUG = {p["slug"]: p for p in PROBLEMS}
SOLUTIONS = [("python", s, c) for s, c in PYTHON.items()] + [("javascript", s, c) for s, c in JAVASCRIPT.items()]


def run(code, language="python", cases=None):
    return evaluate_solution(code, language, "f", cases or [{"input": [1], "expected": 1}])


def test_every_challenge_has_a_solution():
    assert PYTHON.keys() == BY_SLUG.keys()


@pytest.mark.parametrize("language,slug,code", SOLUTIONS, ids=[f"{l}-{s}" for l, s, _ in SOLUTIONS])
def test_challenge_is_solvable(language, slug, code):
    problem = BY_SLUG[slug]
    result = evaluate_solution(code, language, problem["entry_point"], problem["test_cases"])
    assert result["status"] == "Accepted", result
    starter = evaluate_solution(problem[f"starter_{language}"], language, problem["entry_point"], problem["test_cases"])
    assert starter["passed"] is False


def test_code_cannot_see_files_keys_or_network(monkeypatch):
    monkeypatch.setenv("JWT_SECRET_KEY", "do-not-leak")
    code = (f"import os, socket\ndef f(x):\n    found = [os.path.exists({__file__!r}), os.path.exists('/etc/passwd'),\n"
            "             'JWT_SECRET_KEY' in os.environ]\n"
            "    try:\n        socket.create_connection(('1.1.1.1', 53), 1)\n        found.append(True)\n"
            "    except OSError:\n        found.append(False)\n    return found")
    assert run(code)["results"][0]["actual"] == [False] * 4
    js = f"const f = () => [require('fs').existsSync({json.dumps(__file__)}), 'JWT_SECRET_KEY' in process.env];"
    assert run(js, "javascript")["results"][0]["actual"] == [False, False]


def test_runaway_code_is_stopped():
    assert run("def f(x):\n    while True: pass")["status"] == "Time Limit Exceeded"
    assert run("def f(x):\n    return len(bytearray(10**10))")["passed"] is False
    assert run("def f(x):\n    while True: print('x' * 10000)")["passed"] is False
    assert run("import os\nos._exit(0)")["status"] == "Runtime Error"


def test_hidden_cases_stay_hidden():
    cases = [{"input": [1], "expected": 1}, {"input": ["secret-input"], "expected": "secret-answer", "hidden": True}]
    for code in ("def f(x):\n    print(x)\n    return x", "def f(x):\n    raise ValueError(x)",
                 "import os\ndef f(x):\n    os.write(2, str(x).encode())\n    if x != 1: os._exit(1)"):
        result = run(code, cases=cases)
        assert result["passed"] is False and "secret" not in json.dumps(result)


def test_errors_help_the_learner():
    assert "line 2" in run("def f(x):\n    return x / 0")["results"][0]["error"]
    assert "SyntaxError" in run("def f(x)\n    return x")["error"]
    assert "was not found" in run("def g(x): return x")["error"]
    assert run("def f(x):\n    print('hi')\n    return True")["passed"] is False  # True is not 1
    assert run("def f(x):\n    print('hi')\n    return x")["stdout"] == "hi"


def test_missing_sandbox_refuses_to_run(monkeypatch):
    monkeypatch.setattr("app.services.code_runner.shutil.which", lambda name: None)
    assert run("def f(x): return x")["status"] == "Runner Unavailable"
