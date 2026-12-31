import subprocess
import tempfile
import os
import json
import time
import sys

DEFAULT_TIMEOUT_SEC = 3.0

def run_raw_code(code: str, language: str, stdin: str = "", timeout: float = DEFAULT_TIMEOUT_SEC) -> dict:
    """
    Executes raw code in a sandboxed subprocess and returns stdout, stderr, and execution time.
    """
    ext = ".py" if language in ("python", "python3") else ".js"
    temp_dir = tempfile.gettempdir()
    temp_file = os.path.join(temp_dir, f"code_exec_{int(time.time() * 1000)}_{os.getpid()}{ext}")

    try:
        with open(temp_file, "w", encoding="utf-8") as f:
            f.write(code)

        if language in ("python", "python3"):
            cmd = [sys.executable, temp_file]
        elif language in ("javascript", "node", "js"):
            cmd = ["node", temp_file]
        else:
            return {
                "status": "Runtime Error",
                "stdout": "",
                "stderr": f"Unsupported language: {language}",
                "runtime_ms": 0,
                "exit_code": 1
            }

        start = time.perf_counter()
        proc = subprocess.run(
            cmd,
            input=stdin,
            text=True,
            capture_output=True,
            timeout=timeout,
            cwd=temp_dir
        )
        elapsed_ms = int((time.perf_counter() - start) * 1000)

        return {
            "status": "Success" if proc.returncode == 0 else "Runtime Error",
            "stdout": proc.stdout,
            "stderr": proc.stderr,
            "runtime_ms": elapsed_ms,
            "exit_code": proc.returncode
        }

    except subprocess.TimeoutExpired:
        return {
            "status": "Time Limit Exceeded",
            "stdout": "",
            "stderr": f"Execution timed out after {timeout} seconds.",
            "runtime_ms": int(timeout * 1000),
            "exit_code": -1
        }
    except Exception as e:
        return {
            "status": "Runtime Error",
            "stdout": "",
            "stderr": str(e),
            "runtime_ms": 0,
            "exit_code": 1
        }
    finally:
        if os.path.exists(temp_file):
            try:
                os.remove(temp_file)
            except Exception:
                pass


