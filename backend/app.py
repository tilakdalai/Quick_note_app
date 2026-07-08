"""
Quick Note - Flask backend
---------------------------
A minimal REST API that stores notes in a local SQLite database, with
session-based login so each user only sees their own notes.

Auth endpoints:
    POST   /api/signup       -> create an account { "username", "password" }
    POST   /api/login        -> log in            { "username", "password" }
    POST   /api/logout       -> log out
    GET    /api/me           -> current logged-in user (or 401)

Note endpoints (all require login):
    GET    /api/notes        -> list the current user's notes (newest first)
    POST   /api/notes        -> create a new note   { "content": "..." }
    DELETE /api/notes/<id>   -> delete one of the current user's notes

    GET    /api/health       -> simple health check
"""

import os
import re
import sqlite3
from datetime import datetime
from functools import wraps

from flask import Flask, jsonify, request, send_from_directory, session
from werkzeug.security import generate_password_hash, check_password_hash

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "notes.db")
FRONTEND_DIR = os.path.join(os.path.dirname(BASE_DIR), "frontend")

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")

# Sessions are signed with this key. For a real deployment, set the
# SECRET_KEY environment variable instead of relying on the default.
app.secret_key = os.environ.get("SECRET_KEY", "dev-secret-change-me")

USERNAME_RE = re.compile(r"^[a-zA-Z0-9_]{3,20}$")


def get_db():
    """Open a new database connection for the current request."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """Create tables if they don't exist yet."""
    conn = get_db()
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
        """
    )
    conn.commit()
    conn.close()


def login_required(view_func):
    """Reject the request with 401 unless a user is logged in."""

    @wraps(view_func)
    def wrapped(*args, **kwargs):
        if "user_id" not in session:
            return jsonify({"error": "You need to log in first."}), 401
        return view_func(*args, **kwargs)

    return wrapped


# ---------- Auth routes ----------

@app.route("/api/signup", methods=["POST"])
def signup():
    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""

    if not USERNAME_RE.match(username):
        return jsonify({
            "error": "Username must be 3-20 characters: letters, numbers, or underscores."
        }), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters."}), 400

    conn = get_db()
    existing = conn.execute(
        "SELECT id FROM users WHERE username = ?", (username,)
    ).fetchone()
    if existing:
        conn.close()
        return jsonify({"error": "That username is already taken."}), 409

    password_hash = generate_password_hash(password)
    created_at = datetime.utcnow().isoformat()
    cursor = conn.execute(
        "INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)",
        (username, password_hash, created_at),
    )
    conn.commit()
    user_id = cursor.lastrowid
    conn.close()

    session.clear()
    session["user_id"] = user_id
    session["username"] = username

    return jsonify({"id": user_id, "username": username}), 201


@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""

    conn = get_db()
    user = conn.execute(
        "SELECT id, username, password_hash FROM users WHERE username = ?",
        (username,),
    ).fetchone()
    conn.close()

    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "Incorrect username or password."}), 401

    session.clear()
    session["user_id"] = user["id"]
    session["username"] = user["username"]

    return jsonify({"id": user["id"], "username": user["username"]}), 200


@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"logged_out": True}), 200


@app.route("/api/me", methods=["GET"])
def me():
    if "user_id" not in session:
        return jsonify({"error": "Not logged in."}), 401
    return jsonify({"id": session["user_id"], "username": session["username"]}), 200


# ---------- Note routes (require login) ----------

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})


@app.route("/api/notes", methods=["GET"])
@login_required
def list_notes():
    conn = get_db()
    rows = conn.execute(
        "SELECT id, content, created_at FROM notes WHERE user_id = ? ORDER BY id DESC",
        (session["user_id"],),
    ).fetchall()
    conn.close()
    notes = [dict(row) for row in rows]
    return jsonify(notes), 200


@app.route("/api/notes", methods=["POST"])
@login_required
def create_note():
    data = request.get_json(silent=True) or {}
    content = (data.get("content") or "").strip()

    if not content:
        return jsonify({"error": "Note content cannot be empty."}), 400
    if len(content) > 2000:
        return jsonify({"error": "Note is too long (2000 characters max)."}), 400

    created_at = datetime.utcnow().isoformat()

    conn = get_db()
    cursor = conn.execute(
        "INSERT INTO notes (user_id, content, created_at) VALUES (?, ?, ?)",
        (session["user_id"], content, created_at),
    )
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()

    note = {"id": new_id, "content": content, "created_at": created_at}
    return jsonify(note), 201


@app.route("/api/notes/<int:note_id>", methods=["DELETE"])
@login_required
def delete_note(note_id):
    conn = get_db()
    cursor = conn.execute(
        "DELETE FROM notes WHERE id = ? AND user_id = ?",
        (note_id, session["user_id"]),
    )
    conn.commit()
    deleted = cursor.rowcount
    conn.close()

    if deleted == 0:
        return jsonify({"error": "Note not found."}), 404
    return jsonify({"deleted": note_id}), 200


# ---------- Serve the frontend (so one server runs everything) ----------

@app.route("/")
def serve_index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/<path:path>")
def serve_static(path):
    return send_from_directory(FRONTEND_DIR, path)


if __name__ == "__main__":
    init_db()
    app.run(debug=True, host="0.0.0.0", port=5000)
