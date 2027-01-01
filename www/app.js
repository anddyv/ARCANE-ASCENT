// ONLINE LEADERBOARD CONFIG (Optional)
// Paste your free Firebase Realtime Database URL here (e.g. "https://your-app-default-rtdb.firebaseio.com")
// Leave empty to use local-only mode.
const FIREBASE_DB_URL = "https://arcane-steps-default-rtdb.firebaseio.com";

const RANKS = [
  { name: "Goblin", min: 0 },
  { name: "Squire", min: 5000 },
  { name: "Apprentice", min: 15000 },
  { name: "Conjurer", min: 30000 },
  { name: "Enchanter", min: 55000 },
  { name: "Sorcerer", min: 90000 },
  { name: "Warlock", min: 140000 },
  { name: "Wizard", min: 210000 },
  { name: "Archmage", min: 300000 }
];

const FEATS = [
  { id: "first_spark", icon: "✨", title: "First Spark", desc: "Log your very first steps.", check: u => u.steps > 0 },
  { id: "potion_brewer", icon: "🧪", title: "Potion Brewer", desc: "5,000 steps in one day.", check: u => u.todaySteps >= 5000 },
  { id: "crystal_gazer", icon: "🔮", title: "Crystal Gazer", desc: "10,000 steps in one day.", check: u => u.todaySteps >= 10000 },
  { id: "true_aim", icon: "🎯", title: "True Aim", desc: "Reach your daily steps goal.", check: u => u.todaySteps >= u.goal },
  { id: "candle_keeper", icon: "🕯️", title: "Candle Keeper", desc: "Log steps 3 days in a row.", check: u => u.bestStreak >= 3 },
  { id: "moon_cycle", icon: "🌙", title: "Moon Cycle", desc: "Log steps 7 days in a row.", check: u => u.bestStreak >= 7 },
  { id: "stormcaller", icon: "⚡", title: "Stormcaller", desc: "Hit your steps goal 3 days in a row.", check: u => u.perfectDays >= 3 },
  { id: "dragons_surge", icon: "🐉", title: "Dragon's Surge", desc: "Reach 50,000 total steps.", check: u => u.steps >= 50000 },
  { id: "robed_last", icon: "📜", title: "Robed at Last", desc: "Reach the rank of Apprentice.", check: u => u.steps >= 15000 },
  { id: "archmage_asc", icon: "👑", title: "Archmage Ascendant", desc: "Reach the rank of Archmage.", check: u => u.steps >= 300000 },
  { id: "ritualist", icon: "🕰️", title: "Ritualist", desc: "Create your first ritual.", check: u => u.rituals.length >= 1 },
  { id: "ten_seals", icon: "☑️", title: "Ten Seals", desc: "Finish rituals 10 times in total.", check: u => u.ritualCheckins >= 10 },
  { id: "hundred_seals", icon: "🏛️", title: "Hundred Seals", desc: "Finish rituals 100 times in total.", check: u => u.ritualCheckins >= 100 },
  { id: "unbroken_week", icon: "🔥", title: "Unbroken Week", desc: "Keep any ritual going 7 days in a row.", check: u => u.bestStreak >= 7 },
  { id: "month_disc", icon: "🗝️", title: "Month of Discipline", desc: "Keep any ritual going 30 days in a row.", check: u => u.bestStreak >= 30 },
  { id: "perfect_day", icon: "🌟", title: "Perfect Day", desc: "Finish every ritual AND your steps goal in one day.", check: u => u.perfectDays >= 1 },
  { id: "questbound", icon: "🗡️", title: "Questbound", desc: "Complete your first quest.", check: u => u.quests.filter(q => q.done).length >= 1 },
  { id: "hero_realm", icon: "🏰", title: "Hero of the Realm", desc: "Complete 5 quests.", check: u => u.quests.filter(q => q.done).length >= 5 }
];

const USERS_KEY = "arcane_users_v2";
const SESSION_KEY = "arcane_session_v2";
let isLogin = true;
let tracking = false;
let lastPeak = 0;

