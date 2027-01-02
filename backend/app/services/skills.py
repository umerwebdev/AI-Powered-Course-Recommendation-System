"""The shared list of skills that connects courses, challenges and tests.

A course's skills are found from its title, then its tags, then its subject.
"""
import re
from functools import lru_cache

# slug: (name, words that identify it). More specific skills come first.
SKILLS = {
    'django':             ('Django and Flask', r'django|flask'),
    'nodejs':             ('Node.js', r'node\.?\s?js|\bnode\b|express(?:\.?js)?(?= |$)(?!.*adobe)|\bmean stack|\bmern'),
    'react':              ('React', r'react(?:\.?js| native)?\b|next\.?js|redux'),
    'wordpress':          ('WordPress', r'wordpress|woocommerce|elementor'),
    'shopify':            ('Shopify and online stores', r'shopify|e-?commerce|dropship\w*'),
    'php':                ('PHP', r'\bphp\b|laravel|codeigniter|symfony'),
    'machine-learning':   ('Machine learning', r'machine learning|deep learning|neural net\w*|tensorflow|pytorch|\bnlp\b|artificial intelligence|\bai\b(?!.*illustrator)|\bllms?\b|generative|reinforcement'),
    'data-science':       ('Data science', r'data scien\w*|data analy\w*|big data|\bdata (?:visuali|warehous|engineer)\w*|pandas|statistic\w*|hadoop|spark|tableau|power ?bi'),
    'algorithms':         ('Algorithms and data structures', r'algorithm\w*|data structures?|leetcode|\bdsa\b|coding interview'),
    'databases':          ('Databases and SQL', r'\bsql\b|mysql|postgres\w*|mongo ?db|databases?|oracle|firebase'),
    'cybersecurity':      ('Cybersecurity', r'cyber ?security|hack\w*|penetration|security|cryptograph\w*|malware'),
    'devops':             ('Cloud and DevOps', r'devops|docker|kubernetes|\baws\b|azure|google cloud|\bgcp\b|cloud|terraform|jenkins|linux'),
    'git':                ('Git and GitHub', r'\bgit\b|github|version control'),
    'mobile':             ('Mobile apps', r'flutter|\bdart\b|android|\bios\b|swift|kotlin|mobile app\w*|\bionic\b'),
    'cpp':                ('C and C++', r'c\+\+|\bcpp\b|\bc programming|\bc language'),
    'java':               ('Java', r'\bjava\b|spring boot'),
    'go':                 ('Go', r'\bgolang\b|\bgo (?:programming|language|tutorial|course)|\bgo\b(?=.*golang)'),
    'javascript':         ('JavaScript', r'javascript|\bjs\b|typescript|jquery|\bajax\b|angular(?:js)?|\bvue|\bjson\b|ember|\bd3'),
    'python':             ('Python', r'python'),
    'html-css':           ('HTML and CSS', r'html\w*|\bcss\w*|bootstrap|\bsass\b|\bflexbox|landing pages?|responsive'),
    'photoshop':          ('Photoshop', r'photoshop|photo edit\w*|retouch\w*'),
    'illustrator':        ('Illustrator', r'illustrator|vector'),
    'blender':            ('Blender and 3D', r'blender|\b3d\b|\bmaya\b|zbrush|cinema 4d'),
    'ui-ux':              ('UI and UX design', r'\bui\b|\bux\b|figma|user experience|user interface|sketch app|wirefram\w*|adobe xd'),
    'guitar':             ('Guitar', r'guitar\w*|ukulele|fingerstyle|fingerpick\w*'),
    'piano':              ('Piano and keyboard', r'piano|keyboard|pianist'),
    'music':              ('Music basics', r'music\w*|drum\w*|violin|harmonica|flute|saxophone|\bbass\b|chords?|rhythm|singing'),
    'trading':            ('Trading', r'trad(?:e|er|ers|ing)\b|forex|options\b|day ?trad\w*|candlestick\w*|technical analysis|binary|futures|swing'),
    'accounting':         ('Accounting', r'account(?:ing|ant|ants|s)\b|bookkeep\w*|quickbooks|financial statements?|\btax(?:es)?\b|\bcpa\b|\bxero\b|balance sheet|\bpayroll'),
    'finance':            ('Finance and investing', r'financ\w*|invest\w*|stocks?\b|bonds?\b|valuation|bank\w*|\bcfa\b|money|credit|budget\w*|real estate|bitcoin|crypto\w*|economic\w*'),
    'business':           ('Business and management', r'business|manage\w*|marketing|leadership|entrepreneur\w*|startup|strategy|negotiat\w*'),
    'graphic-design':     ('Graphic design', r'graphic\w*|logo\w*|indesign|typograph\w*|design\w*|\bcanva\b|poster|drawing|colou?r'),
    'web-development':    ('Web development', r'web\w*|full[- ]?stack|front[- ]?end|back[- ]?end|\bapis?\b'),
    'programming':        ('Programming basics', r'programming|software|coding|comput\w*|c#|\.net|developer'),
}
_PATTERNS = {slug: re.compile(words, re.I) for slug, (_, words) in SKILLS.items()}

