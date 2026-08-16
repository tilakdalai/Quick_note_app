// Quick Note — frontend logic
// Frontend and Flask backend are deployed separately.
//
// IMPORTANT:
// Replace the URL below with your actual deployed Flask backend URL.
//
// Example:
// const API_BASE_URL = "https://quick-note-backend.onrender.com";

const API_BASE_URL = "https://quick-note-app-backend-38i17geyo-tilak-dalais-projects.vercel.app";

const NOTES_API = `${API_BASE_URL}/api/notes`;
const MAX_LEN = 2000;


// ============================================================
// Elements
// ============================================================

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

let authMode = "login";


// ============================================================
// Small Helpers
// ============================================================

function showError(el, message) {
  el.textContent = message;
  el.hidden = false;
}


function clearError(el) {
  el.hidden = true;
  el.textContent = "";
}


function formatTimestamp(isoString) {
  const date = new Date(isoString + "Z");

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
  charCount.textContent =
    `${noteInput.value.length} / ${MAX_LEN}`;
}


// ============================================================
// Auth Screen <-> App Screen
// ============================================================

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
  clearError(formError);
}


function setAuthMode(mode) {
  authMode = mode;

  authTabs.forEach((tab) => {
    tab.classList.toggle(
      "active",
      tab.dataset.mode === mode
    );
  });

  authSubmitLabel.textContent =
    mode === "login"
      ? "Log in"
      : "Create account";

  passwordInput.setAttribute(
    "autocomplete",
    mode === "login"
      ? "current-password"
      : "new-password"
  );

  clearError(authError);
}


authTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    setAuthMode(tab.dataset.mode);
  });
});


// ============================================================
// Check Backend Connection
// ============================================================

