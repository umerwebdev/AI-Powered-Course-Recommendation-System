import os
import sqlite3
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from scripts.migrate_db import migrate


def test_old_database_is_upgraded_without_losing_rows(tmp_path):
    path = str(tmp_path / "old.db")
    conn = sqlite3.connect(path)
    conn.execute("CREATE TABLE solved_problem (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, "
                 "problem_id INTEGER NOT NULL, language VARCHAR(30), code TEXT, solved_at DATETIME)")
    conn.execute("INSERT INTO solved_problem VALUES (1, 2, 3, 'python', 'x', '2026-01-01')")
    conn.commit()
    conn.close()

    assert migrate(path) is True
    assert migrate(path) is False

    conn = sqlite3.connect(path)
    assert conn.execute("SELECT id, user_id, problem_id, course_challenge_id, code FROM solved_problem").fetchall() == [
        (1, 2, 3, None, "x")]
    conn.close()
