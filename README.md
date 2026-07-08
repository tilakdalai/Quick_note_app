# Quick Note

A single-page note-taking app with login. Sign up, log in, write a note,
save it, see it appear in your list — backed by a real Python server and
a SQLite database. Each user only ever sees their own notes.

## Stack

- **Backend:** Flask (Python) + SQLite, session-based auth (`werkzeug.security`
  for password hashing — ships with Flask, no extra install needed)
- **Frontend:** vanilla HTML/CSS/JS (no build step, no frameworks)
- One server serves both the API and the page, so there's nothing to
  configure — just run it.

## Project structure

```
quicknote/
├── backend/
│   ├── app.py            Flask app: auth + routes + SQLite storage
│   └── requirements.txt
└── frontend/
    ├── index.html         auth screen + note app (toggled by JS)
    ├── style.css
    └── script.js
```

## Run it

```bash
cd backend
pip install -r requirements.txt
python app.py
```

Then open **http://127.0.0.1:5000** in your browser.

The first run creates `backend/notes.db` automatically — nothing else to
set up. Sign up with any username (3-20 letters/numbers/underscores) and
a password of 6+ characters.

## How it works

1. **Sign up / log in.** The frontend posts to `/api/signup` or
   `/api/login`. The backend checks the password with `check_password_hash`
   (passwords are never stored in plain text) and starts a signed session
   cookie — the browser sends this automatically on every later request.
2. **Write a note** and click **Save note** (or `Cmd/Ctrl + Enter`).
3. The frontend sends `POST /api/notes`. The backend reads the logged-in
   user from the session, validates the note, and stores it in SQLite
   tagged with that user's id.
4. The page re-fetches `GET /api/notes`, which only returns rows belonging
   to the current user, and renders them newest first.
5. Each note has a delete button (`DELETE /api/notes/<id>`) — also scoped
   to the current user, so no one can delete someone else's note.
6. **Log out** clears the session and returns to the login screen.

## API reference

| Method | Route             | Auth required | Description                  |
|--------|-------------------|----------------|-------------------------------|
| POST   | `/api/signup`     | no             | Create an account `{ "username", "password" }` |
| POST   | `/api/login`      | no             | Log in `{ "username", "password" }` |
| POST   | `/api/logout`     | yes            | Log out, clear session |
| GET    | `/api/me`         | yes            | Current logged-in user |
| GET    | `/api/health`     | no             | Health check |
| GET    | `/api/notes`      | yes            | List your notes (newest first) |
| POST   | `/api/notes`      | yes            | Create a note `{ "content": "..." }` |
| DELETE | `/api/notes/<id>` | yes            | Delete one of your notes |

Routes marked "yes" return `401 Unauthorized` if no one is logged in.

## Notes on the design

- No frontend framework, no ORM — just `fetch()` and raw SQL — so the
  request → response → storage → render cycle stays visible end to end.
- Sessions are signed with `app.secret_key`. For real deployment, set the
  `SECRET_KEY` environment variable instead of using the built-in dev
  default in `app.py`.
- Passwords are hashed with Werkzeug's `generate_password_hash` (PBKDF2)
  — never stored or logged in plain text.