async function checkBackend() {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/health`,
      {
        method: "GET"
      }
    );

    if (!response.ok) {
      throw new Error("Backend returned an error");
    }

    const data = await response.json();

    console.log("Backend connected:", data);

    return true;

  } catch (error) {

    console.error(
      "Backend connection failed:",
      error
    );

    return false;
  }
}


// ============================================================
// Authentication API
// ============================================================

async function checkSession() {

  try {

    const res = await fetch(
      `${API_BASE_URL}/api/me`,
      {
        method: "GET",
        credentials: "include"
      }
    );

    if (res.ok) {

      const user = await res.json();

      showApp(user.username);

    } else {

      showAuth();
    }

  } catch (err) {

    console.error(
      "Session check failed:",
      err
    );

    showAuth();
  }
}


// ============================================================
// Login / Signup
// ============================================================

authForm.addEventListener(
  "submit",
  async (e) => {

    e.preventDefault();

    clearError(authError);

    const username =
      usernameInput.value.trim();

    const password =
      passwordInput.value;

    if (!username || !password) {

      showError(
        authError,
        "Enter a username and password."
      );

      return;
    }

    authSubmit.disabled = true;

    const endpoint =
      authMode === "login"
        ? `${API_BASE_URL}/api/login`
        : `${API_BASE_URL}/api/signup`;


    try {

      console.log(
        "Sending request to:",
        endpoint
      );


      const res = await fetch(
        endpoint,
        {
          method: "POST",

          credentials: "include",

          headers: {
            "Content-Type":
              "application/json"
          },

          body: JSON.stringify({
            username,
            password
          })
        }
      );


      let data = {};

      try {

        data = await res.json();

      } catch (jsonError) {

        console.error(
          "Invalid JSON response:",
          jsonError
        );
      }


      if (!res.ok) {

        showError(
          authError,
          data.error ||
          `Server error (${res.status})`
        );

        return;
      }


      console.log(
        "Authentication successful:",
        data
      );


      showApp(data.username);


    } catch (err) {

      console.error(
        "Login/signup error:",
        err
      );


      showError(
        authError,
        "Couldn't reach the server. Check your connection."
      );

    } finally {

      authSubmit.disabled = false;
    }
  }
);


// ============================================================
// Logout// Quick Note — frontend logic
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

// ============================================================

logoutBtn.addEventListener(
  "click",
  async () => {

    try {

      await fetch(
        `${API_BASE_URL}/api/logout`,
        {
          method: "POST",
          credentials: "include"
        }
      );

    } catch (err) {

      console.error(
        "Logout error:",
        err
      );
    }

    showAuth();
  }
);


// ============================================================
// Notes Rendering
// ============================================================

function renderNotes(notes) {

  notesList.innerHTML = "";

  noteCount.textContent =
    notes.length;

  emptyState.hidden =
    notes.length !== 0;


  for (const note of notes) {

    const card =
      document.createElement("div");

    card.className =
      "note-card";

    card.dataset.id =
      note.id;


    card.innerHTML = `
      <p class="note-content">
        ${escapeHtml(note.content)}
      </p>

      <span class="note-meta">
        ${formatTimestamp(note.created_at)}
      </span>

      <button
        class="note-delete"
        type="button"
        aria-label="Delete note"
        title="Delete note"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <path
            d="M3 6h18
               M8 6V4a2 2 0 0 1 2-2h4
               a2 2 0 0 1 2 2v2
               m3 0-1 14a2 2 0 0 1-2 2H7
               a2 2 0 0 1-2-2L4 6h16z"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
    `;


    card
      .querySelector(".note-delete")
      .addEventListener(
        "click",
        () => deleteNote(note.id)
      );


    notesList.appendChild(card);
  }
}


// ============================================================
// Load Notes
// ============================================================

async function loadNotes() {

  clearError(formError);

  try {

    const res = await fetch(
      NOTES_API,
      {
        method: "GET",
        credentials: "include"
      }
    );


    if (res.status === 401) {

      showAuth();

      return;
    }


    if (!res.ok) {

      throw new Error(
        `Failed to load notes: ${res.status}`
      );
    }


    const notes =
      await res.json();


    renderNotes(notes);


  } catch (err) {

    console.error(
      "Load notes error:",
      err
    );


    showError(
      formError,
      "Couldn't load your notes. Check the server connection."
    );
  }
}


// ============================================================
// Save Note
// ============================================================

async function saveNote() {

  const content =
    noteInput.value.trim();


  clearError(formError);


  if (!content) {

    showError(
      formError,
      "Write something before saving."
    );

    noteInput.focus();

    return;
  }


  if (content.length > MAX_LEN) {

    showError(
      formError,
      `Note is too long. Maximum ${MAX_LEN} characters.`
    );

    return;
  }


  saveBtn.disabled = true;


  try {

    const res = await fetch(
      NOTES_API,
      {
        method: "POST",

        credentials: "include",

        headers: {
          "Content-Type":
            "application/json"
        },

        body: JSON.stringify({
          content
        })
      }
    );


    if (res.status === 401) {

      showAuth();

      return;
    }


    let data = {};

    try {

      data = await res.json();

    } catch (error) {

      console.error(
        "Invalid server response:",
        error
      );
    }


    if (!res.ok) {

      showError(
        formError,
        data.error ||
        `Something went wrong (${res.status}).`
      );

      return;
    }


    noteInput.value = "";

    updateCharCount();

    await loadNotes();

    noteInput.focus();


  } catch (err) {

    console.error(
      "Save note error:",
      err
    );


    showError(
      formError,
      "Couldn't reach the server. Check your connection."
    );


  } finally {

    saveBtn.disabled = false;
  }
}


// ============================================================
// Delete Note
// ============================================================

async function deleteNote(id) {

  const card =
    notesList.querySelector(
      `[data-id="${id}"]`
    );


  if (card) {
    card.style.opacity = "0.4";
  }


  try {

    const res = await fetch(
      `${NOTES_API}/${id}`,
      {
        method: "DELETE",
        credentials: "include"
      }
    );


    if (res.status === 401) {

      showAuth();

      return;
    }


    if (!res.ok) {

      throw new Error(
        `Delete failed: ${res.status}`
      );
    }


    await loadNotes();


  } catch (err) {

    console.error(
      "Delete note error:",
      err
    );


    showError(
      formError,
      "Couldn't delete that note. Try again."
    );


    if (card) {
      card.style.opacity = "1";
    }
  }
}


// ============================================================
// Events
// ============================================================

noteInput.addEventListener(
  "input",
  () => {

    updateCharCount();

    clearError(formError);
  }
);


noteInput.addEventListener(
  "keydown",
  (e) => {

    if (
      (e.metaKey || e.ctrlKey) &&
      e.key === "Enter"
    ) {

      saveNote();
    }
  }
);


saveBtn.addEventListener(
  "click",
  saveNote
);


// ============================================================
// Initialize Application
// ============================================================

async function initializeApp() {

  console.log(
    "Quick Note frontend starting..."
  );

  console.log(
    "Backend URL:",
    API_BASE_URL
  );


  updateCharCount();


  const backendOnline =
    await checkBackend();


  if (!backendOnline) {

    showError(
      authError,
      "Backend server is unavailable. Please try again later."
    );

    return;
  }


  await checkSession();
}


initializeApp();