function emptyUser(password) {
  return {
    password,
    steps: 0,
    todaySteps: 0,
    goal: 10000,
    mana: 0,
    ritualCheckins: 0,
    bestStreak: 0,
    perfectDays: 0,
    rituals: [],
    quests: [],
    week: [false, false, false, false, false, false, false]
  };
}

function loadUser(name) {
  if (!name) return null;
  const users = loadUsers();
  if (users[name]) return users[name];
  const lower = String(name).toLowerCase();
  const key = Object.keys(users).find(k => k.toLowerCase() === lower);
  return key ? users[key] : null;
}
function loadUsers() {
  return JSON.parse(localStorage.getItem(USERS_KEY) || "{}");
}
function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}
function getSession() {
  return localStorage.getItem(SESSION_KEY);
}
function getRank(steps) {
  let current = RANKS[0];
  let next = null;
  for (let i = 0; i < RANKS.length; i++) {
    if (steps >= RANKS[i].min) {
      current = RANKS[i];
      next = RANKS[i + 1] || null;
    }
  }
  return { current, next };
}

async function syncUserToCloud(username, userData) {
  if (!FIREBASE_DB_URL) return;
  try {
    const safeName = encodeURIComponent(username.toLowerCase());
    await fetch(`${FIREBASE_DB_URL}/players/${safeName}.json`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: username,
        steps: userData.steps,
        rank: getRank(userData.steps).current.name,
        updatedAt: Date.now()
      })
    });
  } catch (e) {}
}

async function fetchGuildPlayers() {
  if (!FIREBASE_DB_URL) {
    const local = loadUsers();
    return Object.entries(local).map(([name, u]) => ({
      name,
      steps: u.steps,
      rank: getRank(u.steps).current.name
    })).sort((a, b) => b.steps - a.steps);
  }
  try {
    const res = await fetch(`${FIREBASE_DB_URL}/players.json`);
    const data = await res.json();
    if (!data) return [];
    return Object.values(data).sort((a, b) => b.steps - a.steps);
  } catch (e) {
    return [];
  }
}

// Auth
const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");
const authBtn = document.getElementById("auth-btn");
const authForm = document.getElementById("auth-form");
const authError = document.getElementById("auth-error");

tabLogin.onclick = () => {
  isLogin = true;
  tabLogin.classList.add("active");
  tabRegister.classList.remove("active");
  authBtn.textContent = "Enter the Guild";
  authError.textContent = "";
};
tabRegister.onclick = () => {
  isLogin = false;
  tabRegister.classList.add("active");
  tabLogin.classList.remove("active");
  authBtn.textContent = "Join the Guild";
  authError.textContent = "";
};

authForm.onsubmit = async (e) => {
  e.preventDefault();
  const name = document.getElementById("username").value.trim();
  const pass = document.getElementById("password").value;
  if (!name || !pass) return;
  const users = loadUsers();
  if (isLogin) {
    if (!users[name] || users[name].password !== pass) {
      authError.textContent = "Invalid mage name or password.";
      return;
    }
  } else {
    if (users[name]) {
      authError.textContent = "That mage name is already taken.";
      return;
    }
    users[name] = emptyUser(pass);
    saveUsers(users);
    await syncUserToCloud(name, users[name]);
  }
  localStorage.setItem(SESSION_KEY, name);
  authForm.reset();
  authError.textContent = "";
  render();
};

document.getElementById("logout-btn").onclick = () => {
  stopSensor();
  localStorage.removeItem(SESSION_KEY);
  render();
};

// Bottom Nav
document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.add("hidden"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.remove("hidden");
    if (btn.dataset.tab === "guild") renderGuild();
  };
});

// Steps & Sensor
function addSteps(count) {
  const user = getSession();
  if (!user || count <= 0) return;
  const users = loadUsers();
  const u = users[user];
  if (!u) return;
  u.steps += count;
  u.todaySteps += count;
  u.mana = Math.floor(u.steps / 100);
  const dayIdx = (new Date().getDay() + 6) % 7;
  u.week[dayIdx] = true;
  if (u.todaySteps >= u.goal && u.rituals.every(r => r.done)) {
    u.perfectDays = Math.max(u.perfectDays, 1);
  }
  saveUsers(users);
  syncUserToCloud(user, u);
  render();
}

