"""Runs inside the sandbox: calls the learner's function and prints what it returned.

Expected answers are never sent here, so submitted code cannot read them.
"""
import json
import sys
import traceback

job = json.loads(sys.stdin.read())
report = {'results': []}


def describe(error):
    """The error with line numbers from the learner's code only."""
    frames = [f for f in traceback.extract_tb(error.__traceback__) if f.filename == 'solution.py']
    where = [f'  line {f.lineno}, in {f.name}' for f in frames[-5:]]
    return '\n'.join([f'{type(error).__name__}: {error}'[:1000], *where])


namespace = {'__name__': 'solution'}
try:
    exec(compile(job['code'], 'solution.py', 'exec'), namespace)
    function = namespace.get(job['entry_point'])
    if not callable(function):
        raise NameError(f"Function '{job['entry_point']}' was not found")
except BaseException as error:
    report['load_error'] = describe(error)
else:
    for text in job['inputs']:
        try:
            value = function(*json.loads(text))
            json.dumps(value)
            report['results'].append({'value': value})
        except BaseException as error:
            report['results'].append({'error': describe(error)})

print('\n' + job['marker'] + json.dumps(report), flush=True)
