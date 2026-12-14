r"""Quick Notes Flask application.

Run it (no need to activate the virtual environment):
    Windows:        python -m venv .venv
                    .venv\Scripts\python -m pip install -r requirements.txt
                    .venv\Scripts\python app.py
    macOS / Linux:  python3 -m venv .venv
                    .venv/bin/python -m pip install -r requirements.txt
                    .venv/bin/python app.py
Then open http://127.0.0.1:5000  (another port: set PORT=5001 before starting).
"""
import os
import sqlite3
from contextlib import closing
from pathlib import Path

from flask import Flask, jsonify, request, render_template

DB_PATH = Path(__file__).with_name("notes.db")   # always next to app.py, wherever you start the server
MAX_LENGTH = 1000

app = Flask(__name__)


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row      # rows work like dicts: row["text"]
    return conn


def init_db():
    with closing(get_db()) as conn, conn:   # closing() closes the connection; "conn" commits the changes
        conn.execute(
            """CREATE TABLE IF NOT EXISTS notes (
                id INTEGER PRIMARY KEY,
                text TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"""
        )


@app.get("/")
def home():
    return render_template("index.html")


@app.get("/notes")
def list_notes():
    with closing(get_db()) as conn:
        rows = conn.execute(
            "SELECT id, text, created_at FROM notes ORDER BY created_at DESC, id DESC"
        ).fetchall()
    return jsonify([dict(row) for row in rows])


@app.post("/notes")
def add_note():
    data = request.get_json(silent=True)    # None when the body is not valid JSON
    if not isinstance(data, dict):
        return jsonify({"error": 'Send JSON like {"text": "..."}'}), 400

    raw_text = data.get("text")
    if not isinstance(raw_text, str):
        return jsonify({"error": "Write something before saving."}), 400

    text = raw_text.strip()
    if not text:
        return jsonify({"error": "Write something before saving."}), 400

    if len(text) > MAX_LENGTH:
        return jsonify({"error": f"Notes can be at most {MAX_LENGTH} characters."}), 400

    with closing(get_db()) as conn, conn:
        cursor = conn.execute("INSERT INTO notes (text) VALUES (?)", (text,))
        row = conn.execute(
            "SELECT id, text, created_at FROM notes WHERE id = ?",
            (cursor.lastrowid,),
        ).fetchone()
    return jsonify(dict(row)), 201

@app.delete("/notes/<int:note_id>")
def delete_note(note_id):
    with closing(get_db()) as conn, conn:
        cursor = conn.execute(
            "DELETE FROM notes WHERE id = ?",
            (note_id,)
        )

        if cursor.rowcount == 0:
            return jsonify({"error": "Note not found."}), 404

    return "", 204
init_db()

if __name__ == "__main__":
    app.run(debug=True, port=int(os.environ.get("PORT", "5000")))   # debug=True only on your own computer
