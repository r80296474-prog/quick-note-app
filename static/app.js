// Calls your Flask API and returns { ok, status, data }. It never throws, so one place handles every error.
async function api(method, url, body) {
  const options = { method, headers: {} };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  try {
    const res = await fetch(url, options);
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, data: { error: "Cannot reach the server. Is it running?" } };
  }
}

// Picks a readable message from an error reply such as {"error": "..."} or {"errors": {"name": "..."}}.
function errorText(data) {
  if (data && typeof data.error === "string") return data.error;
  if (data && data.errors && typeof data.errors === "object") return Object.values(data.errors).join(" ");
  return "Something went wrong. Please try again.";
}

// Quick Notes frontend logic.
const form = document.getElementById("note-form");
const textBox = document.getElementById("note-text");
const saveButton = document.getElementById("save");
const message = document.getElementById("message");
const list = document.getElementById("notes");
const empty = document.getElementById("empty");
const charCount = document.getElementById("char-count");
const noteCount = document.getElementById("note-count");

const MAX_LENGTH = 1000;

function showMessage(text, isError) {
  message.textContent = text;
  if (!text) {
    message.className = "muted";
  } else {
    message.className = isError ? "error" : "success";
  }
}

function updateCharCount() {
  if (!charCount) return;
  const len = textBox.value.length;
  charCount.textContent = `${len} / ${MAX_LENGTH}`;
  charCount.classList.toggle("over-limit", len > MAX_LENGTH);
}

function formatTimestamp(utcTimestamp) {
  if (!utcTimestamp || typeof utcTimestamp !== "string") return "";
  // SQLite CURRENT_TIMESTAMP returns UTC in "YYYY-MM-DD HH:MM:SS" format.
  const iso = utcTimestamp.includes("T") ? utcTimestamp : utcTimestamp.replace(" ", "T") + "Z";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return utcTimestamp;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function renderNotes(notes) {
  list.replaceChildren();
  empty.hidden = notes.length > 0;
  if (noteCount) {
    noteCount.textContent = `${notes.length} ${notes.length === 1 ? "note" : "notes"}`;
  }

  for (const note of notes) {
    const li = document.createElement("li");
    li.className = "note-card";

    const body = document.createElement("p");
    body.className = "note-text";
    body.textContent = note.text;

    const time = document.createElement("small");
    time.className = "note-time";
    time.textContent = formatTimestamp(note.created_at);

    
   const deleteButton = document.createElement("button");
deleteButton.textContent = "Delete";
deleteButton.addEventListener("click", () => deleteNote(note.id));
li.append(body, time, deleteButton); 
    list.appendChild(li);
  }
}

async function loadNotes() {
  const result = await api("GET", "/notes");
  if (result.ok && Array.isArray(result.data)) {
    renderNotes(result.data);
  } else {
    showMessage(errorText(result.data), true);
  }
}

textBox.addEventListener("input", () => {
  updateCharCount();
  if (message.className === "error" || message.className === "success") {
    showMessage("", false);
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();            // stops the browser from reloading the page
  saveButton.disabled = true;
  try {
    const result = await api("POST", "/notes", { text: textBox.value });
    if (result.ok) {
      textBox.value = "";
      updateCharCount();
      showMessage("Saved", false);
      await loadNotes();
    } else {
      showMessage(errorText(result.data), true);
    }
  } finally {
    saveButton.disabled = false;
  }
});

updateCharCount();
loadNotes();
async function deleteNote(noteId) {
  const result = await api("DELETE", `/notes/${noteId}`);
  if (result.ok) {
    showMessage("Note deleted successfully.", false);
    await loadNotes();
  } else {
    showMessage(errorText(result.data), true);
  }
}