function onMotion(e) {
  const a = e.accelerationIncludingGravity;
  if (!a) return;
  const mag = Math.sqrt((a.x || 0) ** 2 + (a.y || 0) ** 2 + (a.z || 0) ** 2);
  const now = Date.now();
  if (mag > 12.5 && now - lastPeak > 350) {
    lastPeak = now;
    addSteps(1);
  }
}

function startSensor() {
  const enable = () => {
    window.addEventListener("devicemotion", onMotion);
    tracking = true;
    updateSensorUI();
  };
  if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
    DeviceMotionEvent.requestPermission().then(res => { if (res === "granted") enable(); });
  } else {
    enable();
  }
}
function stopSensor() {
  window.removeEventListener("devicemotion", onMotion);
  tracking = false;
  updateSensorUI();
}
function updateSensorUI() {
  document.getElementById("toggle-sensor").textContent = tracking ? "⏸ Stop step sensor" : "🔄 Sync steps from phone";
  document.getElementById("sensor-status").textContent = tracking ? "Live sensor active: walk to earn steps." : "Synced: tap to start live step sensor.";
}

document.getElementById("toggle-sensor").onclick = () => tracking ? stopSensor() : startSensor();
document.getElementById("save-goal-btn").onclick = () => {
  const user = getSession();
  const val = parseInt(document.getElementById("goal-input").value, 10);
  if (!user || !(val >= 100)) return;
  const users = loadUsers();
  users[user].goal = val;
  saveUsers(users);
  document.getElementById("goal-input").value = "";
  render();
};

// Rituals
document.getElementById("new-ritual-btn").onclick = () => {
  document.getElementById("new-ritual-box").classList.toggle("hidden");
};
document.getElementById("save-ritual-btn").onclick = () => {
  const user = getSession();
  const title = document.getElementById("new-ritual-input").value.trim();
  if (!user || !title) return;
  const users = loadUsers();
  users[user].rituals.push({ title, done: false });
  saveUsers(users);
  document.getElementById("new-ritual-input").value = "";
  document.getElementById("new-ritual-box").classList.add("hidden");
  render();
};

// Quests
document.getElementById("add-quest-btn").onclick = () => {
  const user = getSession();
  const title = document.getElementById("quest-title").value.trim();
  const date = document.getElementById("quest-date").value;
  if (!user || !title) return;
  const users = loadUsers();
  users[user].quests.push({ title, date, done: false });
  saveUsers(users);
  document.getElementById("quest-title").value = "";
  document.getElementById("quest-date").value = "";
  render();
};

// Reset
document.getElementById("reset-btn").onclick = () => {
  const user = getSession();
  if (!user) return;
  if (!confirm("Reset all steps, rituals, and quests back to Goblin?")) return;
  const users = loadUsers();
  const pass = users[user].password;
  users[user] = emptyUser(pass);
  saveUsers(users);
  syncUserToCloud(user, users[user]);
  render();
};

document.getElementById("refresh-guild-btn").onclick = () => renderGuild();

async function renderGuild() {
  const badge = document.getElementById("sync-badge");
  badge.textContent = FIREBASE_DB_URL
    ? "Online Guild synced via Firebase."
    : "Local mode. Add your FIREBASE_DB_URL in www/app.js to connect players online.";
  const list = document.getElementById("leaderboard-list");
  list.innerHTML = `<p class="muted">Loading guild...</p>`;
  const players = await fetchGuildPlayers();
  const me = getSession();
  list.innerHTML = "";
  if (!players.length) {
    list.innerHTML = `<p class="muted">No mages yet.</p>`;
    return;
  }
  players.forEach((p, i) => {
    const row = document.createElement("div");
    row.className = "guild-row" + (p.name === me ? " me" : "");
    row.innerHTML = `<span>#${i + 1} <strong>${p.name}</strong> <span class="muted-inline">${p.rank}</span></span><strong>${p.steps.toLocaleString()}</strong>`;
    list.appendChild(row);
  });
}