# Used when the title and tags say nothing more specific
SUBJECTS = {
    'web development': 'web-development', 'business finance': 'finance', 'musical instruments': 'music',
    'graphic design': 'graphic-design', 'computer science': 'programming',
}

# The Udemy subject rules out matches from other fields, such as "bass" in a finance title
_MUSIC = {'guitar', 'piano', 'music'}
_MONEY = {'trading', 'accounting', 'finance', 'business'}
_DESIGN = {'photoshop', 'illustrator', 'blender', 'ui-ux', 'graphic-design', 'html-css', 'wordpress'}
_ALLOWED = {
    'musical instruments': _MUSIC,
    'graphic design': _DESIGN,
    'business finance': _MONEY | {'data-science', 'machine-learning', 'python', 'databases', 'shopify'},
    'web development': set(SKILLS) - _MUSIC - _MONEY - {'photoshop', 'illustrator', 'blender', 'graphic-design'},
}

# MIT's topics decide which fields a title can belong to, so that "vector calculus" is not Illustrator
_OCW_FIELDS = {
    'computer science': set(SKILLS) - _MUSIC - _MONEY - {'photoshop', 'illustrator', 'graphic-design', 'wordpress', 'shopify'},
    'probability and statistics': {'data-science', 'machine-learning'},
    'information technology': {'databases', 'cybersecurity', 'data-science', 'programming', 'business'},
    'economics': {'finance', 'data-science'},
    'business': {'accounting', 'finance', 'business', 'data-science'},
    'music': _MUSIC,
    'graphic design': {'graphic-design', 'ui-ux'},
}

# Skills tested by writing code. The editor runs Python and JavaScript, so only skills that
# use those languages belong here. Every other skill has a quiz.
CODE_TESTS = {
    'python':     (['word-count', 'group-totals'], ['flatten-object', 'moving-average']),
    'javascript': (['slugify', 'word-count'], ['parse-query-string', 'flatten-object']),
    'nodejs':     (['paginate', 'parse-query-string'], ['match-route', 'parse-query-string']),
    'django':     (['slugify', 'paginate'], ['match-route', 'group-totals']),
    'algorithms': (['two-sum', 'valid-parentheses'], ['longest-substring', 'merge-intervals']),
}

# The language a coding test must be solved in. Any language counts for the other skills.
TEST_LANGUAGE = {'python': 'python', 'django': 'python', 'javascript': 'javascript', 'nodejs': 'javascript'}

# Skills practised by a challenge, by its tags
_TAG_SKILLS = {'web': ['javascript', 'nodejs', 'django', 'web-development'], 'data': ['python', 'data-science'],
               'text': ['python', 'javascript']}


def skill_name(slug):
    return SKILLS[slug][0]


def skill_dicts(slugs):
    return [{'slug': s, 'name': skill_name(s)} for s in slugs]


@lru_cache(maxsize=None)
def find_skills(title, tags='', subject='', platform=''):
    """Skill slugs for a course, main one first. Empty if its topic is unclear."""
    subject = (subject or '').lower()
    allowed = _ALLOWED.get(subject, SKILLS)
    if platform == 'ocw':
        allowed = set().union(*(_OCW_FIELDS.get(t, ()) for t in (tags or '').lower().split(', ')))
    # Platform labels are not topics, and the subject is only a fallback
    noise = {'youtube', 'coursera', 'free course', 'university certified', 'business', subject}
    tag_text = ' , '.join(t for t in (tags or '').lower().split(', ') if t not in noise)

    in_title = [(m.start(), s) for s, p in _PATTERNS.items() if s in allowed and (m := p.search(title or ''))]
    broad = {'web-development', 'programming', 'business', 'graphic-design', 'music', 'finance'}
    in_title.sort(key=lambda item: (item[1] in broad, item[0]))
    found = [s for _, s in in_title]
    if platform in ('coursera', 'ocw'):  # their tags are wrong or too broad
        return found[:4]
    found += [s for s, p in _PATTERNS.items() if s in allowed and s not in found and p.search(tag_text)]
    if not found:
        found = [SUBJECTS[subject]] if subject in SUBJECTS else [s for s, p in _PATTERNS.items() if p.search(subject)][:1]
    return found[:4]


def course_skills(course):
    return find_skills(course.title, course.tags, course.subject, course.platform)


def problem_skills(problem):
    """Skill slugs practised by a coding challenge."""
    skills = []
    for tag in (problem.tags or '').lower().split(','):
        skills += [s for s in _TAG_SKILLS.get(tag.strip(), []) if s not in skills]
    return skills or ['algorithms', 'python', 'javascript']


def code_test_slugs(skill, difficulty):
    """The two challenges that make up a coding test, or None if the skill has a quiz."""
    if skill not in CODE_TESTS:
        return None
    starter, further = CODE_TESTS[skill]
    return further if (difficulty or '').lower().startswith(('intermediate', 'advanced', 'expert')) else starter
