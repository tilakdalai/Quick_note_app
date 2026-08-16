"""
Quick Note - Flask Backend
--------------------------
REST API for a note-taking application.

Backend API:
    POST   /api/signup
    POST   /api/login
    POST   /api/logout
    GET    /api/me

Notes:
    GET    /api/notes
    POST   /api/notes
    DELETE /api/notes/<id>

Health:
    GET    /api/health

Frontend and backend are deployed separately.
"""

import os
import re
import sqlite3
from datetime import datetime
from functools import wraps

from flask import Flask, jsonify, request, session
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash


# ============================================================
# Configuration
# ============================================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "notes.db")

app = Flask(__name__)


# ============================================================
# Secret Key
# ============================================================

app.secret_key = os.environ.get(
    "SECRET_KEY",
    "dev-secret-change-me"
)


# ============================================================
# Session Configuration
# ============================================================

app.config.update(
    SESSION_COOKIE_SECURE=True,
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="None"
)


# ============================================================
# CORS Configuration
# ============================================================

# IMPORTANT:
# Replace this with your actual frontend URL.
#
# Example:
# FRONTEND_URL = "https://quick-note.vercel.app"
#
# You can also set FRONTEND_URL as an environment variable
# on your hosting platform.

FRONTEND_URL = os.environ.get(
    "FRONTEND_URL",
    "http://localhost:5500"
)

CORS(
    app,
    origins=[FRONTEND_URL],
    supports_credentials=True
)


# ============================================================
# Validation
# ============================================================

USERNAME_RE = re.compile(
    r"^[a-zA-Z0-9_]{3,20}$"
)


# ============================================================
# Database
# ============================================================

def get_db():
    """
    Open a new SQLite database connection.
    """
    conn = sqlite3.connect(DB_PATH)

    conn.row_factory = sqlite3.Row

    return conn


def init_db():
    """
    Create database tables if they don't already exist.
    """

    conn = get_db()

    # Users table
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

    # Notes table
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


# ============================================================
# Authentication Middleware
# ============================================================

def login_required(view_func):
    """
    Require the user to be logged in before accessing
    protected endpoints.
    """

    @wraps(view_func)
    def wrapped(*args, **kwargs):

        if "user_id" not in session:
            return jsonify({
                "error": "You need to log in first."
            }), 401

        return view_func(*args, **kwargs)

    return wrapped


# ============================================================
# Health Check
# ============================================================

@app.route("/api/health", methods=["GET"])
def health():

    return jsonify({
        "status": "ok",
        "message": "Quick Note backend is running"
    }), 200


# ============================================================
# Signup
# ============================================================

@app.route("/api/signup", methods=["POST"])
def signup():

    data = request.get_json(silent=True) or {}

    username = (data.get("username") or "").strip()
    password = data.get("password") or ""

    # Validate username
    if not USERNAME_RE.match(username):

        return jsonify({
            "error": (
                "Username must be 3-20 characters "
                "and contain only letters, numbers, "
                "or underscores."
            )
        }), 400

    # Validate password
    if len(password) < 6:

        return jsonify({
            "error": "Password must be at least 6 characters."
        }), 400

    conn = get_db()

    # Check existing username
    existing = conn.execute(
        """
        SELECT id
        FROM users
        WHERE username = ?
        """,
        (username,)
    ).fetchone()

    if existing:

        conn.close()

        return jsonify({
            "error": "That username is already taken."
        }), 409

    # Hash password
    password_hash = generate_password_hash(password)

    created_at = datetime.utcnow().isoformat()

    # Create user
    cursor = conn.execute(
        """
        INSERT INTO users
        (
            username,
            password_hash,
            created_at
        )
        VALUES (?, ?, ?)
        """,
        (
            username,
            password_hash,
            created_at
        )
    )

    conn.commit()

    user_id = cursor.lastrowid

    conn.close()

    # Login user automatically
    session.clear()

    session["user_id"] = user_id
    session["username"] = username

    return jsonify({
        "id": user_id,
        "username": username
    }), 201


# ============================================================
# Login
# ============================================================

@app.route("/api/login", methods=["POST"])
def login():

    data = request.get_json(silent=True) or {}

    username = (data.get("username") or "").strip()
    password = data.get("password") or ""

    conn = get_db()

    user = conn.execute(
        """
        SELECT
            id,
            username,
            password_hash
        FROM users
        WHERE username = ?
        """,
        (username,)
    ).fetchone()

    conn.close()

    # Check credentials
    if (
        not user
        or not check_password_hash(
            user["password_hash"],
            password
        )
    ):

        return jsonify({
            "error": "Incorrect username or password."
        }), 401

    # Create session
    session.clear()

    session["user_id"] = user["id"]
    session["username"] = user["username"]

    return jsonify({
        "id": user["id"],
        "username": user["username"]
    }), 200


# ============================================================
# Logout
# ============================================================

@app.route("/api/logout", methods=["POST"])
def logout():

    session.clear()

    return jsonify({
        "logged_out": True
    }), 200


# ============================================================
# Current User
# ============================================================

@app.route("/api/me", methods=["GET"])
def me():

    if "user_id" not in session:

        return jsonify({
            "error": "Not logged in."
        }), 401

    return jsonify({
        "id": session["user_id"],
        "username": session["username"]
    }), 200


# ============================================================
# Get Notes
# ============================================================

@app.route("/api/notes", methods=["GET"])
@login_required
def list_notes():

    conn = get_db()

    rows = conn.execute(
        """
        SELECT
            id,
            content,
            created_at
        FROM notes
        WHERE user_id = ?
        ORDER BY id DESC
        """,
        (session["user_id"],)
    ).fetchall()

    conn.close()

    notes = [
        dict(row)
        for row in rows
    ]

    return jsonify(notes), 200


# ============================================================
# Create Note
# ============================================================

@app.route("/api/notes", methods=["POST"])
@login_required
def create_note():

    data = request.get_json(silent=True) or {}

    content = (
        data.get("content") or ""
    ).strip()

    # Empty note
    if not content:

        return jsonify({
            "error": "Note content cannot be empty."
        }), 400

    # Maximum length
    if len(content) > 2000:

        return jsonify({
            "error": "Note is too long (2000 characters max)."
        }), 400

    created_at = datetime.utcnow().isoformat()

    conn = get_db()

    cursor = conn.execute(
        """
        INSERT INTO notes
        (
            user_id,
            content,
            created_at
        )
        VALUES (?, ?, ?)
        """,
        (
            session["user_id"],
            content,
            created_at
        )
    )

    conn.commit()

    new_id = cursor.lastrowid

    conn.close()

    note = {
        "id": new_id,
        "content": content,
        "created_at": created_at
    }

    return jsonify(note), 201


# ============================================================
# Delete Note
# ============================================================

@app.route(
    "/api/notes/<int:note_id>",
    methods=["DELETE"]
)
@login_required
def delete_note(note_id):

    conn = get_db()

    cursor = conn.execute(
        """
        DELETE FROM notes
        WHERE id = ?
        AND user_id = ?
        """,
        (
            note_id,
            session["user_id"]
        )
    )

    conn.commit()

    deleted = cursor.rowcount

    conn.close()

    if deleted == 0:

        return jsonify({
            "error": "Note not found."
        }), 404

    return jsonify({
        "deleted": note_id
    }), 200


# ============================================================
# Initialize Database
# ============================================================

init_db()


# ============================================================
# Run Server
# ============================================================

if __name__ == "__main__":

    port = int(
        os.environ.get(
            "PORT",
            5000
        )
    )

    app.run(
        debug=False,
        host="0.0.0.0",
        port=port
    )