function render() {
  const user = getSession();
  const authView = document.getElementById("auth-view");
  const appView = document.getElementById("app-view");
  if (!user) {
    authView.classList.remove("hidden");
    appView.classList.add("hidden");
    return;
  }
  const users = loadUsers();
  const u = users[user];
  if (!u) {
    localStorage.removeItem(SESSION_KEY);
    return render();
  }
  authView.classList.add("hidden");
  appView.classList.remove("hidden");

  document.getElementById("display-name").textContent = user;
  document.getElementById("today-date").textContent = new Date().toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "long"
  });

  const { current, next } = getRank(u.steps);
  document.getElementById("rank-heading").textContent = current.name;
  if (next) {
    const pct = Math.min(100, ((u.steps - current.min) / (next.min - current.min)) * 100);
    document.getElementById("rank-progress").style.width = pct + "%";
    document.getElementById("next-rank-text").textContent =
      `${(next.min - u.steps).toLocaleString()} more steps to become ${next.name}`;
  } else {
    document.getElementById("rank-progress").style.width = "100%";
    document.getElementById("next-rank-text").textContent = "Maximum rank achieved!";
  }

  // Rituals
  const rList = document.getElementById("rituals-list");
  rList.innerHTML = "";
  const stepsPct = Math.min(100, (u.todaySteps / u.goal) * 100);
  const stepsDone = u.todaySteps >= u.goal;
  const stepsItem = document.createElement("div");
  stepsItem.className = "ritual-item";
  stepsItem.innerHTML = `
    <div class="ritual-badge">S</div>
    <div class="ritual-body">
      <div class="ritual-title">Steps · <span class="muted-inline">auto</span></div>
      <div class="ritual-sub">${u.todaySteps.toLocaleString()} / ${u.goal.toLocaleString()}</div>
      <div class="ritual-bar"><div style="width:${stepsPct}%"></div></div>
    </div>
  `;
  rList.appendChild(stepsItem);

  let doneCount = stepsDone ? 1 : 0;
  u.rituals.forEach((r, idx) => {
    if (r.done) doneCount++;
    const el = document.createElement("div");
    el.className = "ritual-item";
    el.innerHTML = `
      <div class="ritual-badge">${r.done ? "✓" : r.title[0].toUpperCase()}</div>
      <div class="ritual-body"><div class="ritual-title">${r.title}</div></div>
      <button class="outline-btn compact-btn">${r.done ? "Undo" : "Done"}</button>
    `;
    el.querySelector("button").onclick = () => {
      const us = loadUsers();
      us[user].rituals[idx].done = !us[user].rituals[idx].done;
      if (us[user].rituals[idx].done) {
        us[user].ritualCheckins += 1;
        us[user].bestStreak = Math.max(us[user].bestStreak, 1);
      }
      saveUsers(us);
      render();
    };
    rList.appendChild(el);
  });
  document.getElementById("rituals-done-label").textContent = `${doneCount} of ${u.rituals.length + 1} done`;

  // Week dots
  const days = ["M", "T", "W", "T", "F", "S", "S"];
  const wDots = document.getElementById("week-dots");
  wDots.innerHTML = "";
  days.forEach((d, i) => {
    wDots.innerHTML += `<div class="dot-col"><span>${d}</span><div class="dot ${u.week[i] ? "active" : ""}"></div></div>`;
  });

  // Quests
  const activeQ = u.quests.filter(q => !q.done);
  const doneQ = u.quests.filter(q => q.done);
  document.getElementById("quest-summary").textContent = `${activeQ.length} in progress · ${doneQ.length} completed`;
  const qActEl = document.getElementById("quests-active");
  const qDoneEl = document.getElementById("quests-done");
  qActEl.innerHTML = activeQ.length ? "" : `<p class="muted">No quests in progress.</p>`;
  qDoneEl.innerHTML = doneQ.length ? "" : `<p class="muted">Nothing completed yet.</p>`;
  u.quests.forEach((q, idx) => {
    const el = document.createElement("div");
    el.className = "ritual-item";
    el.innerHTML = `
      <div class="ritual-body">
        <div class="ritual-title">${q.title}</div>
        <div class="ritual-sub">${q.date || "No target date"}</div>
      </div>
      <button class="outline-btn compact-btn">${q.done ? "Undo" : "Complete"}</button>
    `;
    el.querySelector("button").onclick = () => {
      const us = loadUsers();
      us[user].quests[idx].done = !us[user].quests[idx].done;
      saveUsers(us);
      render();
    };
    (q.done ? qDoneEl : qActEl).appendChild(el);
  });

  // Feats
  const rPills = document.getElementById("rank-pills");
  rPills.innerHTML = "";
  RANKS.forEach(r => {
    const cls = r.name === current.name ? "current" : (u.steps >= r.min ? "unlocked" : "");
    rPills.innerHTML += `<span class="rank-pill ${cls}">${r.name}</span>`;
  });

  document.getElementById("stat-mana").textContent = u.mana;
  document.getElementById("stat-steps").textContent = u.steps.toLocaleString();
  document.getElementById("stat-rituals").textContent = u.ritualCheckins;
  document.getElementById("stat-streak").textContent = u.bestStreak;
  document.getElementById("stat-perfect").textContent = u.perfectDays;
  document.getElementById("stat-quests").textContent = doneQ.length;

  let unlockedFeats = 0;
  const fList = document.getElementById("feats-list");
  fList.innerHTML = "";
  FEATS.forEach(f => {
    const ok = f.check(u);
    if (ok) unlockedFeats++;
    const el = document.createElement("div");
    el.className = "feat-card" + (ok ? " unlocked" : "");
    el.innerHTML = `<div class="feat-icon">${f.icon}</div><div><div class="feat-title">${f.title}</div><div class="feat-desc">${f.desc}</div></div>`;
    fList.appendChild(el);
  });
  document.getElementById("feats-count-inline").textContent = unlockedFeats;
  document.getElementById("feats-of").textContent = `of ${FEATS.length}`;
  updateSensorUI();
}

