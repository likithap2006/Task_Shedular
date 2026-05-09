// ============================================================
//  TaskFlow — app.js  (Firebase v9 Modular SDK)
//  Replace the firebaseConfig object below with YOUR project's
//  config from: Firebase Console → Project Settings → Your apps
// ============================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ─── 🔥 YOUR FIREBASE CONFIG ────────────────────────────────
// Go to: Firebase Console → Your Project → Project Settings
// → Under "Your apps" → "Firebase SDK snippet" → Config
const firebaseConfig = {
    apiKey: "AIzaSyA88TVMBZ5AZDSiZQ2i7yaftV-fFMrfIGM",
    authDomain: "taskshedular-95e4b.firebaseapp.com",
    projectId: "taskshedular-95e4b",
    storageBucket: "taskshedular-95e4b.firebasestorage.app",
    messagingSenderId: "207826658610",
    appId: "1:207826658610:web:247ff3bbd0e88f6c97e32b",
    measurementId: "G-SE6XTPFWB0"
  };
// ────────────────────────────────────────────────────────────

const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);

let currentUser   = null;
let allTasks      = [];   // local cache for search/filter

// ──────────────── AUTH STATE LISTENER ────────────────────────
onAuthStateChanged(auth, user => {
  if (user) {
    currentUser = user;
    showDashboard(user);
    loadTasks();
  } else {
    currentUser = null;
    showAuthScreen();
  }
});

// ──────────────── HELPERS ─────────────────────────────────────
function showAuthScreen() {
  document.getElementById("auth-screen").style.display = "flex";
  document.getElementById("dashboard").classList.add("hidden");
}

function showDashboard(user) {
  document.getElementById("auth-screen").style.display = "none";
  document.getElementById("dashboard").classList.remove("hidden");

  const name  = user.displayName || user.email.split("@")[0];
  const initl = name.charAt(0).toUpperCase();

  document.getElementById("sidebar-name").textContent  = name;
  document.getElementById("sidebar-email").textContent = user.email;
  document.getElementById("sidebar-avatar").textContent = initl;
  document.getElementById("topbar-name").textContent   = name;

  // greeting by time (IST)
  const hour = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }) | 0;
  document.getElementById("greeting-time").textContent =
    hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
}

function authMsg(text, type) {
  const el = document.getElementById("auth-msg");
  el.textContent   = text;
  el.className     = "auth-msg " + type;
}

function showToast(msg, type = "success") {
  const t = document.getElementById("toast");
  t.innerHTML = `<i class="fa-solid ${type === "success" ? "fa-circle-check" : "fa-circle-xmark"}"></i> ${msg}`;
  t.className = "toast show " + type;
  setTimeout(() => (t.className = "toast"), 3200);
}

// ──────────────── AUTH FUNCTIONS ─────────────────────────────
window.switchTab = (tab) => {
  document.querySelectorAll(".tab-btn").forEach(b  => b.classList.remove("active"));
  document.querySelectorAll(".form-panel").forEach(p => p.classList.remove("active"));
  document.getElementById("tab-" + tab).classList.add("active");
  document.getElementById(tab + "-form").classList.add("active");
  document.getElementById("auth-msg").className = "auth-msg";
};

window.togglePw = (id) => {
  const inp = document.getElementById(id);
  const icon = inp.nextElementSibling.querySelector("i");
  if (inp.type === "password") {
    inp.type = "text";
    icon.className = "fa-solid fa-eye-slash";
  } else {
    inp.type = "password";
    icon.className = "fa-solid fa-eye";
  }
};

window.registerUser = async () => {
  const name  = document.getElementById("reg-name").value.trim();
  const email = document.getElementById("reg-email").value.trim();
  const pw    = document.getElementById("reg-password").value;

  if (!name || !email || !pw) return authMsg("Please fill all fields.", "error");
  if (pw.length < 6)          return authMsg("Password must be at least 6 characters.", "error");

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, pw);
    await updateProfile(cred.user, { displayName: name });
    authMsg("Account created! Redirecting…", "success");
  } catch (e) {
    authMsg(firebaseErrMsg(e.code), "error");
  }
};

window.loginUser = async () => {
  const email = document.getElementById("login-email").value.trim();
  const pw    = document.getElementById("login-password").value;

  if (!email || !pw) return authMsg("Please fill all fields.", "error");

  try {
    await signInWithEmailAndPassword(auth, email, pw);
  } catch (e) {
    authMsg(firebaseErrMsg(e.code), "error");
  }
};

window.logoutUser = async () => {
  await signOut(auth);
  allTasks = [];
};

function firebaseErrMsg(code) {
  const map = {
    "auth/email-already-in-use":   "This email is already registered.",
    "auth/invalid-email":          "Invalid email address.",
    "auth/weak-password":          "Password is too weak.",
    "auth/user-not-found":         "No account found with this email.",
    "auth/wrong-password":         "Incorrect password.",
    "auth/invalid-credential":     "Invalid credentials. Please try again.",
    "auth/too-many-requests":      "Too many attempts. Please wait a moment.",
  };
  return map[code] || "Something went wrong. Please try again.";
}

// ──────────────── DAY AUTO-FILL ───────────────────────────────
window.autoFillDay = () => {
  const dateVal = document.getElementById("task-date").value;
  if (!dateVal) return;

  // Parse as local date (India)
  const [y, m, d] = dateVal.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const days = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  document.getElementById("task-day").value = days[date.getDay()];
};