def evaluate_solution(code: str, language: str, entry_point: str, test_cases: list, timeout: float = DEFAULT_TIMEOUT_SEC) -> dict:
    """
    Harness runner that wraps user solution with test-case assertions,
    captures debug prints separately from test results, and returns structured feedback.
    """
    lang = language.lower().strip()
    if lang not in ("python", "python3", "javascript", "js"):
        return {
            "status": "Unsupported Language",
            "passed": False,
            "passed_count": 0,
            "total_count": len(test_cases),
            "runtime_ms": 0,
            "results": [],
            "error": f"Language '{language}' is not supported. Use Python or JavaScript."
        }

    tc_json = json.dumps(test_cases)

    if lang in ("python", "python3"):
        harness = f"""
# -*- coding: utf-8 -*-
import json
import sys

# User solution
{code}

# Test Harness
def _run_tests():
    tests = json.loads({repr(tc_json)})
    entry_fn = globals().get({repr(entry_point)})
    if not entry_fn or not callable(entry_fn):
        print("---EVAL_RESULTS_START---")
        print(json.dumps({{"entry_error": f"Function '{entry_point}' was not found or is not callable."}}))
        print("---EVAL_RESULTS_END---")
        return

    results = []
    for tc in tests:
        inp = tc.get("input", [])
        exp = tc.get("expected")
        hidden = tc.get("hidden", False)
        try:
            if isinstance(inp, list):
                res = entry_fn(*inp)
            else:
                res = entry_fn(inp)

            # Normalization for list comparison (order-insensitive if needed, but exact by default)
            passed = (res == exp)
            results.append({{
                "passed": passed,
                "input": "<hidden>" if hidden else inp,
                "expected": "<hidden>" if hidden else exp,
                "actual": "<hidden>" if (hidden and not passed) else res,
                "error": None,
                "hidden": hidden
            }})
        except Exception as e:
            results.append({{
                "passed": False,
                "input": "<hidden>" if hidden else inp,
                "expected": "<hidden>" if hidden else exp,
                "actual": None,
                "error": str(e),
                "hidden": hidden
            }})

    print("---EVAL_RESULTS_START---")
    print(json.dumps({{"cases": results}}))
    print("---EVAL_RESULTS_END---")

if __name__ == "__main__":
    _run_tests()
"""
    else:
        # JavaScript / Node.js
        harness = f"""
// User solution
{code}

// Test Harness
function _runTests() {{
    const tests = JSON.parse({json.dumps(tc_json)});
    let entryFn;
    try {{
        entryFn = eval({json.dumps(entry_point)});
    }} catch (e) {{
        console.log("---EVAL_RESULTS_START---");
        console.log(JSON.stringify({{ entry_error: `Function '{entry_point}' was not found or threw error during evaluation.` }}));
        console.log("---EVAL_RESULTS_END---");
        return;
    }}

    if (typeof entryFn !== 'function') {{
        console.log("---EVAL_RESULTS_START---");
        console.log(JSON.stringify({{ entry_error: `Function '{entry_point}' is not defined as a function.` }}));
        console.log("---EVAL_RESULTS_END---");
        return;
    }}

    const results = [];
    for (const tc of tests) {{
        const inp = tc.input;
        const exp = tc.expected;
        const hidden = Boolean(tc.hidden);
        try {{
            let res;
            if (Array.isArray(inp)) {{
                res = entryFn(...inp);
            }} else {{
                res = entryFn(inp);
            }}

            const passed = JSON.stringify(res) === JSON.stringify(exp);
            results.push({{
                passed: passed,
                input: hidden ? "<hidden>" : inp,
                expected: hidden ? "<hidden>" : exp,
                actual: (hidden && !passed) ? "<hidden>" : res,
                error: null,
                hidden: hidden
            }});
        }} catch (err) {{
            results.push({{
                passed: false,
                input: hidden ? "<hidden>" : inp,
                expected: hidden ? "<hidden>" : exp,
                actual: null,
                error: err.message || String(err),
                hidden: hidden
            }});
        }}
    }}

    console.log("---EVAL_RESULTS_START---");
    console.log(JSON.stringify({{ cases: results }}));
    console.log("---EVAL_RESULTS_END---");
}}

_runTests();
"""

    raw_res = run_raw_code(harness, lang, timeout=timeout)

    if raw_res["status"] == "Time Limit Exceeded":
        return {
            "status": "Time Limit Exceeded",
            "passed": False,
            "passed_count": 0,
            "total_count": len(test_cases),
            "runtime_ms": raw_res["runtime_ms"],
            "stdout": raw_res["stdout"],
            "stderr": raw_res["stderr"],
            "results": [],
            "error": f"Time Limit Exceeded ({timeout}s). Check for infinite loops or high time complexity."
        }

    stdout = raw_res.get("stdout", "")
    stderr = raw_res.get("stderr", "")

    # Parse evaluation block
    start_tag = "---EVAL_RESULTS_START---"
    end_tag = "---EVAL_RESULTS_END---"

    if start_tag in stdout and end_tag in stdout:
        user_stdout = stdout.split(start_tag)[0].strip()
        eval_payload = stdout.split(start_tag)[1].split(end_tag)[0].strip()
        try:
            parsed = json.loads(eval_payload)
            if "entry_error" in parsed:
                return {
                    "status": "Runtime Error",
                    "passed": False,
                    "passed_count": 0,
                    "total_count": len(test_cases),
                    "runtime_ms": raw_res["runtime_ms"],
                    "stdout": user_stdout,
                    "stderr": stderr,
                    "results": [],
                    "error": parsed["entry_error"]
                }

            cases = parsed.get("cases", [])
            passed_count = sum(1 for c in cases if c.get("passed"))
            all_passed = (passed_count == len(cases)) and len(cases) > 0

            return {
                "status": "Accepted" if all_passed else "Wrong Answer",
                "passed": all_passed,
                "passed_count": passed_count,
                "total_count": len(cases),
                "runtime_ms": raw_res["runtime_ms"],
                "stdout": user_stdout,
                "stderr": stderr,
                "results": cases,
                "error": None
            }
        except Exception as parse_err:
            return {
                "status": "Evaluation Error",
                "passed": False,
                "passed_count": 0,
                "total_count": len(test_cases),
                "runtime_ms": raw_res["runtime_ms"],
                "stdout": stdout,
                "stderr": stderr,
                "results": [],
                "error": f"Failed to parse test results: {parse_err}"
            }
    else:
        return {
            "status": "Runtime Error",
            "passed": False,
            "passed_count": 0,
            "total_count": len(test_cases),
            "runtime_ms": raw_res["runtime_ms"],
            "stdout": stdout,
            "stderr": stderr,
            "results": [],
            "error": stderr or "Unknown runtime error occurred."
        }
