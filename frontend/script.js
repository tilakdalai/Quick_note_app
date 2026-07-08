// Quick Note — frontend logic
// Talks to the Flask API at /api/* (same origin as this page).
// Session cookies handle auth, so every fetch passes credentials: "include".

const NOTES_API = "/api/notes";
const MAX_LEN = 2000;

// ---------- Elements ----------

const authScreen = document.getElementById("authScreen");
const appScreen = document.getElementById("appScreen");

const authTabs = document.querySelectorAll(".auth-tab");
const authForm = document.getElementById("authForm");
const usernameInput = document.getElementById("usernameInput");
const passwordInput = document.getElementById("passwordInput");
const authSubmit = document.getElementById("authSubmit");
const authSubmitLabel = document.getElementById("authSubmitLabel");
const authError = document.getElementById("authError");

const usernameDisplay = document.getElementById("usernameDisplay");
const logoutBtn = document.getElementById("logoutBtn");

const noteInput = document.getElementById("noteInput");
const saveBtn = document.getElementById("saveBtn");
const charCount = document.getElementById("charCount");
const formError = document.getElementById("formError");
const notesList = document.getElementById("notesList");
const noteCount = document.getElementById("noteCount");
const emptyState = document.getElementById("emptyState");

let authMode = "login"; // "login" | "signup"

// ---------- Small helpers ----------

function showError(el, message) {
  el.textContent = message;
  el.hidden = false;
}

function clearError(el) {
  el.hidden = true;
  el.textContent = "";
}

function formatTimestamp(isoString) {
  const date = new Date(isoString + "Z"); // server sends naive UTC ISO
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function updateCharCount() {
  charCount.textContent = `${noteInput.value.length} / ${MAX_LEN}`;
}

// ---------- Auth screen <-> app screen ----------

function showApp(username) {
  authScreen.hidden = true;
  appScreen.hidden = false;
  usernameDisplay.textContent = username;
  loadNotes();
}

function showAuth() {
  appScreen.hidden = true;
  authScreen.hidden = false;
  authForm.reset();
  clearError(authError);
}

function setAuthMode(mode) {
  authMode = mode;
  authTabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.mode === mode));
  authSubmitLabel.textContent = mode === "login" ? "Log in" : "Create account";
  passwordInput.setAttribute(
    "autocomplete",
    mode === "login" ? "current-password" : "new-password"
  );
  clearError(authError);
}

authTabs.forEach((tab) => {
  tab.addEventListener("click", () => setAuthMode(tab.dataset.mode));
});

// ---------- Auth API calls ----------

async function checkSession() {
  try {
    const res = await fetch("/api/me", { credentials: "include" });
    if (res.ok) {
      const user = await res.json();
      showApp(user.username);
    } else {
      showAuth();
    }
  } catch (err) {
    showAuth();
  }
}

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearError(authError);

  const username = usernameInput.value.trim();
  const password = passwordInput.value;

  if (!username || !password) {
    showError(authError, "Enter a username and password.");
    return;
  }

  authSubmit.disabled = true;
  const endpoint = authMode === "login" ? "/api/login" : "/api/signup";

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();

    if (!res.ok) {
      showError(authError, data.error || "Something went wrong.");
      return;
    }

    showApp(data.username);
  } catch (err) {
    showError(authError, "Couldn't reach the server. Check your connection.");
  } finally {
    authSubmit.disabled = false;
  }
});

logoutBtn.addEventListener("click", async () => {
  try {
    await fetch("/api/logout", { method: "POST", credentials: "include" });
  } catch (err) {
    // even if this fails, drop the user back to the auth screen
  }
  showAuth();
});

// ---------- Notes rendering ----------

function renderNotes(notes) {
  notesList.innerHTML = "";
  noteCount.textContent = notes.length;
  emptyState.hidden = notes.length !== 0;

  for (const note of notes) {
    const card = document.createElement("div");
    card.className = "note-card";
    card.dataset.id = note.id;

    card.innerHTML = `
      <p class="note-content">${escapeHtml(note.content)}</p>
      <span class="note-meta">${formatTimestamp(note.created_at)}</span>
      <button class="note-delete" type="button" aria-label="Delete note" title="Delete note">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6h16z" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>
    `;

    card.querySelector(".note-delete").addEventListener("click", () => deleteNote(note.id));
    notesList.appendChild(card);
  }
}

// ---------- Notes API calls ----------

async function loadNotes() {
  try {
    const res = await fetch(NOTES_API, { credentials: "include" });
    if (res.status === 401) {
      showAuth();
      return;
    }
    if (!res.ok) throw new Error("Failed to load notes");
    const notes = await res.json();
    renderNotes(notes);
  } catch (err) {
    showError(formError, "Couldn't load your notes. Is the server running?");
  }
}

async function saveNote() {
  const content = noteInput.value.trim();
  clearError(formError);

  if (!content) {
    showError(formError, "Write something before saving.");
    noteInput.focus();
    return;
  }

  saveBtn.disabled = true;

  try {
    const res = await fetch(NOTES_API, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });

    if (res.status === 401) {
      showAuth();
      return;
    }

    const data = await res.json();

    if (!res.ok) {
      showError(formError, data.error || "Something went wrong while saving.");
      return;
    }

    noteInput.value = "";
    updateCharCount();
    await loadNotes();
    noteInput.focus();
  } catch (err) {
    showError(formError, "Couldn't reach the server. Check your connection.");
  } finally {
    saveBtn.disabled = false;
  }
}

async function deleteNote(id) {
  const card = notesList.querySelector(`[data-id="${id}"]`);
  if (card) card.style.opacity = "0.4";

  try {
    const res = await fetch(`${NOTES_API}/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (res.status === 401) {
      showAuth();
      return;
    }
    if (!res.ok) throw new Error("Delete failed");
    await loadNotes();
  } catch (err) {
    showError(formError, "Couldn't delete that note. Try again.");
    if (card) card.style.opacity = "1";
  }
}

// ---------- Events ----------

noteInput.addEventListener("input", () => {
  updateCharCount();
  clearError(formError);
});

noteInput.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
    saveNote();
  }
});

saveBtn.addEventListener("click", saveNote);

// ---------- Init ----------

updateCharCount();
checkSession();
