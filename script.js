/* =========================================================
   FIS – Prayer & Praising Points
   Storage: Firebase Firestore (shared, works on GitHub Pages)
   Fallback: browser localStorage (this device only) when
   Firebase is not configured yet.
   ========================================================= */

/* 1) PASTE YOUR FIREBASE WEB CONFIG HERE (see README.md) */
const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

/* 2) Categories shown in the dropdown and in the report. Add more if needed. */
const CATEGORIES = ["Students", "Graduates"];

const COLLECTION = "prayerRequests";
const MONTHS = ["January","February","March","April","May","June",
                "July","August","September","October","November","December"];

const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, "0");

/* ---------- Storage layer ---------- */
let store;

async function initStore() {
  const configured = firebaseConfig.apiKey && firebaseConfig.projectId;

  if (configured) {
    try {
      const V = "10.12.2";
      const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
      const fs = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
      const db = fs.getFirestore(initializeApp(firebaseConfig));

      store = {
        mode: "cloud",
        async add(rec) {
          await fs.addDoc(fs.collection(db, COLLECTION), { ...rec, createdAt: fs.serverTimestamp() });
        },
        async list(monthKey) {
          const q = fs.query(fs.collection(db, COLLECTION), fs.where("month", "==", monthKey));
          const snap = await fs.getDocs(q);
          return snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0));
        }
      };
      $("modeNote").textContent = "";
      return;
    } catch (err) {
      console.error("Firebase failed, using local storage instead:", err);
    }
  }

  // Fallback: localStorage
  const KEY = "fis-prayer-requests";
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  store = {
    mode: "local",
    async add(rec) {
      const all = read();
      all.push({ ...rec, id: crypto.randomUUID?.() ?? String(Date.now()), createdAt: { seconds: Date.now() / 1000 } });
      localStorage.setItem(KEY, JSON.stringify(all));
    },
    async list(monthKey) {
      return read().filter((r) => r.month === monthKey);
    }
  };
  $("modeNote").textContent =
    "Demo mode: requests are saved only in this browser. Add your Firebase config in script.js to share them with everyone.";
}

/* ---------- UI setup ---------- */
function setupForm() {
  const now = new Date();
  $("prayerMonth").value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;

  const cat = $("category");
  CATEGORIES.forEach((c) => cat.add(new Option(c, c)));

  const yearSel = $("viewYear");
  for (let y = now.getFullYear() + 1; y >= 2024; y--) yearSel.add(new Option(y, y));
  yearSel.value = now.getFullYear();

  const monthSel = $("viewMonth");
  MONTHS.forEach((m, i) => monthSel.add(new Option(m, i + 1)));
  monthSel.value = now.getMonth() + 1;
}

function showMsg(text, type) {
  const el = $("formMsg");
  el.textContent = text;
  el.className = "msg " + (type || "");
}

/* ---------- Submit ---------- */
async function onSubmit(e) {
  e.preventDefault();

  const rec = {
    month: $("prayerMonth").value,
    name: $("fullName").value.trim(),
    category: $("category").value,
    course: $("course").value.trim(),
    praising: $("praising").value.trim(),
    prayer: $("prayer").value.trim()
  };

  if (!rec.month || !rec.name || !rec.category || !rec.course) {
    return showMsg("Please fill in the month, name, category and course / designation.", "err");
  }
  if (!rec.praising && !rec.prayer) {
    return showMsg("Add at least one praising point or prayer point.", "err");
  }

  const btn = $("submitBtn");
  btn.disabled = true;
  showMsg("Submitting…");

  try {
    await store.add(rec);
    showMsg("Thank you! Your requests were submitted.", "ok");
    ["fullName", "course", "praising", "prayer"].forEach((id) => ($(id).value = ""));
    $("category").selectedIndex = 0;

    // Jump the viewer to the month just submitted
    const [y, m] = rec.month.split("-");
    if ([...$("viewYear").options].some((o) => o.value === y)) $("viewYear").value = y;
    $("viewMonth").value = String(Number(m));
    await renderReport();
  } catch (err) {
    console.error(err);
    showMsg("Could not submit. Check your connection and try again.", "err");
  } finally {
    btn.disabled = false;
  }
}

/* ---------- Report ---------- */
function cell(text, className) {
  const td = document.createElement("td");
  if (className) td.className = className;
  td.textContent = text; // textContent keeps user input safe from HTML injection
  return td;
}

function buildTable(rows) {
  const wrap = document.createElement("div");
  wrap.className = "table-scroll";
  const table = document.createElement("table");

  const head = table.createTHead().insertRow();
  ["S. No.", "Full Name", "Praising Points", "Prayer Points"].forEach((h) => {
    const th = document.createElement("th");
    th.textContent = h;
    head.appendChild(th);
  });

  const body = table.createTBody();
  if (!rows.length) {
    const tr = body.insertRow();
    const td = cell("No requests submitted.", "empty");
    td.colSpan = 4;
    tr.appendChild(td);
  } else {
    rows.forEach((r, i) => {
      const tr = body.insertRow();
      tr.appendChild(cell(String(i + 1)));
      tr.appendChild(cell(r.course ? `${r.name} (${r.course})` : r.name));
      tr.appendChild(cell(r.praising || "–", "cell-text"));
      tr.appendChild(cell(r.prayer || "–", "cell-text"));
    });
  }
  wrap.appendChild(table);
  return wrap;
}

async function renderReport() {
  const year = $("viewYear").value;
  const month = Number($("viewMonth").value);
  const key = `${year}-${pad(month)}`;

  $("reportMonth").textContent = `${MONTHS[month - 1]} ${year}`;
  const box = $("reportTables");
  box.textContent = "Loading…";

  let rows = [];
  try {
    rows = await store.list(key);
  } catch (err) {
    console.error(err);
    box.textContent = "Could not load requests. Please try again.";
    return;
  }

  box.textContent = "";
  const known = new Set(CATEGORIES);
  const groups = [...CATEGORIES];
  rows.forEach((r) => { if (!known.has(r.category)) { known.add(r.category); groups.push(r.category); } });

  groups.forEach((g) => {
    const h = document.createElement("h4");
    h.className = "group-title";
    h.textContent = g;
    box.appendChild(h);
    box.appendChild(buildTable(rows.filter((r) => r.category === g)));
  });
}

/* ---------- Print / PDF ---------- */
async function onPrint() {
  await renderReport();
  window.print(); // choose "Save as PDF" in the print dialog
}

/* ---------- Start ---------- */
(async function main() {
  setupForm();
  await initStore();
  $("requestForm").addEventListener("submit", onSubmit);
  $("viewBtn").addEventListener("click", renderReport);
  $("printBtn").addEventListener("click", onPrint);
  renderReport();
})();
