"""Runs learners' code in a sandbox and checks the results.

The code runs under bubblewrap with no network, no environment variables and no
view of the project, its keys or its database. Only this process knows the
expected answers.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import uuid

try:
    import resource
except ImportError:  # Windows, where only ALLOW_UNSANDBOXED_CODE can run code
    resource = None

TIMEOUT_SEC = 3.0
MAX_CODE_CHARS = 50_000
MAX_OUTPUT_BYTES = 1_000_000
MEMORY_BYTES = 512 * 1024 * 1024
RUNNERS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'runners')
LANGUAGES = {'python': 'python', 'python3': 'python', 'javascript': 'javascript', 'js': 'javascript'}

# Keeps a burst of submissions from taking over the machine
_slots = threading.BoundedSemaphore(4)


class RunnerUnavailable(Exception):
    """The machine is missing something needed to run code safely."""


def _runtime(language):
    """The command for a language, and the folder holding its installation."""
    if language == 'python':
        return [os.path.realpath(sys.executable), '-I', '/runner/runner.py'], os.path.realpath(sys.base_prefix)
    node = shutil.which('node')
    if not node:
        raise RunnerUnavailable('JavaScript needs Node.js on the server.')
    node = os.path.realpath(node)
    return [node, '--max-old-space-size=256', '/runner/runner.js'], os.path.dirname(os.path.dirname(node))


def _command(language):
    command, install_dir = _runtime(language)
    if os.environ.get('ALLOW_UNSANDBOXED_CODE') == '1':
        return [part.replace('/runner', RUNNERS, 1) if part.startswith('/runner') else part for part in command]

    bwrap = shutil.which('bwrap')
    if not bwrap:
        raise RunnerUnavailable('Code cannot run because the server has no sandbox. Install bubblewrap.')

    box = [bwrap, '--unshare-all', '--die-with-parent', '--new-session', '--clearenv',
           '--setenv', 'PATH', '/usr/bin', '--setenv', 'LANG', 'C.UTF-8',
           '--ro-bind', '/usr', '/usr']
    for folder in ('/bin', '/lib', '/lib64'):
        if os.path.islink(folder):
            box += ['--symlink', os.readlink(folder), folder]
        elif os.path.isdir(folder):
            box += ['--ro-bind', folder, folder]
    if not install_dir.startswith('/usr'):
        box += ['--ro-bind', install_dir, install_dir]
    box += ['--proc', '/proc', '--dev', '/dev', '--size', '16777216', '--tmpfs', '/tmp',
            '--ro-bind', RUNNERS, '/runner', '--chdir', '/tmp']
    limits = ['/usr/bin/prlimit', '--nproc=64']
    if language == 'python':  # Node reserves far more address space than it uses
        limits.append(f'--as={MEMORY_BYTES}')
    return box + limits + command


def _limit_process():
    resource.setrlimit(resource.RLIMIT_FSIZE, (MAX_OUTPUT_BYTES, MAX_OUTPUT_BYTES))
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))


def _execute(language, job):
    """Returns (output, error output, milliseconds, timed out)."""
    command = _command(language)
    with _slots, tempfile.TemporaryFile() as out, tempfile.TemporaryFile() as err:
        started = time.perf_counter()
        timed_out = False
        try:
            subprocess.run(command, input=json.dumps(job).encode(), stdout=out, stderr=err, env={},
                           cwd=tempfile.gettempdir(), timeout=TIMEOUT_SEC,
                           preexec_fn=_limit_process if resource else None)
        except subprocess.TimeoutExpired:
            timed_out = True
        elapsed = int((time.perf_counter() - started) * 1000)
        out.seek(0)
        err.seek(0)
        return (out.read().decode('utf-8', 'replace'), err.read(4000).decode('utf-8', 'replace'),
                elapsed, timed_out)


def _same(actual, expected):
    """Equal as JSON. True is not 1, and rounding differences do not matter."""
    if isinstance(actual, bool) or isinstance(expected, bool):
        return actual is expected
    if isinstance(actual, (int, float)) and isinstance(expected, (int, float)):
        return abs(actual - expected) <= 1e-9 * max(1, abs(actual), abs(expected))
    if isinstance(actual, list) and isinstance(expected, list):
        return len(actual) == len(expected) and all(map(_same, actual, expected))
    if isinstance(actual, dict) and isinstance(expected, dict):
        return actual.keys() == expected.keys() and all(_same(actual[k], expected[k]) for k in expected)
    return type(actual) is type(expected) and actual == expected


def _sorted_deep(value):
    """For challenges whose answer may be given in any order."""
    if isinstance(value, list):
        return sorted(map(_sorted_deep, value), key=json.dumps)
    return value


def _correct(actual, case):
    if case.get('any_order'):
        return _same(_sorted_deep(actual), _sorted_deep(case['expected']))
    return _same(actual, case['expected'])


def evaluate_solution(code, language, entry_point, test_cases):
    """Run code against test cases. Hidden cases report only whether they passed."""
    summary = {'status': 'Runtime Error', 'passed': False, 'passed_count': 0, 'total_count': len(test_cases),
               'runtime_ms': 0, 'stdout': '', 'results': [], 'error': None}

    name = LANGUAGES.get(str(language).lower().strip())
    if not name:
        return {**summary, 'status': 'Unsupported Language', 'error': 'Use Python or JavaScript.'}
    if len(code) > MAX_CODE_CHARS:
        return {**summary, 'error': 'Your code is too long.'}
    if not re.fullmatch(r'[A-Za-z_]\w*', entry_point or '') or not test_cases:
        return {**summary, 'status': 'Evaluation Error', 'error': 'This challenge is not set up correctly.'}

    marker = uuid.uuid4().hex
    try:
        output, errors, elapsed, timed_out = _execute(name, {
            'code': code, 'entry_point': entry_point, 'marker': marker,
            'inputs': [json.dumps(c['input'] if isinstance(c['input'], list) else [c['input']]) for c in test_cases],
        })
    except RunnerUnavailable as error:
        return {**summary, 'status': 'Runner Unavailable', 'error': str(error)}

    summary['runtime_ms'] = elapsed
    has_hidden = any(c.get('hidden') for c in test_cases)
    printed, found, payload = output.rpartition(marker)
    if not has_hidden:  # printed text could reveal a hidden input
        summary['stdout'] = (printed if found else output).strip()[:10_000]
    if timed_out:
        return {**summary, 'status': 'Time Limit Exceeded',
                'error': f'Stopped after {TIMEOUT_SEC:g} seconds. Check for infinite loops or slow code.'}

    try:
        report = json.loads(payload) if found else None
    except ValueError:
        report = None
    if report is None:
        detail = '' if has_hidden else errors.strip()[-1000:]
        return {**summary, 'error': detail or 'Your code stopped early. It may have used too much memory or printed too much.'}
    if report.get('load_error'):
        return {**summary, 'error': report['load_error']}

    for case, result in zip(test_cases, report['results']):
        failed_to_run = 'error' in result
        passed = not failed_to_run and _correct(result['value'], case)
        if case.get('hidden'):
            summary['results'].append({
                'passed': passed, 'hidden': True, 'input': None, 'expected': None, 'actual': None,
                'error': 'Your code raised an error on this hidden case.' if failed_to_run else None})
        else:
            summary['results'].append({
                'passed': passed, 'hidden': False, 'input': case['input'], 'expected': case['expected'],
                'actual': result.get('value'), 'error': result.get('error')})

    summary['passed_count'] = sum(r['passed'] for r in summary['results'])
    summary['passed'] = summary['passed_count'] == len(test_cases)
    summary['status'] = 'Accepted' if summary['passed'] else 'Wrong Answer'
    return summary
