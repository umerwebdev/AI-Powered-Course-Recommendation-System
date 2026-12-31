"""
Upgrade an older SQLite database to the current solved_problem schema.

Adds course_challenge_id and makes problem_id optional, keeping every row.
Safe to run more than once. A backup is written next to the database first.

Usage (from backend/): python scripts/migrate_db.py [path/to/database.db]
"""
import os
import sqlite3
import sys

DEFAULT_DB = os.path.join(os.path.dirname(__file__), "..", "instance", "smartcourse.db")


def migrate(db_path):
    """Return True if the database was upgraded, False if nothing was needed."""
    if not os.path.exists(db_path):
        raise FileNotFoundError(db_path)

    conn = sqlite3.connect(db_path, isolation_level=None)
    try:
        columns = {row[1] for row in conn.execute("PRAGMA table_info(solved_problem)")}
        if not columns or "course_challenge_id" in columns:
            return False

        backup = sqlite3.connect(db_path + ".pre-migration.db")
        with backup:
            conn.backup(backup)
        backup.close()

        conn.execute("BEGIN IMMEDIATE")
        try:
            before = conn.execute("SELECT COUNT(*) FROM solved_problem").fetchone()[0]
            conn.execute("""
                CREATE TABLE solved_problem_new (
                    id INTEGER NOT NULL PRIMARY KEY,
                    user_id INTEGER NOT NULL REFERENCES user (id),
                    problem_id INTEGER REFERENCES problem (id),
                    course_challenge_id INTEGER REFERENCES course_challenge (id),
                    language VARCHAR(30),
                    code TEXT,
                    solved_at DATETIME
                )""")
            conn.execute("""
                INSERT INTO solved_problem_new (id, user_id, problem_id, language, code, solved_at)
                SELECT id, user_id, problem_id, language, code, solved_at FROM solved_problem""")
            after = conn.execute("SELECT COUNT(*) FROM solved_problem_new").fetchone()[0]
            if before != after:
                raise RuntimeError(f"Row count changed from {before} to {after}")
            conn.execute("DROP TABLE solved_problem")
            conn.execute("ALTER TABLE solved_problem_new RENAME TO solved_problem")
            conn.execute("COMMIT")
        except Exception:
            conn.execute("ROLLBACK")
            raise
        return True
    finally:
        conn.close()


if __name__ == "__main__":
    path = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_DB)
    print("Database upgraded." if migrate(path) else "Database is already up to date.")