render();


// --- NATIVE BACKGROUND STEP BRIDGE ---
const NativeStepTracker = window.Capacitor?.Plugins?.StepTracker;

async function syncNativeSteps() {
  if (!NativeStepTracker) return;
  try {
    const res = await NativeStepTracker.getPendingSteps();
    if (res && res.steps > 0) {
      addSteps(Number(res.steps));
    }
  } catch (e) {}
}

async function ensureBackgroundService() {
  if (!NativeStepTracker) return;
  try {
    await NativeStepTracker.startService();
    await syncNativeSteps();
    document.getElementById("sensor-status").textContent = "Background step service active (works when locked).";
  } catch (e) {}
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) syncNativeSteps();
});

const oldStartSensor = startSensor;
startSensor = function() {
  if (NativeStepTracker) {
    ensureBackgroundService();
    tracking = true;
    updateSensorUI();
  } else {
    oldStartSensor();
  }
};

// Auto-sync on load if logged in
setTimeout(() => {
  if (getSession()) syncNativeSteps();
}, 800);


// --- WIZARD INTRO SPLASH ---
(function initWizardSplash() {
  const splash = document.getElementById("wizard-splash");
  if (!splash) return;
  const dismiss = () => splash.classList.add("hide");
  splash.addEventListener("click", dismiss);
  setTimeout(dismiss, 2400);
})();

// --- 1v1 DUELS (DAILY STEPS / RACE TO ARCHMAGE) ---
const DUELS_STORAGE_KEY = "arcane_steps_duels_v1";

function loadDuels() {
  try {
    return JSON.parse(localStorage.getItem(DUELS_STORAGE_KEY) || "[]");
  } catch (e) {
    return [];
  }
}

function saveDuels(duels) {
  localStorage.setItem(DUELS_STORAGE_KEY, JSON.stringify(duels));
}

async function fetchPlayerForDuel(name) {
  const clean = name.trim();
  const me = getSession();
  if (me && clean.toLowerCase() === me.toLowerCase()) {
    const u = loadUser(me);
    return u ? { name: me, todaySteps: u.todaySteps || 0, steps: u.steps || 0 } : null;
  }
  if (FIREBASE_DB_URL) {
    try {
      const res = await fetch(`${FIREBASE_DB_URL.replace(/\/$/, "")}/users.json`);
      const data = await res.json();
      if (data) {
        const key = Object.keys(data).find(k => (data[k].name || k).toLowerCase() === clean.toLowerCase());
        if (key) {
          return {
            name: data[key].name || key,
            todaySteps: Number(data[key].todaySteps || 0),
            steps: Number(data[key].steps || 0)
          };
        }
      }
    } catch (e) {}
  }
  // Fallback: check local users if online DB not set
  const local = loadUser(clean);
  if (local) {
    return { name: clean, todaySteps: local.todaySteps || 0, steps: local.steps || 0 };
  }
  return { name: clean, todaySteps: 0, steps: 0, pending: true };
}