// ──────────────── CLEAR FORM ─────────────────────────────────
window.clearForm = () => {
  ["task-name","task-desc","task-date","task-day","task-time"].forEach(id => {
    document.getElementById(id).value = "";
  });
};

// ──────────────── ADD TASK ────────────────────────────────────
window.addTask = async () => {
  const name = document.getElementById("task-name").value.trim();
  const desc = document.getElementById("task-desc").value.trim();
  const date = document.getElementById("task-date").value;
  const day  = document.getElementById("task-day").value;
  const time = document.getElementById("task-time").value;

  if (!name)  return showToast("Task name is required.", "error");
  if (!date)  return showToast("Deadline date is required.", "error");
  if (!time)  return showToast("Deadline time is required.", "error");
  if (!day)   return showToast("Please select a valid date first.", "error");

  try {
    const docRef = await addDoc(collection(db, "tasks"), {
      uid:       currentUser.uid,
      name,
      desc,
      date,
      day,
      time,
      createdAt: serverTimestamp()
    });

    allTasks.push({ id: docRef.id, name, desc, date, day, time });
    renderTable(allTasks);
    updateStats();
    clearForm();
    showToast("Task added successfully! ✅");
  } catch (e) {
    showToast("Failed to add task: " + e.message, "error");
  }
};

// ──────────────── LOAD TASKS ──────────────────────────────────
async function loadTasks() {
  if (!currentUser) return;
  try {
    const q     = query(
      collection(db, "tasks"),
      where("uid", "==", currentUser.uid),
      orderBy("createdAt", "asc")
    );
    const snap  = await getDocs(q);
    allTasks    = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderTable(allTasks);
    updateStats();
  } catch (e) {
    // If index not yet built, fall back without orderBy
    const q2    = query(collection(db, "tasks"), where("uid", "==", currentUser.uid));
    const snap2 = await getDocs(q2);
    allTasks    = snap2.docs.map(d => ({ id: d.id, ...d.data() }));
    renderTable(allTasks);
    updateStats();
  }
}

// ──────────────── MARK DONE / DELETE ─────────────────────────
window.markDone = async (taskId) => {
  try {
    await deleteDoc(doc(db, "tasks", taskId));
    allTasks  = allTasks.filter(t => t.id !== taskId);

    // Animate row out
    const row = document.querySelector(`tr[data-id="${taskId}"]`);
    if (row) {
      row.style.transition = "opacity 0.4s, transform 0.4s";
      row.style.opacity    = "0";
      row.style.transform  = "translateX(40px)";
      setTimeout(() => {
        renderTable(allTasks);
        updateStats();
      }, 420);
    } else {
      renderTable(allTasks);
      updateStats();
    }

    showToast("Task marked as completed! 🎉");
  } catch (e) {
    showToast("Error: " + e.message, "error");
  }
};

// ──────────────── RENDER TABLE ────────────────────────────────
function renderTable(tasks) {
  const tbody = document.getElementById("task-body");
  const empty = document.getElementById("empty-state");

  if (!tasks || tasks.length === 0) {
    tbody.innerHTML = "";
    empty.classList.add("show");
    return;
  }

  empty.classList.remove("show");

  const now = new Date();
  tbody.innerHTML = tasks.map((t, i) => {
    // Build deadline datetime for overdue check
    const deadlineStr = `${t.date}T${t.time || "23:59"}`;
    const deadline    = new Date(deadlineStr);
    const isOverdue   = deadline < now;

    const statusBadge = isOverdue
      ? `<span class="status-badge overdue"><i class="fa-solid fa-triangle-exclamation"></i> Overdue</span>`
      : `<span class="status-badge pending"><i class="fa-solid fa-hourglass-half"></i> Pending</span>`;

    const formattedDate = t.date
      ? new Date(t.date + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
      : "—";

    const formattedTime = t.time
      ? new Date(`2000-01-01T${t.time}`).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })
      : "—";

    return `
      <tr data-id="${t.id}">
        <td><span class="row-num">${i + 1}</span></td>
        <td>${escHtml(t.name)}</td>
        <td>${t.desc ? escHtml(t.desc) : '<span style="color:var(--border)">—</span>'}</td>
        <td>${formattedDate}</td>
        <td><span class="day-badge">${escHtml(t.day)}</span></td>
        <td>${formattedTime}</td>
        <td>${statusBadge}</td>
        <td>
          <button class="btn-done" onclick="markDone('${t.id}')">
            <i class="fa-solid fa-check"></i> Completed
          </button>
        </td>
      </tr>`;
  }).join("");
}

// ──────────────── SEARCH / FILTER ────────────────────────────
window.filterTasks = () => {
  const q   = document.getElementById("search-input").value.toLowerCase();
  const filtered = allTasks.filter(t =>
    t.name.toLowerCase().includes(q) ||
    (t.desc && t.desc.toLowerCase().includes(q)) ||
    t.day.toLowerCase().includes(q)
  );
  renderTable(filtered);
};

// ──────────────── STATS ───────────────────────────────────────
function updateStats() {
  const now   = new Date();
  const done  = 0; // tracked via completed count — not stored
  const total = allTasks.length;
  document.getElementById("stat-done").textContent    = done;
  document.getElementById("stat-pending").textContent = total;
}

// ──────────────── UTILS ───────────────────────────────────────
function escHtml(str) {
  return String(str)
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;");
}