async function renderDuels() {
  const listEl = document.getElementById("active-duels-list");
  if (!listEl) return;
  const meName = getSession();
  if (!meName) return;
  const me = loadUser(meName);
  const duels = loadDuels();
  if (!duels.length) {
    listEl.innerHTML = '<p class="muted small" style="margin-top:10px;">No active duels yet. Enter a mage name above to start a 1v1!</p>';
    return;
  }
  const cards = [];
  for (const d of duels) {
    const opp = await fetchPlayerForDuel(d.opponent);
    const isDaily = d.mode === "daily";
    const myScore = isDaily ? (me.todaySteps || 0) : (me.steps || 0);
    const oppScore = isDaily ? (opp.todaySteps || 0) : (opp.steps || 0);
    const target = isDaily ? Math.max(myScore, oppScore, 1000) : 300000;
    const myPct = Math.min(100, Math.round((myScore / target) * 100));
    const oppPct = Math.min(100, Math.round((oppScore / target) * 100));
    const diff = myScore - oppScore;
    let status = diff > 0 ? `You lead by ${diff.toLocaleString()} steps!` : diff < 0 ? `${opp.name} leads by ${Math.abs(diff).toLocaleString()} steps` : "Tied duel!";
    if (!isDaily && myScore >= 300000) status = "You reached Archmage first! 🏆";
    else if (!isDaily && oppScore >= 300000) status = `${opp.name} reached Archmage first!`;

    cards.push(`
      <div class="duel-card">
        <div class="duel-card-top">
          <span class="duel-mode-tag">${isDaily ? "Daily Duel" : "Race to Archmage"}</span>
          <button class="duel-remove" data-duel-id="${d.id}">✕</button>
        </div>
        <div class="duel-row"><span><strong>${meName}</strong> (You)</span><span>${myScore.toLocaleString()}</span></div>
        <div class="duel-bar-bg"><div class="duel-bar-fill" style="width:${myPct}%"></div></div>
        <div class="duel-row"><span><strong>${opp.name}</strong>${opp.pending ? " (waiting)" : ""}</span><span>${oppScore.toLocaleString()}</span></div>
        <div class="duel-bar-bg"><div class="duel-bar-fill opp" style="width:${oppPct}%"></div></div>
        <div class="duel-status">${status}</div>
      </div>
    `);
  }
  listEl.innerHTML = cards.join("");
  listEl.querySelectorAll(".duel-remove").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-duel-id");
      saveDuels(loadDuels().filter(x => x.id !== id));
      renderDuels();
    });
  });
}

document.getElementById("start-duel-btn")?.addEventListener("click", () => {
  const oppInput = document.getElementById("duel-opponent");
  const modeSelect = document.getElementById("duel-mode");
  const oppName = (oppInput?.value || "").trim();
  if (!oppName) return;
  const duels = loadDuels();
  duels.unshift({
    id: String(Date.now()),
    opponent: oppName,
    mode: modeSelect?.value || "daily"
  });
  saveDuels(duels.slice(0, 10));
  oppInput.value = "";
  renderDuels();
});

document.getElementById("refresh-guild-btn")?.addEventListener("click", () => {
  renderDuels();
});

document.querySelector('[data-tab="guild"]')?.addEventListener("click", () => {
  renderDuels();
});


// --- PRIVATE ROOMS (EFOOTBALL-STYLE CODE SYSTEM) ---
const ROOMS_STORAGE_KEY = "arcane_steps_rooms_v1";

function loadMyRoomCodes() {
  try {
    return JSON.parse(localStorage.getItem(ROOMS_STORAGE_KEY) || "[]");
  } catch (e) {
    return [];
  }
}

function saveMyRoomCodes(codes) {
  localStorage.setItem(ROOMS_STORAGE_KEY, JSON.stringify([...new Set(codes)].slice(0, 10)));
}

function generateRoomCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function getLocalRoomsDB() {
  try {
    return JSON.parse(localStorage.getItem("arcane_steps_local_rooms_db") || "{}");
  } catch (e) {
    return {};
  }
}

function setLocalRoomsDB(db) {
  localStorage.setItem("arcane_steps_local_rooms_db", JSON.stringify(db));
}

function safeKey(name) {
  return String(name || "").toLowerCase().replace(/[^a-z0-9_-]/g, "_");
}

function getRankName(steps) {
  let r = RANKS[0].name;
  for (const item of RANKS) {
    if (steps >= item.min) r = item.name;
  }
  return r;
}

function setRoomMsg(text, isError = false) {
  const msgEl = document.getElementById("room-msg");
  if (!msgEl) return;
  msgEl.textContent = text;
  msgEl.style.color = isError ? "#ff8a8a" : "#c8b6e6";
}

async function upsertRoomMember(code, mode) {
  const meName = getSession();
  const me = meName ? loadUser(meName) : null;
  const memberData = {
    name: meName || "Guest",
    todaySteps: me ? (me.todaySteps || 0) : 0,
    steps: me ? (me.steps || 0) : 0,
    rank: getRankName(me ? (me.steps || 0) : 0),
    updatedAt: Date.now()
  };

  // Always save locally first so the room code shows up immediately
  const db = getLocalRoomsDB();
  if (!db[code]) db[code] = { mode: mode || "daily", members: {} };
  if (mode) db[code].mode = mode;
  db[code].members[safeKey(memberData.name)] = memberData;
  setLocalRoomsDB(db);

  if (!FIREBASE_DB_URL) {
    return { ok: false, localOnly: true, error: "Offline/local mode (FIREBASE_DB_URL is empty)." };
  }

  try {
    const base = FIREBASE_DB_URL.replace(/\/$/, "");
    if (mode) {
      const modeRes = await fetch(`${base}/rooms/${code}/mode.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode)
      });
      if (!modeRes.ok) {
        return { ok: false, error: `Firebase blocked write (HTTP ${modeRes.status}). Check your Database Rules.` };
      }
    }
    const memRes = await fetch(`${base}/rooms/${code}/members/${safeKey(memberData.name)}.json`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(memberData)
    });
    if (!memRes.ok) {
      return { ok: false, error: `Firebase blocked write (HTTP ${memRes.status}). Check your Database Rules.` };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: "Network error reaching Firebase. Check your internet and FIREBASE_DB_URL." };
  }
}

async function fetchRoom(code) {
  if (FIREBASE_DB_URL) {
    try {
      const base = FIREBASE_DB_URL.replace(/\/$/, "");
      const res = await fetch(`${base}/rooms/${code}.json`);
      if (!res.ok) {
        return { room: null, error: `Firebase blocked read (HTTP ${res.status}). Check your Database Rules.` };
      }
      const data = await res.json();
      if (data) return { room: data, error: null };
    } catch (e) {
      return { room: getLocalRoomsDB()[code] || null, error: "Network error reaching Firebase." };
    }
  }
  const db = getLocalRoomsDB();
  return { room: db[code] || null, error: null };
}

async function renderRooms() {
  const listEl = document.getElementById("active-rooms-list");
  if (!listEl) return;
  const codes = loadMyRoomCodes();
  if (!codes.length) {
    listEl.innerHTML = '<p class="muted small" style="margin-top:8px;">No private rooms joined yet. Create one or enter a friend\'s code above.</p>';
    return;
  }

  const cards = [];
  for (const code of codes) {
    const syncResult = await upsertRoomMember(code);
    const { room, error } = await fetchRoom(code);
    const displayRoom = room || getLocalRoomsDB()[code];
    if (!displayRoom || !displayRoom.members) {
      cards.push(`
        <div class="room-card">
          <div class="room-card-header">
            <span class="room-code-badge">${code}</span>
            <button class="duel-remove" data-leave-room="${code}">Leave ✕</button>
          </div>
          <p class="muted small">${error || "Room not found online yet."}</p>
        </div>
      `);
      continue;
    }
    const isDaily = (displayRoom.mode || "daily") === "daily";
    const members = Object.values(displayRoom.members).sort((a, b) =>
      isDaily ? (b.todaySteps - a.todaySteps) : (b.steps - a.steps)
    );
    const rows = members.map((m, i) => `
      <div class="room-member-row">
        <span>${i === 0 ? "👑 " : ""}${i + 1}. <strong>${m.name}</strong> <span class="muted small">(${m.rank || "Goblin"})</span></span>
        <span>${(isDaily ? (m.todaySteps || 0) : (m.steps || 0)).toLocaleString()}</span>
      </div>
    `).join("");

    const syncNote = (!syncResult.ok && !syncResult.localOnly)
      ? `<p class="small" style="color:#ff8a8a;margin-top:6px;">${syncResult.error}</p>`
      : syncResult.localOnly
        ? `<p class="muted small" style="margin-top:6px;">Local only — add FIREBASE_DB_URL in www/app.js to sync online.</p>`
        : "";

    cards.push(`
      <div class="room-card">
        <div class="room-card-header">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="room-code-badge">${code}</span>
            <span class="duel-mode-tag">${isDaily ? "Daily" : "Archmage Race"}</span>
            <button class="room-copy-btn" data-copy-code="${code}">Copy</button>
          </div>
          <button class="duel-remove" data-leave-room="${code}">Leave ✕</button>
        </div>
        ${rows}
        ${syncNote}
      </div>
    `);
  }

  listEl.innerHTML = cards.join("");
  listEl.querySelectorAll("[data-leave-room]").forEach(btn => {
    btn.addEventListener("click", () => {
      const c = btn.getAttribute("data-leave-room");
      saveMyRoomCodes(loadMyRoomCodes().filter(x => x !== c));
      renderRooms();
    });
  });
  listEl.querySelectorAll("[data-copy-code]").forEach(btn => {
    btn.addEventListener("click", () => {
      const c = btn.getAttribute("data-copy-code");
      if (navigator.clipboard) navigator.clipboard.writeText(c).catch(() => {});
      btn.textContent = "Copied!";
      setTimeout(() => { btn.textContent = "Copy"; }, 1200);
    });
  });
}

document.getElementById("create-room-btn")?.addEventListener("click", async () => {
  const mode = document.getElementById("room-mode")?.value || "daily";
  const code = generateRoomCode();
  // Show code immediately even before network finishes
  saveMyRoomCodes([code, ...loadMyRoomCodes()]);
  setRoomMsg(`Room ${code} created! Syncing online...`);
  const result = await upsertRoomMember(code, mode);
  if (result.ok) {
    setRoomMsg(`Room ${code} created and synced online! Share this code with your friend or group.`);
  } else if (result.localOnly) {
    setRoomMsg(`Room ${code} created locally. Add FIREBASE_DB_URL in www/app.js so others can join online.`, true);
  } else {
    setRoomMsg(`Room ${code} created locally, but online sync failed: ${result.error}`, true);
  }
  renderRooms();
});

document.getElementById("join-room-btn")?.addEventListener("click", async () => {
  const input = document.getElementById("room-code-input");
  const code = (input?.value || "").trim().toUpperCase();
  if (!code) return;
  setRoomMsg(`Looking up room ${code}...`);
  const { room, error } = await fetchRoom(code);
  if (!room) {
    setRoomMsg(error || `Room "${code}" not found yet. Double-check the code or make sure FIREBASE_DB_URL is set.`, true);
    return;
  }
  saveMyRoomCodes([code, ...loadMyRoomCodes()]);
  const result = await upsertRoomMember(code);
  if (input) input.value = "";
  if (result.ok) {
    setRoomMsg(`Joined room ${code}!`);
  } else if (result.localOnly) {
    setRoomMsg(`Joined local room ${code}. Add FIREBASE_DB_URL to sync online.`, true);
  } else {
    setRoomMsg(`Joined room ${code} locally, but sync failed: ${result.error}`, true);
  }
  renderRooms();
});

document.getElementById("refresh-guild-btn")?.addEventListener("click", () => {
  renderRooms();
});

document.querySelector('[data-tab="guild"]')?.addEventListener("click", () => {
  renderRooms();
});
