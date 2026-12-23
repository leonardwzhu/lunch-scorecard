(function () {
  "use strict";
  const MIN_REVIEW = 3; // characters; every new or changed rating needs a short written review
  const LABELS = ["", "1 · Burnt", "2 · Underbaked", "3 · Fine", "4 · Golden", "5 · Perfectly caramelised"];

  // A caramelised biscuit: a wide rounded rectangle with a crimped edge, a raised inner border and a few
  // sugar specks. Drawn once and reused everywhere a rating shows. (A generic biscuit, no brand marks.)
  const COOKIE_PATH = (() => {
    const x0 = 4, y0 = 4, w = 56, h = 38, r = 7, amp = 1.05, bumpLen = 4.2, P = Math.PI;
    const line = (ax, ay, bx, by, nx, ny) => ({ len: Math.hypot(bx - ax, by - ay), at: (t) => [ax + (bx - ax) * t, ay + (by - ay) * t, nx, ny] });
    const arc = (cx, cy, a0, a1) => ({ len: Math.abs(a1 - a0) * r, at: (t) => { const a = a0 + (a1 - a0) * t; return [cx + r * Math.cos(a), cy + r * Math.sin(a), Math.cos(a), Math.sin(a)]; } });
    const parts = [
      line(x0 + r, y0, x0 + w - r, y0, 0, -1), arc(x0 + w - r, y0 + r, -P / 2, 0),
      line(x0 + w, y0 + r, x0 + w, y0 + h - r, 1, 0), arc(x0 + w - r, y0 + h - r, 0, P / 2),
      line(x0 + w - r, y0 + h, x0 + r, y0 + h, 0, 1), arc(x0 + r, y0 + h - r, P / 2, P),
      line(x0, y0 + h - r, x0, y0 + r, -1, 0), arc(x0 + r, y0 + r, P, 1.5 * P),
    ];
    const total = parts.reduce((a, q) => a + q.len, 0);
    const bumps = Math.round(total / bumpLen), N = bumps * 8, pts = [];
    for (let i = 0; i < N; i++) {
      let d = (i / N) * total, k = 0;
      while (k < parts.length - 1 && d > parts[k].len) { d -= parts[k].len; k++; }
      const [x, y, nx, ny] = parts[k].at(Math.min(1, d / parts[k].len));
      const off = amp * Math.cos((2 * P * bumps * i) / N); // the crimp: little waves all the way round
      pts.push((x + nx * off).toFixed(2) + " " + (y + ny * off).toFixed(2));
    }
    return "M" + pts.join("L") + "Z";
  })();
  const SPECKS = [[17, 16], [27, 13.5], [40, 15], [48, 21], [21, 29], [34, 31.5], [45, 30], [30, 22.5], [13, 23]];
  // One shared "baked" gradient: lighter in the middle, toasty at the edges.
  document.body.insertAdjacentHTML("afterbegin",
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
    '<radialGradient id="ckBake" cx="50%" cy="42%" r="68%"><stop offset="0" style="stop-color:var(--cookie-light)"/>' +
    '<stop offset="0.62" style="stop-color:var(--cookie)"/><stop offset="1" style="stop-color:var(--cookie-edge)"/></radialGradient></defs></svg>');
  // A face pressed into the biscuit: 1 frowns, 3 is unsure, 5 grins with happy eyes.
  function face(n) {
    const curve = [0, -4.2, -1.8, 0.6, 3.2, 5.4][n] || 0;
    const eyes = n >= 5
      ? '<path d="M23.5 19.6 q2.5 -2.8 5 0"/><path d="M35.5 19.6 q2.5 -2.8 5 0"/>'
      : n <= 1
        ? '<path d="M23.8 17.6 l4.2 1.4"/><path d="M40.2 17.6 l-4.2 1.4"/><circle cx="26" cy="20.2" r="1.15"/><circle cx="38" cy="20.2" r="1.15"/>'
        : '<circle cx="26" cy="19.4" r="1.25"/><circle cx="38" cy="19.4" r="1.25"/>';
    const mouth = '<path d="M' + (n >= 5 ? "23.5" : "25") + " 27.2 Q32 " + (27.2 + curve * 1.6).toFixed(1) + " " + (n >= 5 ? "40.5" : "39") + ' 27.2"/>';
    const g = eyes + mouth;
    return '<g class="ck-face-hi" transform="translate(0.6 0.7)">' + g + '</g><g class="ck-face">' + g + "</g>";
  }
  function cookie(on, opts) {
    const o = opts || {};
    const specks = o.face ? SPECKS.filter(([x, y]) => Math.abs(x - 32) > 11 || Math.abs(y - 23) > 8) : SPECKS;
    const detail = o.dots === false ? "" :
      '<rect class="ck-hi" x="11.3" y="10.3" width="41.4" height="25.4" rx="3.4"/><g class="ck-dots">' +
      specks.map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="0.85"/>').join("") + "</g>" + (o.face ? face(o.face) : "");
    return '<svg viewBox="0 0 64 46" aria-hidden="true"' + (on ? "" : ' class="off"') + ">" +
      '<path class="ck-body" d="' + COOKIE_PATH + '"/><rect class="ck-ring" x="10.5" y="9.5" width="43" height="27" rx="4"/>' + detail + "</svg>";
  }
  function cookieEl(on, opts) { const t = document.createElement("template"); t.innerHTML = cookie(on, opts); return t.content.firstChild; }

  const hero = cookieEl(true, { face: 5 }); hero.classList.add("hero-cookie"); document.getElementById("heroCookie").appendChild(hero);
  const MAX_BACK_DAYS = 7; // matches the votes_recent_day check in supabase/schema.sql
  const $ = (id) => document.getElementById(id);

  function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function parseYmd(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }
  function shift(s, n) { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); }
  function pretty(s, opts) { return parseYmd(s).toLocaleDateString(undefined, opts || { weekday: "long", month: "short", day: "numeric" }); }

  const state0 = { linkNote: "" };
  // ---------- this browser's voter identity (no login) ----------
  function store(key, val) {
    try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); } catch (e) { return null; }
  }
  let voterId = store("lunch.voterId");
  if (!voterId) {
    voterId = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now().toString(36));
    store("lunch.voterId", voterId);
  }
  // Ids this browser has used before linking to another device. They still count as "you".
  let aliasIds = [];
  try { aliasIds = JSON.parse(store("lunch.aliasIds") || "[]").filter((x) => typeof x === "string"); } catch (e) { aliasIds = []; }
  const isMe = (id) => !!id && (id === voterId || aliasIds.includes(id));

  // Opening a personal link (#device=<id>.<id>...) makes this browser the same person as the other device.
  // Make this browser the same person as the given ids (first = the one new ratings go under).
  // Everything this browser did before still counts as yours.
  function adoptIds(ids) {
    ids = ids.filter(Boolean);
    if (!ids.length) return false;
    aliasIds = [...new Set([voterId, ...aliasIds, ...ids.slice(1)])].filter((x) => x && x !== ids[0]).slice(0, 20);
    voterId = ids[0];
    store("lunch.voterId", voterId);
    store("lunch.aliasIds", JSON.stringify(aliasIds));
    store("lunch.syncDone", "1");
    return true;
  }

  (function adoptDeviceLink() {
    const m = /^#device=([A-Za-z0-9-]{8,64}(?:\.[A-Za-z0-9-]{8,64}){0,20})$/.exec(location.hash);
    if (!m) return;
    const ids = m[1].split(".");
    history.replaceState(null, "", location.pathname + location.search);
    if (ids[0] === voterId) { state0.linkNote = "This browser is already linked to you."; return; }
    adoptIds(ids);
    state0.linkNote = "This browser is now linked to you. Your ratings, streak and results from your other device show here too.";
  })();

  $("voterName").value = store("lunch.name") || "";

  const today = ymd(new Date());
  const earliestVoteDay = shift(today, -MAX_BACK_DAYS);
  // Only days with an office lunch count (set in config.js; 1 = Monday ... 4 = Thursday). Other days are skipped everywhere.
  const LUNCH_WEEKDAYS = ((window.LUNCH_CONFIG || {}).lunchWeekdays || [1, 2, 3, 4]).filter((n) => n >= 0 && n <= 6);
  const isNoLunchDay = (d) => !LUNCH_WEEKDAYS.includes(parseYmd(d).getDay()); // "weekend" = any day without lunch
  function stepWorkday(d, dir) { for (let i = 0; i < 7; i++) { d = shift(d, dir); if (!isNoLunchDay(d)) return d; } return d; }
  const lunchToday = isNoLunchDay(today) ? stepWorkday(today, -1) : today; // on a no-lunch day, the last lunch
  function mondayOf(d) { const w = parseYmd(d).getDay(); return shift(d, w === 0 ? -6 : 1 - w); }
  // Alumni (config.js → alumni): after their last day they don't rate; they get the Alumni corner instead.
  const ALUMNI = Object.fromEntries(Object.entries((window.LUNCH_CONFIG || {}).alumni || {}).map(([n, d]) => [n.trim().toLowerCase(), d]));
  const alumSince = (name) => ALUMNI[(name || "").trim().toLowerCase()] || null;
  const isAlumOn = (name, day) => { const d = alumSince(name); return !!d && day > d; };
  const isAlumRow = (a) => isAlumOn(a.voter_name, a.day);
  const meAlumOn = (day) => isAlumOn(($("voterName").value || store("lunch.name") || ""), day);
  const state = {
    day: lunchToday, sb: null, recapMonday: mondayOf(lunchToday), ins: null,
    days: {},    // date -> lunch name
    votes: [],   // rows from the votes table
    absences: [],   // who was out of the office, per day
    reactions: [],  // up/down votes on people's ratings
    oooVotes: [], oooOn: false, // up/down votes on out-of-office meals (006_out_of_office_votes.sql)
    extras: true,   // false until the 002 SQL has been run in Supabase
    loaded: false, pick: 0, dirty: false, editing: false, confirmingAway: false,
  };

  // ---------- stars ----------
  const starsEl = $("stars");
  for (let i = 1; i <= 5; i++) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "star"; b.id = "star" + i;
    b.setAttribute("role", "radio"); b.setAttribute("aria-label", i + " biscuit" + (i > 1 ? "s" : ""));
    b.innerHTML = cookie(false, { face: i });
    b.addEventListener("click", () => {
      state.pick = i; state.dirty = true; paintStars(); updateSubmit();
      $("voteStatus").textContent = "";
      if ($("comment").value.trim().length < MIN_REVIEW) $("comment").focus({ preventScroll: true });
      for (let j = 1; j <= i; j++) { const s = $("star" + j); s.classList.remove("pop"); void s.offsetWidth; s.style.animationDelay = (j - 1) * 40 + "ms"; s.classList.add("pop"); }
    });
    b.addEventListener("mouseenter", () => paintStars(i));
    b.addEventListener("mouseleave", () => paintStars());
    starsEl.appendChild(b);
  }
  function votingOpen(d) { return d >= earliestVoteDay && d <= today; }
  function canVoteDay() { return votingOpen(state.day); }
  // Results stay hidden until you've rated that day (once voting closes, anyone can see them).
  function resultsHidden(d) { return votingOpen(d) && !myVote(d) && !myAbsence(d) && !meAlumOn(d); }
  const myAbsence = (day) => state.absences.find((a) => a.day === day && isMe(a.voter_id));
  function paintStars(hover) {
    const v = hover || state.pick;
    for (let i = 1; i <= 5; i++) {
      const b = $("star" + i);
      b.classList.toggle("on", i <= v);
      b.firstChild.classList.toggle("off", i > v);
      b.setAttribute("aria-checked", String(i === state.pick));
      b.disabled = !state.sb || !canVoteDay() || !!myAbsence(state.day);
    }
    const label = $("starLabel");
    label.textContent = !canVoteDay() ? "Voting is closed for this day" : (v ? LABELS[v] : "Tap a biscuit to rate");
    label.classList.toggle("idle", !v || !canVoteDay());
  }

  const myVote = (day) => state.votes.find((v) => v.day === day && isMe(v.voter_id));
  // Tapping a cookie saves on its own; this button only appears for an unsaved comment or name change.
  // A rating saves together with a short written review, which is required.
  function updateSubmit() {
    const mv = myVote(state.day);
    const comment = $("comment").value.trim(), name = $("voterName").value.trim();
    const changed = !mv || mv.stars !== state.pick || comment !== (mv.comment || "") || name !== (mv.voter_name || "");
    const open = state.sb && canVoteDay() && !myAbsence(state.day);
    $("saveRow").hidden = !(open && (state.pick || comment) && changed);
    const short = comment.length < MIN_REVIEW;
    $("submitVote").disabled = !state.pick || short;
    $("submitVote").textContent = mv ? "Update rating" : "Save rating";
    $("saveHint").textContent = !state.pick ? "Tap a biscuit to pick your score."
      : short ? "Write a short review to save your rating." : "";
  }
  $("comment").addEventListener("input", () => { state.dirty = true; updateSubmit(); });
  $("voterName").addEventListener("input", () => { store("lunch.name", $("voterName").value.trim()); updateSubmit(); });

  // Known name shows as "Rating as Kevin · Change" instead of a text box. The box only shrinks on load or
  // after a save, never while you're mid-way through, so the biscuits don't jump out from under your finger.
  let editingName = false;
  function renderName() {
    const name = $("voterName").value.trim();
    const chip = !!name && !editingName;
    $("nameField").hidden = !editingName; $("nameChip").hidden = !chip; // no name yet: the "Who's this?" card asks
    if (chip) $("nameChipText").textContent = name;
  }
  $("nameChange").addEventListener("click", () => { editingName = true; renderName(); $("voterName").focus(); $("voterName").select(); });
  $("voterName").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("voterName").blur(); } });

  function loadMyVoteIntoForm() {
    const mv = myVote(state.day);
    state.pick = mv ? mv.stars : 0;
    $("comment").value = mv ? (mv.comment || "") : "";
    state.dirty = false;
    paintStars(); updateSubmit();
  }

  // ---------- day navigation ----------
  // ---------- calendar ----------
  const monthStart = (d) => d.slice(0, 8) + "01";
  function shiftMonth(m, n) { const d = parseYmd(m); d.setMonth(d.getMonth() + n, 1); return ymd(d); }
  function earliestMonth() {
    const all = [...Object.keys(state.days), ...state.votes.map((v) => v.day)].sort();
    return monthStart(all[0] || lunchToday);
  }
  $("dateLabel").addEventListener("click", () => {
    state.calOpen = !state.calOpen;
    if (state.calOpen) state.calMonth = monthStart(state.day);
    renderCal();
    if (state.calOpen) { const sel = document.querySelector(".cal-day.selected") || document.querySelector(".cal-day:not(:disabled)"); if (sel) sel.focus(); }
  });
  $("calPrev").addEventListener("click", () => { state.calMonth = shiftMonth(state.calMonth, -1); renderCal(); });
  $("calNext").addEventListener("click", () => { state.calMonth = shiftMonth(state.calMonth, 1); renderCal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && state.calOpen) { state.calOpen = false; renderCal(); $("dateLabel").focus(); } });
  // ← → step between lunches (not while typing in a box).
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable || t.getAttribute("role") === "radio")) return;
    if (e.key === "ArrowLeft") { e.preventDefault(); setDay(stepWorkday(state.day, -1)); }
    else { const n = stepWorkday(state.day, 1); if (n <= today) { e.preventDefault(); setDay(n); } }
  });

  function renderCal() {
    const cal = $("cal"), btn = $("dateLabel");
    cal.hidden = !state.calOpen; btn.setAttribute("aria-expanded", String(!!state.calOpen));
    if (!state.calOpen) { delete $("calGrid").dataset.animKey; return; }
    const m = state.calMonth || monthStart(state.day);
    $("calMonth").textContent = parseYmd(m).toLocaleDateString(undefined, { month: "long", year: "numeric" });
    $("calPrev").disabled = m <= earliestMonth();
    $("calNext").disabled = m >= monthStart(today);

    const cols = LUNCH_WEEKDAYS.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)); // Monday first
    const grid = $("calGrid");
    playOnce(grid, m);
    grid.style.gridTemplateColumns = "repeat(" + cols.length + ", minmax(0, 1fr))";
    grid.replaceChildren();
    cols.forEach((w) => {
      const h = document.createElement("div"); h.className = "cal-dow"; h.setAttribute("role", "columnheader");
      const sample = new Date(2024, 0, 1 + ((w + 6) % 7)); // Jan 1 2024 was a Monday
      h.textContent = sample.toLocaleDateString(undefined, { weekday: "short" });
      grid.appendChild(h);
    });
    const month = m.slice(0, 7);
    const lastDay = shift(shiftMonth(m, 1), -1);
    for (let mon = mondayOf(m); mon <= lastDay; mon = shift(mon, 7)) {
      if (!cols.some((w) => shift(mon, (w + 6) % 7).slice(0, 7) === month)) continue; // week has no lunch days this month
      cols.forEach((w) => {
        const d = shift(mon, (w + 6) % 7);
        if (d.slice(0, 7) !== month) { const pad = document.createElement("div"); pad.className = "cal-pad"; grid.appendChild(pad); return; }
        const b = document.createElement("button"); b.type = "button"; b.className = "cal-day";
        const future = d > today;
        const lunch = state.days[d];
        const rated = myVote(d), out = myAbsence(d);
        const hasData = !!lunch || state.votes.some((v) => v.day === d) || state.absences.some((a) => a.day === d);
        const todo = !rated && !out && votingOpen(d) && !future && (hasData || d === lunchToday) && !meAlumOn(d);
        if (rated) b.classList.add("rated"); else if (out) b.classList.add("out"); else if (todo) b.classList.add("todo");
        if (!hasData && !future && d !== lunchToday) b.classList.add("quiet");
        if (d === lunchToday) b.classList.add("today");
        if (d === state.day) { b.classList.add("selected"); b.setAttribute("aria-current", "date"); }
        b.disabled = future;
        const n = document.createElement("span"); n.className = "n"; n.textContent = parseYmd(d).getDate();
        const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = lunch || (hasData ? "Unnamed" : "");
        const mark = document.createElement("i"); mark.className = "mark";
        b.append(n, nm, mark);
        const status = rated ? "you rated it " + rated.stars + " out of 5" : out ? "you were out of the office" : todo ? "you haven't rated it yet" : future ? "coming up" : !hasData ? "no ratings" : "voting closed";
        b.setAttribute("aria-label", pretty(d) + ", " + (lunch || "no lunch named") + ", " + status);
        b.title = (lunch || "No lunch named") + " · " + status.charAt(0).toUpperCase() + status.slice(1);
        b.addEventListener("click", () => { state.calOpen = false; setDay(d); renderCal(); $("dateLabel").focus(); });
        b.style.setProperty("--i", grid.querySelectorAll(".cal-day").length);
        grid.appendChild(b);
      });
    }
  }

  // ---------- motion ----------
  // Animations play only when something meaningful changes (a new day, results unlocking), never on
  // every live refresh. Everything is skipped for people who've asked their system to reduce motion.
  const calm = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  function playOnce(el, key, cls) {
    cls = cls || "reveal";
    if (!el || el.dataset.animKey === key) return false;
    el.dataset.animKey = key;
    if (calm()) return false;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    clearTimeout(el._animT); el._animT = setTimeout(() => el.classList.remove(cls), 1600);
    return true;
  }
  function countUp(el, to, digits) {
    if (!el || calm()) return;
    const start = performance.now(), dur = 900;
    const step = (now) => {
      const k = Math.min(1, (now - start) / dur), eased = 1 - Math.pow(1 - k, 3);
      el.textContent = (to * eased).toFixed(digits);
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = (0).toFixed(digits); requestAnimationFrame(step);
  }
  function crumbBurst(from) {
    if (!from || calm()) return;
    const r = from.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    for (let i = 0; i < 14; i++) {
      const c = document.createElement("span"); c.className = "crumb";
      const ang = Math.random() * Math.PI * 2, dist = 40 + Math.random() * 70;
      c.style.left = cx + "px"; c.style.top = cy + "px";
      c.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      c.style.setProperty("--dy", Math.sin(ang) * dist - 30 + "px");
      c.style.setProperty("--s", (0.5 + Math.random() * 0.8).toFixed(2));
      c.style.animationDelay = Math.random() * 60 + "ms";
      document.body.appendChild(c); setTimeout(() => c.remove(), 1100);
    }
  }

  function setDay(d) {
    if (saveTimer) { clearTimeout(saveTimer); saveVote(); } // finish a just-tapped rating for the day you're leaving
    if (d !== state.day && !calm()) { // slide the ballot in from the direction you moved
      const inner = document.querySelector(".ballot .inner");
      inner.classList.remove("slide-next", "slide-prev"); void inner.offsetWidth;
      inner.classList.add(d > state.day ? "slide-next" : "slide-prev");
      clearTimeout(inner._t); inner._t = setTimeout(() => inner.classList.remove("slide-next", "slide-prev"), 500);
    }
    state.day = d; state.editing = false; state.confirmingAway = false;
    $("resultsPill").hidden = true; // it points at a different day's results
    loadMyVoteIntoForm();
    $("voteStatus").textContent = ""; $("voteStatus").className = "status";
    render();
  }
  $("prevDay").addEventListener("click", () => setDay(stepWorkday(state.day, -1)));
  $("nextDay").addEventListener("click", () => { const n = stepWorkday(state.day, 1); if (n <= today) setDay(n); });
  $("goToday").addEventListener("click", () => setDay(lunchToday));

  // ---------- lunch name ----------
  $("editLunch").addEventListener("click", () => {
    state.editing = true;
    $("lunchInput").value = state.days[state.day] || "";
    render(); $("lunchInput").focus();
  });
  $("cancelLunch").addEventListener("click", () => { state.editing = false; render(); });

  // Suggest lunch names used before, most recent first, so repeat lunches keep one spelling.
  let lunchNamesKey = "";
  function pastLunchNames() {
    const seen = new Map();
    Object.keys(state.days).sort().reverse().forEach((d) => {
      const n = (state.days[d] || "").trim(); if (n && !seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), n);
    });
    return [...seen.values()];
  }
  function renderLunchNames() {
    const names = pastLunchNames(), key = names.join("|");
    if (key === lunchNamesKey) return;
    lunchNamesKey = key;
    $("lunchNames").replaceChildren(...names.map((n) => { const o = document.createElement("option"); o.value = n; return o; }));
  }
  $("lunchForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    let name = $("lunchInput").value.trim().slice(0, 80);
    const same = pastLunchNames().find((n) => n.toLowerCase() === name.toLowerCase());
    if (same) name = same; // "pokeworks" becomes the existing "Pokeworks"
    if (!name || !state.sb) return;
    const { error } = await state.sb.from("days").upsert({ day: state.day, lunch: name, updated_at: new Date().toISOString() });
    if (error) { banner("The lunch name didn't save: " + error.message); return; }
    state.days[state.day] = name; state.editing = false; render();
  });

  // ---------- voting ----------
  let saving = false;
  let saveTimer = null, savePending = false;
  function scheduleSave() {
    clearTimeout(saveTimer);
    if (!state.sb || !canVoteDay() || myAbsence(state.day)) return;
    $("voteStatus").className = "status"; $("voteStatus").textContent = "";
    saveTimer = setTimeout(saveVote, 450); // a quick change of mind becomes one save
  }
  $("voteForm").addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(saveTimer); saveVote(); });

  async function saveVote() {
    saveTimer = null;
    if (saving) { savePending = true; return; }
    if (!state.pick || !state.sb || !canVoteDay()) return;
    if (!knownName()) { askWho("Tell us your name first, then save your rating."); return; }
    if ($("comment").value.trim().length < MIN_REVIEW) { updateSubmit(); $("comment").focus(); return; }
    const firstToday = !myVote(state.day);
    const synced = autoSyncByName($("voterName").value);
    const existing = myVote(state.day); // after a sync, this can be a rating made on another device
    if (synced && existing) {
      // Keep what they already wrote unless they typed something new, and keep their name's spelling.
      if (!$("comment").value.trim() && existing.comment) $("comment").value = existing.comment;
      if (existing.voter_name && existing.voter_name.toLowerCase() === $("voterName").value.trim().toLowerCase()) $("voterName").value = existing.voter_name;
    }
    if (synced) store("lunch.name", $("voterName").value.trim());
    saving = true; $("submitVote").disabled = true;
    const status = $("voteStatus"); status.className = "status"; status.textContent = "Saving…";
    const savedDay = state.day;
    const row = {
      day: state.day, voter_id: (existing || {}).voter_id || voterId,
      voter_name: $("voterName").value.trim().slice(0, 40),
      stars: state.pick, comment: $("comment").value.trim().slice(0, 200),
      updated_at: new Date().toISOString(),
    };
    const { error } = await state.sb.from("votes").upsert(row);
    saving = false;
    if (error) {
      status.className = "status err";
      status.textContent = "Didn't save. Check your connection and tap again.";
      updateSubmit(); return;
    }
    mergeVote(row); state.dirty = false;
    if (row.voter_name) editingName = false;
    if (state.day === savedDay) { status.className = "status ok"; status.textContent = "Saved ✓"; }
    crumbBurst($("star" + row.stars));
    render(); updateSubmit();
    if (firstToday) { offerResults(); offerQuestion(savedDay); }
    if (savePending) { savePending = false; saveVote(); }
  }

  // On phones the results are further down the page, so point to them after your first rating.
  let resultsSeen = null;
  function offerResults() {
    const card = $("tallyTitle").closest("section");
    if (matchMedia("(min-width: 960px)").matches) return;
    const r = card.getBoundingClientRect();
    if (r.top < innerHeight * 0.7) return; // already on screen
    $("resultsPill").hidden = false;
    if (!resultsSeen && "IntersectionObserver" in window) {
      resultsSeen = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) $("resultsPill").hidden = true; }, { threshold: 0.25 });
      resultsSeen.observe(card);
    }
  }
  $("resultsPill").addEventListener("click", () => {
    $("resultsPill").hidden = true;
    $("tallyTitle").closest("section").scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });
  });

  // ---------- "I wasn't in the office" ----------
  $("awayBtn").addEventListener("click", () => { state.confirmingAway = true; renderAway(); $("awayYes").focus(); });
  $("awayNo").addEventListener("click", () => { state.confirmingAway = false; renderAway(); });
  $("awayYes").addEventListener("click", async () => {
    if (!state.sb) return;
    if (!knownName()) { askWho("Tell us your name first, then mark yourself out."); return; }
    autoSyncByName($("voterName").value);
    if (myVote(state.day) || myAbsence(state.day)) { state.confirmingAway = false; render(); return; }
    $("awayYes").disabled = true;
    const row = { day: state.day, voter_id: voterId, voter_name: $("voterName").value.trim().slice(0, 40) };
    const { error } = await state.sb.from("absences").insert(row);
    $("awayYes").disabled = false;
    if (error && error.code !== "23505") { // 23505: already saved
      $("awayMsg").textContent = "That didn't save. Check your connection and try again."; return;
    }
    mergeRow(state.absences, row, ["day", "voter_id"]);
    state.confirmingAway = false; render();
  });

  function renderAway() {
    if (meAlumOn(state.day) && state.canShareAte) { // alumni: no rating, no "I was out" button, just their corner
      $("voteForm").hidden = true; $("awayNote").hidden = true; $("awayBox").hidden = true; $("alumBox").hidden = false;
      renderAlum(); return;
    }
    $("alumBox").hidden = true;
    const away = myAbsence(state.day);
    const voted = myVote(state.day);
    $("voteForm").hidden = !!away;
    $("awayNote").hidden = !away;
    const offer = state.sb && state.extras && state.loaded && canVoteDay() && !voted && !away;
    $("awayBox").hidden = !offer;
    $("awayBtn").hidden = state.confirmingAway;
    $("awayConfirm").hidden = !state.confirmingAway;
    $("awayMsg").textContent = "";
    $("ateForm").hidden = !(away && state.canShareAte);
    if (away && document.activeElement !== $("ateInput") && $("ateForm").dataset.day !== state.day) {
      $("ateInput").value = away.ate || "";
      $("ateSave").textContent = away.ate ? "Update" : "Share";
      $("ateStatus").textContent = "";
      $("ateForm").dataset.day = state.day;
    }
    if (!away) delete $("ateForm").dataset.day;
    renderGhost(away);
  }

  // ---------- alumni corner (their entries live in absences, like out-of-office lunches) ----------
  // Alumni rate with smiley stars instead of biscuits; the smile grows with the score.
  const STAR_PATH = "M24 4L29.4 17.6L44 18.5L32.7 27.8L36.3 42L24 34.2L11.7 42L15.3 27.8L4 18.5L18.6 17.6Z";
  function starEl(on, n) {
    const k = 1.5 + (n || 3) * 0.9; // smile depth
    const t = document.createElement("template");
    t.innerHTML = '<svg class="smiley-star' + (on ? "" : " off") + '" viewBox="0 0 48 46" aria-hidden="true">' +
      '<path class="ss-body" d="' + STAR_PATH + '"/>' +
      '<circle class="ss-eye" cx="20" cy="23.5" r="1.7"/><circle class="ss-eye" cx="28" cy="23.5" r="1.7"/>' +
      '<path class="ss-mouth" d="M19.5 28.2 Q24 ' + (28.2 + k).toFixed(1) + ' 28.5 28.2"/>' +
      '<circle class="ss-cheek" cx="16.8" cy="27.6" r="1.6"/><circle class="ss-cheek" cx="31.2" cy="27.6" r="1.6"/></svg>';
    return t.content.firstChild;
  }
  function starMini(n) {
    const span = el("span", "star-mini"); span.setAttribute("role", "img"); span.setAttribute("aria-label", n + " out of 5 stars");
    for (let i = 1; i <= 5; i++) span.appendChild(starEl(i <= n, i));
    return span;
  }
  function renderAlum() {
    const mine = myAbsence(state.day), open = canVoteDay();
    const first = (knownName() || "").split(/\s+/)[0];
    $("alumTitle").textContent = "Welcome back, " + (first || "alum");
    $("alumForm").hidden = !open; $("alumClosed").hidden = open || !!(mine && (mine.ate || mine.ghost || mine.ate_stars));
    if (document.activeElement !== $("alumInput") && $("alumForm").dataset.day !== state.day) {
      $("alumInput").value = mine ? (mine.ate || "") : ""; $("alumStatus").textContent = ""; $("alumForm").dataset.day = state.day;
    }
    $("alumSave").textContent = mine && mine.ate ? "Update" : "Share";
    $("alumOwnWrap").hidden = !(state.canRateOwn && open);
    $("alumGhostWrap").hidden = !(state.canGhost && open);
    // Two rows of biscuits: your own lunch, and the office lunch from afar. Tap the same one again to clear it.
    const biscuits = (wrap, field, status, what) => {
      const cur = (mine && mine[field]) || 0;
      wrap.replaceChildren();
      for (let i = 1; i <= 5; i++) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "star-btn" + (i <= cur ? " on" : "");
        b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(i === cur)); b.setAttribute("aria-label", i + " star" + (i > 1 ? "s" : "") + " for " + what);
        b.appendChild(starEl(i <= cur, i));
        b.addEventListener("mouseenter", () => wrap.querySelectorAll(".smiley-star").forEach((sv, j) => sv.classList.toggle("off", j >= i)));
        b.addEventListener("mouseleave", () => wrap.querySelectorAll(".smiley-star").forEach((sv, j) => sv.classList.toggle("off", j >= cur)));
        b.addEventListener("click", () => alumSave({ [field]: i === cur ? null : i }, status, i === cur ? "Removed" : "Saved ✓"));
        wrap.appendChild(b);
      }
    };
    biscuits($("alumOwn"), "ate_stars", $("alumOwnStatus"), "your lunch");
    biscuits($("alumGhost"), "ghost", $("alumGhostStatus"), "the office lunch");
  }
  async function alumSave(fields, st, okText) {
    if (!state.sb) return;
    if (!knownName()) { askWho("Tell us your name first."); return; }
    st.className = "status"; st.textContent = "Saving…";
    let row = myAbsence(state.day);
    if (!row) {
      const ins = { day: state.day, voter_id: voterId, voter_name: knownName().slice(0, 40) };
      const { error } = await state.sb.from("absences").insert(ins);
      if (error && error.code !== "23505") { st.className = "status err"; st.textContent = "Didn't save. Check your connection and try again."; return; }
      mergeRow(state.absences, ins, ["day", "voter_id"]); row = myAbsence(state.day);
    }
    const { error } = await state.sb.from("absences").update(fields).eq("day", row.day).eq("voter_id", row.voter_id);
    if (error) { st.className = "status err"; st.textContent = "Didn't save. Try again."; return; }
    Object.assign(row, fields);
    st.className = "status ok"; st.textContent = okText;
    renderAlum(); renderTally();
  }
  $("alumForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const ate = $("alumInput").value.trim().slice(0, 120);
    alumSave({ ate }, $("alumStatus"), ate ? "Shared ✓" : "Removed");
  });
  // The Alumni corner in the results: what alumni had, and their just-for-fun rating from afar.
  function renderAlumni(body) {
    const rows = state.absences.filter((a) => a.day === state.day && isAlumRow(a) && ((a.ate || "").trim() || a.ghost || a.ate_stars));
    if (!rows.length) return;
    const box = el("div", "alumni"), ul = el("ul");
    box.append(el("h3", null, "🎓 Alumni corner"), ul);
    rows.forEach((a) => {
      const li = el("li"), mid = el("div"), who = el("div", "who");
      who.append(nameEl(isMe(a.voter_id) ? "You" : (a.voter_name || "An alum"), a.voter_id, a.voter_name), el("span", "alum-chip", "Alum"));
      mid.appendChild(who);
      if ((a.ate || "").trim()) {
        const had = el("div", "had", a.ate);
        if (state.canRateOwn && a.ate_stars) { const m = starMini(a.ate_stars); m.classList.add("own"); m.title = (isMe(a.voter_id) ? "You" : (a.voter_name || "They")) + " gave it " + a.ate_stars + "/5"; m.setAttribute("aria-label", "their own rating: " + a.ate_stars + " out of 5 stars"); had.appendChild(m); }
        mid.appendChild(had);
      } else if (state.canRateOwn && a.ate_stars) { const g = el("div", "afar", "rated their own lunch"); g.appendChild(starMini(a.ate_stars)); mid.appendChild(g); }
      if (state.canGhost && a.ghost) { const g = el("div", "afar", "rates the office lunch from afar"); g.appendChild(starMini(a.ghost)); mid.appendChild(g); }
      if (state.oooOn && (a.ate || "").trim()) mid.appendChild(oooVoteRow(a));
      li.append(personAvatar(a.voter_name, a.voter_id), mid); ul.appendChild(li);
    });
    body.appendChild(box);
  }

  // ---------- ghost votes: out-of-office people say how much they like the place (never counted) ----------
  function renderGhost(away) {
    const box = $("ghostBox");
    box.hidden = !(away && state.canGhost && canVoteDay());
    if (box.hidden) return;
    const lunch = state.days[state.day];
    $("ghostLabel").textContent = "Ghost vote: how much do you like " + (lunch || "this lunch") + "?";
    const wrap = $("ghostStars"), cur = away.ghost || 0;
    wrap.replaceChildren();
    for (let i = 1; i <= 5; i++) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "ghost-btn" + (i <= cur ? " on" : "");
      b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(i === cur));
      b.setAttribute("aria-label", "Ghost vote " + i + " biscuit" + (i > 1 ? "s" : ""));
      b.appendChild(cookieEl(i <= cur, { face: i }));
      b.addEventListener("click", () => saveGhost(away, i === cur ? null : i));
      wrap.appendChild(b);
    }
  }
  async function saveGhost(away, value) {
    const st = $("ghostStatus");
    const before = away.ghost;
    away.ghost = value; renderGhost(away); // show it right away
    st.className = "status"; st.textContent = "Saving…";
    const { error } = await state.sb.from("absences").update({ ghost: value }).eq("day", away.day).eq("voter_id", away.voter_id);
    if (error) { away.ghost = before; renderGhost(away); st.className = "status err"; st.textContent = "Didn't save. Try again."; return; }
    st.className = "status ok"; st.textContent = value ? "Ghost vote saved ✓" : "Ghost vote removed";
    renderTally(); renderBoard();
  }
  const ghostsFor = (day) => state.absences.filter((a) => a.day === day && a.ghost >= 1 && a.ghost <= 5 && !isAlumRow(a));
  function ghostMini(n) {
    const span = el("span", "ghost-mini"); span.setAttribute("aria-label", "ghost vote " + n + " out of 5");
    for (let k = 1; k <= 5; k++) span.appendChild(cookieEl(k <= n, { dots: false }));
    return span;
  }
  $("ateForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const away = myAbsence(state.day), st = $("ateStatus");
    if (!away || !state.sb) return;
    const ate = $("ateInput").value.trim().slice(0, 120);
    $("ateSave").disabled = true; st.className = "status"; st.textContent = "Sharing…";
    const { error } = await state.sb.from("absences").update({ ate }).eq("day", away.day).eq("voter_id", away.voter_id);
    $("ateSave").disabled = false;
    if (error) { st.className = "status err"; st.textContent = "Didn't save. Check your connection and try again."; return; }
    away.ate = ate;
    st.className = "status ok"; st.textContent = ate ? "Shared ✓" : "Removed";
    $("ateSave").textContent = ate ? "Update" : "Share";
    renderTally();
  });

  // ---------- up/down votes on ratings ----------
  const reactionsFor = (day, rated) => state.reactions.filter((x) => x.day === day && x.rated_voter_id === rated);
  // People who react have rated or marked themselves out that day, so their name comes from there.
  function nameOf(id, day) {
    if (isMe(id)) return "You";
    const same = state.votes.find((v) => v.voter_id === id && v.day === day) || state.absences.find((a) => a.voter_id === id && a.day === day);
    if (same && same.voter_name) return same.voter_name;
    const any = state.votes.find((v) => v.voter_id === id && v.voter_name) || state.absences.find((a) => a.voter_id === id && a.voter_name);
    return any ? any.voter_name : "Someone without a name";
  }
  function tallyReactions(day, rated) {
    let up = 0, down = 0, mine = 0, t_mineId = null; const upBy = [], downBy = [];
    reactionsFor(day, rated).forEach((x) => {
      if (x.value === 1) { up++; upBy.push(nameOf(x.voter_id, day)); }
      else if (x.value === -1) { down++; downBy.push(nameOf(x.voter_id, day)); }
      if (isMe(x.voter_id)) { mine = x.value; t_mineId = x.voter_id; }
    });
    return { up, down, mine, mineId: t_mineId, net: up - down, upBy, downBy };
  }
  async function react(day, rated, value) {
    if (!state.sb || isMe(rated)) return;
    const cur = tallyReactions(day, rated).mine;
    const row = { day, rated_voter_id: rated, voter_id: tallyReactions(day, rated).mineId || voterId, value: cur === value ? 0 : value };
    const prev = state.reactions.slice();
    mergeRow(state.reactions, row, ["day", "rated_voter_id", "voter_id"]); renderTally(); // show it right away
    const { error } = await state.sb.from("rating_votes").upsert(row);
    if (error) { state.reactions = prev; renderTally(); banner("Your vote didn't save. Check your connection and try again."); }
  }
  function mergeRow(list, row, keys) {
    const i = list.findIndex((x) => keys.every((k) => x[k] === row[k]));
    if (i >= 0) list[i] = Object.assign({}, list[i], row); else list.push(row);
  }

  function mergeVote(row) {
    const i = state.votes.findIndex((v) => v.day === row.day && v.voter_id === row.voter_id);
    if (i >= 0) state.votes[i] = row; else state.votes.push(row);
  }
  function banner(msg) { const b = $("banner"); b.textContent = msg; b.hidden = !msg; }

  // ---------- rendering ----------
  function ratingsFor(day) {
    return state.votes.filter((v) => v.day === day && v.stars >= 1 && v.stars <= 5)
      .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
  }
  const avg = (xs) => xs.reduce((a, x) => a + x.stars, 0) / xs.length;

  function hue(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
  // ---------- profile pictures (011_profile_pictures.sql): a color + an emoji, matched by name ----------
  const PIC_COLORS = [["#b8692e", "Caramel"], ["#6b3e26", "Cocoa"], ["#b3322c", "Cherry"], ["#d0634a", "Coral"], ["#c2577a", "Rose"], ["#7a4a8c", "Plum"],
    ["#4a5fa8", "Blueberry"], ["#2f6f9f", "Ocean"], ["#2c7c74", "Teal"], ["#4e7a35", "Matcha"], ["#b8860b", "Honey"], ["#4a5563", "Slate"]];
  const PIC_EMOJI = ["🍕", "🍔", "🌮", "🍣", "🍜", "🥗", "🥐", "🍩", "🍪", "🧁", "🍦", "🥑", "🌶️", "🍓", "🍋", "🍉", "☕", "🧋", "🍿", "🥨",
    "🐶", "🐱", "🦊", "🐼", "🐸", "🦄", "🐙", "🌻", "🌈", "⭐", "🔥", "🎸", "⚽", "🎮", "🚀", "👾", "😎", "🤠", "🥳", "🤖"];
  let pics = {}, picsOn = false, picDraft = null;
  const picKey = (name) => (name || "").trim().toLowerCase();
  const picFor = (name) => pics[picKey(name)] || null;
  function avatar(name, id) {
    const el = document.createElement("span"); el.className = "avatar";
    const pic = picFor(name);
    if (pic) el.style.background = pic.color;
    else { const h = hue(id); el.style.background = "hsl(" + (8 + (h % 40)) + " " + (35 + (h % 25)) + "% " + (30 + (h % 4) * 6) + "%)"; }
    if (pic && pic.emoji) { el.textContent = pic.emoji; el.classList.add("has-emoji"); }
    else el.textContent = (name || "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
    el.setAttribute("aria-hidden", "true");
    return el;
  }
  async function loadPics() {
    if (!state.sb) return;
    const { data, error } = await state.sb.from("profile_pictures").select("name_key, color, emoji");
    picsOn = !error; pics = {};
    if (!error) data.forEach((r) => { pics[r.name_key] = { color: r.color, emoji: r.emoji }; });
    rerenderPeople();
  }
  function rerenderPeople() { if (state.loaded) render(); renderQotd(); renderProfile(); renderPicLink(); }
  function renderPicLink() { // "Your picture" next to "Rating as …" once you have a profile to show it in
    const key = state.ins && state.ins.keyOf ? state.ins.keyOf(voterId, knownName()) : null;
    $("picLink").hidden = !(picsOn && key && knownName());
  }

  function render() {
    const isToday = state.day === lunchToday;
    $("dateLabel").textContent = isToday && lunchToday === today ? "Today · " + pretty(state.day, { month: "short", day: "numeric" }) : pretty(state.day, { weekday: "short", month: "short", day: "numeric" });
    $("nextDay").disabled = stepWorkday(state.day, 1) > today;
    $("goToday").hidden = isToday;
    $("lunchEyebrow").textContent = isToday && lunchToday === today ? "On the menu today" : "On the menu that day";

    const lunch = state.days[state.day];
    const nameEl = $("lunchName");
    nameEl.textContent = lunch || (state.loaded ? "Nobody has named this lunch yet" : "Loading…");
    nameEl.classList.toggle("empty", !lunch);
    nameEl.hidden = state.editing;
    $("lunchForm").hidden = !state.editing;
    $("editLunch").hidden = state.editing || !state.sb;
    $("editLunch").textContent = lunch ? "Change name" : "Name this lunch";

    computeInsights();
    renderName(); renderLunchNames();
    renderCal(); renderSync(); renderAway(); renderStreak(); renderTally(); renderBoard(); renderRecap(); renderTaste(); renderProfile(); renderPicLink(); renderShare();
  }

  // "8 ratings" / "2 out of office": hover, focus or tap to see who. Names only, never scores.
  function namesPop(label, heading, ids) {
    const attr = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const names = ids.map((r) => (isMe(r.voter_id) ? "You" : (r.voter_name || "A coworker")));
    return '<button type="button" class="out-count" data-tip="' + attr(heading + ":\n" + names.join(names.length > 10 ? ", " : "\n")) +
      '" aria-label="' + attr(label + ": " + names.join(", ")) + '">' + label + "</button>";
  }
  // For a repeat lunch: how it did the previous time it was served (only if you can already see that day).
  function previousVisit(day) {
    const name = (state.days[day] || "").trim().toLowerCase();
    if (!name) return null;
    const prev = Object.keys(state.days).filter((d) => d < day && (state.days[d] || "").trim().toLowerCase() === name && ratingsFor(d).length).sort().pop();
    if (!prev || resultsHidden(prev)) return null;
    return { day: prev, avg: avg(ratingsFor(prev)) };
  }
  function trendBits(now, before) {
    const r1 = (x) => Number(x.toFixed(1)); // compare the numbers people actually see
    const diff = Math.round((r1(now) - r1(before)) * 10) / 10;
    if (Math.abs(diff) < 0.05) return { cls: "same", text: "same as before" };
    return diff > 0 ? { cls: "up", text: "↑ " + diff.toFixed(1) } : { cls: "down", text: "↓ " + Math.abs(diff).toFixed(1) };
  }
  function ghostLine(day) {
    if (!state.canGhost) return "";
    const g = ghostsFor(day);
    if (!g.length) return "";
    const ga = g.reduce((t, a) => t + a.ghost, 0) / g.length;
    const attr = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const lines = g.map((a) => (isMe(a.voter_id) ? "You" : (a.voter_name || "A coworker")) + ": " + a.ghost);
    const label = g.length === 1 ? "1 person who was out" : g.length + " people who were out";
    return '<p class="ghostline">Ghost votes from ' +
      '<button type="button" class="out-count" data-tip="' + attr("Ghost votes:\n" + lines.join("\n")) + '" aria-label="' + attr(label + ": " + lines.join(", ")) + '">' + label + "</button>" +
      ": " + ga.toFixed(1) + " · not counted</p>";
  }
  function lastTimeLine(day, now) {
    const pv = previousVisit(day);
    if (!pv) return "";
    const t = trendBits(now, pv.avg);
    return '<p class="lasttime">Last time: ' + pv.avg.toFixed(1) + " on " + pretty(pv.day, { weekday: "short", month: "short", day: "numeric" }) +
      ' <span class="trend ' + t.cls + '">' + t.text + "</span></p>";
  }

  // A 1-5 scale: a dot at the average, a faint band from the lowest to the highest rating.
  // Used on the leaderboard and in the weekly recap so every score reads on the same ruler.
  function scoreStrip(avgV, lo, hi, tip) {
    const pos = (x) => ((Math.min(5, Math.max(1, x)) - 1) / 4) * 100;
    const s = el("span", "strip has-tip"); s.tabIndex = 0; s.dataset.tip = tip;
    s.setAttribute("role", "img"); s.setAttribute("aria-label", tip.replace(/\n/g, ". "));
    for (let k = 1; k <= 5; k++) { const t = el("i", "tick"); t.style.left = pos(k) + "%"; s.appendChild(t); }
    const r = el("i", "range"); r.style.left = pos(lo) + "%"; r.style.width = Math.max(0, pos(hi) - pos(lo)) + "%"; s.appendChild(r);
    const d = el("i", "dot"); d.style.left = pos(avgV) + "%"; s.appendChild(d);
    return s;
  }
  const spreadOf = (rs) => ({ lo: Math.min(...rs.map((r) => r.stars)), hi: Math.max(...rs.map((r) => r.stars)) });

  function renderTally() {
    const body = $("tallyBody");
    if (!state.loaded) return;
    const rs = ratingsFor(state.day);
    if (resultsHidden(state.day)) {
      const n = rs.length;
      playOnce(body, state.day + "|locked");
      body.innerHTML = '<div class="locked">' + cookie(false, { face: 3 }) + '<div><p class="locked-title">Rate it to see the results</p><p class="empty-note">' +
        (n ? namesPop(n + (n === 1 ? " coworker" : " coworkers"), "Rated so far", rs) + (n === 1 ? " has" : " have") + " rated this lunch. Results appear once you've added yours" + (state.extras ? ", or said you were out of the office." : ".")
           : "Nobody has rated this lunch yet. Be the first to tap a biscuit above.") + "</p></div></div>";
      return;
    }
    if (!rs.length) { body.innerHTML = '<p class="empty-note">No ratings for this day yet.' + (canVoteDay() && !myAbsence(state.day) && !meAlumOn(state.day) ? " Be the first to tap a biscuit above." : "") + "</p>" + ghostLine(state.day); renderAtHome(body); renderAlumni(body); return; }
    const counts = [0, 0, 0, 0, 0, 0]; rs.forEach((r) => counts[r.stars]++);
    const max = Math.max(...counts);
    let html = '<div class="tally"><div class="badge">' + cookie(true, { dots: false }) + '<div><span class="num">' + avg(rs).toFixed(1) + '</span><span class="of">OUT OF 5</span></div></div><div class="dist">';
    const myStars = (myVote(state.day) || {}).stars;
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    for (let i = 5; i >= 1; i--) {
      const who = rs.filter((r) => r.stars === i).map((r) => (isMe(r.voter_id) ? "You" : (r.voter_name || "A coworker")));
      const share = Math.round((counts[i] / rs.length) * 100);
      const tip = LABELS[i] + "\n" + (who.length ? who.join(", ") : "Nobody");
      html += '<div class="row has-tip' + (i === myStars ? " me" : "") + '" tabindex="0" data-tip="' + esc(tip) + '" aria-label="' + esc(i + " biscuits: " + counts[i] + " (" + share + "%). " + (who.join(", ") || "Nobody")) + '">' +
        '<span class="lbl">' + i + cookie(true, { dots: false }) + '</span><span class="bar"><i style="width:' + (max ? (counts[i] / max) * 100 : 0) + '%"></i></span>' +
        '<span class="cnt">' + counts[i] + (counts[i] ? ' <small>' + share + "%</small>" : "") + "</span></div>";
    }
    const outList = state.absences.filter((a) => a.day === state.day && !isAlumRow(a));
    const out = outList.length;
    const outBtn = out ? " · " + namesPop(out + " out of office", "Out of office", outList) : "";
    html += '</div><span class="sub">' + namesPop(rs.length + " rating" + (rs.length > 1 ? "s" : ""), "Rated by", rs) + " so far" + outBtn + "</span></div>";
    html += lastTimeLine(state.day, avg(rs));
    html += ghostLine(state.day);
    html += '<ul class="voters" id="voterList"></ul>';
    body.innerHTML = html;
    if (playOnce(body, state.day + "|open")) countUp(body.querySelector(".badge .num"), avg(rs), 1);
    const list = $("voterList");
    if (state.extras) {
      rs.forEach((r) => { r._score = tallyReactions(r.day, r.voter_id); });
      rs.sort((a, b) => b._score.net - a._score.net || String(b.updated_at).localeCompare(String(a.updated_at)));
    }
    rs.forEach((r) => {
      const li = document.createElement("li");
      const mid = document.createElement("div");
      const who = document.createElement("div"); who.className = "who";
      who.appendChild(nameEl(isMe(r.voter_id) ? "You" : (r.voter_name || "A coworker"), r.voter_id, r.voter_name));
      mid.appendChild(who);
      if (r.comment) { const n = document.createElement("div"); n.className = "note"; n.textContent = r.comment; mid.appendChild(n); }
      if (state.extras) mid.appendChild(reactionRow(r));
      const sc = document.createElement("div"); sc.className = "score";
      for (let k = 1; k <= 5; k++) sc.appendChild(cookieEl(k <= r.stars, { dots: false }));
      sc.setAttribute("role", "img"); sc.setAttribute("aria-label", r.stars + " out of 5 biscuits");
      const st = state.ins ? state.ins.streakFor(r.voter_id, r.voter_name) : 0;
      if (st >= 2) { const c = document.createElement("span"); c.className = "streak-chip"; c.textContent = "🔥 " + st; c.title = st + " lunches in a row"; who.appendChild(c); }
      li.style.setProperty("--i", list.children.length);
      li.append(personAvatar(r.voter_name, r.voter_id), mid, sc); list.appendChild(li);
    });
    renderAtHome(body);
    renderAlumni(body);
  }

  // What the out-of-office crowd had instead, so they're part of the day too.
  function renderAtHome(body) {
    if (!state.canShareAte) return;
    const out = state.absences.filter((a) => a.day === state.day && !isAlumRow(a));
    const shared = out.filter((a) => (a.ate || "").trim());
    if (!shared.length) {
      if (myAbsence(state.day) && !meAlumOn(state.day)) { const p = el("p", "pending", "Nobody who was out has shared their lunch yet. Be the first above!"); const box = el("div", "athome"); box.append(el("h3", null, "Meanwhile, out of office"), p); body.appendChild(box); }
      return;
    }
    const box = el("div", "athome"), ul = el("ul");
    box.append(el("h3", null, "Meanwhile, out of office"), ul);
    shared.forEach((a, i) => {
      const li = el("li"); li.style.setProperty("--i", i);
      const mid = el("div");
      const whoA = el("div", "who"); whoA.appendChild(nameEl(isMe(a.voter_id) ? "You" : (a.voter_name || "A coworker"), a.voter_id, a.voter_name));
      mid.append(whoA, el("div", "had", a.ate));
      if (state.canGhost && a.ghost) { const gv = el("div", "ghostvote", "ghost vote"); gv.appendChild(ghostMini(a.ghost)); mid.appendChild(gv); }
      if (state.oooOn) mid.appendChild(oooVoteRow(a));
      li.append(personAvatar(a.voter_name, a.voter_id), mid); ul.appendChild(li);
    });
    const quiet = out.length - shared.length;
    if (quiet) box.appendChild(el("p", "pending", quiet + " more " + (quiet === 1 ? "was" : "were") + " out and didn't say what they had."));
    body.appendChild(box);
  }

  // ---------- up/down votes on out-of-office meals (same buttons as on ratings) ----------
  function oooTally(a) {
    let up = 0, down = 0, mine = 0, mineId = null; const upBy = [], downBy = [];
    state.oooVotes.forEach((x) => {
      if (x.day !== a.day || x.ooo_voter_id !== a.voter_id) return;
      const who = isMe(x.voter_id) ? "You" : (x.voter_name || "A coworker");
      if (x.value === 1) { up++; upBy.push(who); } else if (x.value === -1) { down++; downBy.push(who); }
      if (isMe(x.voter_id)) { mine = x.value; mineId = x.voter_id; }
    });
    return { up, down, mine, mineId, upBy, downBy };
  }
  function oooVoteRow(a) {
    const t = oooTally(a), own = isMe(a.voter_id);
    const row = el("div", "react");
    const whose = own ? "your meal" : (a.voter_name || "this coworker") + "'s meal";
    [[1, "up", t.up, t.upBy, "Upvoted by "], [-1, "down", t.down, t.downBy, "Downvoted by "]].forEach(([val, cls, n, by, byLabel]) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "react-btn " + cls + (t.mine === val ? " mine" : "");
      const off = own || !state.sb;
      b.classList.toggle("off", off);
      if (off) b.setAttribute("aria-disabled", "true");
      b.setAttribute("aria-pressed", String(t.mine === val));
      const list = by.length ? byLabel + by.join(", ") : (val === 1 ? "No upvotes yet" : "No downvotes yet");
      b.dataset.tip = list + (own ? " · You can't vote on your own meal" : "");
      b.setAttribute("aria-label", (val === 1 ? "Upvote " : "Downvote ") + whose + ". " + list);
      b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + (val === 1 ? "M8 3l5 6H3z" : "M8 13L3 7h10z") + '"/></svg>';
      b.appendChild(el("span", n ? null : "zero", String(n)));
      b.addEventListener("click", () => { if (!off) voteOoo(a, val); });
      row.appendChild(b);
    });
    return row;
  }
  async function voteOoo(a, value) {
    const t = oooTally(a);
    const row = { day: a.day, ooo_voter_id: a.voter_id, voter_id: t.mineId || voterId,
      voter_name: $("voterName").value.trim().slice(0, 40), value: t.mine === value ? 0 : value };
    const prev = state.oooVotes.slice();
    mergeRow(state.oooVotes, row, ["day", "ooo_voter_id", "voter_id"]); renderTally(); // show it right away
    const { error } = await state.sb.from("ooo_votes").upsert(row);
    if (error) { state.oooVotes = prev; renderTally(); banner("Your vote didn't save. Check your connection and try again."); }
  }

  function reactionRow(r) {
    const t = r._score || tallyReactions(r.day, r.voter_id);
    const own = isMe(r.voter_id);
    const row = document.createElement("div"); row.className = "react";
    const who = isMe(r.voter_id) ? "your rating" : (r.voter_name || "this coworker") + "'s rating";
    [[1, "up", t.up, "Agree with ", t.upBy, "Upvoted by "], [-1, "down", t.down, "Disagree with ", t.downBy, "Downvoted by "]].forEach(([val, cls, n, verb, by, byLabel]) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "react-btn " + cls + (t.mine === val ? " mine" : "");
      const off = own || !state.sb;
      b.classList.toggle("off", off);
      if (off) b.setAttribute("aria-disabled", "true"); // not `disabled`, so hovering still shows who voted
      b.setAttribute("aria-pressed", String(t.mine === val));
      const list = by.length ? byLabel + by.join(", ") : (val === 1 ? "No upvotes yet" : "No downvotes yet");
      b.dataset.tip = list + (own ? " · You can't vote on your own rating" : "");
      b.setAttribute("aria-label", verb + who + ". " + list);
      b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + (val === 1 ? "M8 3l5 6H3z" : "M8 13L3 7h10z") + '"/></svg>';
      const c = document.createElement("span"); c.textContent = n; if (!n) c.className = "zero"; b.appendChild(c);
      b.addEventListener("click", () => { if (!off) react(r.day, r.voter_id, val); });
      row.appendChild(b);
    });
    return row;
  }

  function renderBoard() {
    const body = $("boardBody");
    if (!state.loaded) return;
    const groups = {};
    const allDays = new Set([...Object.keys(state.days), ...state.votes.map((v) => v.day)]);
    let hiddenDays = 0;
    allDays.forEach((d) => {
      const rs = ratingsFor(d); if (!rs.length) return;
      if (resultsHidden(d)) { hiddenDays++; return; }
      const name = state.days[d] || "Unnamed lunch";
      const key = name.trim().toLowerCase();
      const g = groups[key] || (groups[key] = { name, days: [], ratings: [] });
      g.days.push(d); g.ratings.push(...rs);
    });
    // Ranked by average weighted by number of ratings (see LunchInsights.weighted), so a single 5 doesn't top the board.
    const officeMean = state.votes.length ? avg(state.votes) : 3;
    const score = (g) => window.LunchInsights ? LunchInsights.weighted(g.ratings.reduce((t, x) => t + x.stars, 0), g.ratings.length, officeMean) : avg(g.ratings);
    const rows = Object.values(groups).map((g) => ({ ...g, avg: avg(g.ratings), score: score(g) }))
      .sort((a, b) => b.score - a.score || b.ratings.length - a.ratings.length);
    const hiddenNote = hiddenDays ? '<p class="empty-note board-note">' + (hiddenDays === 1 ? "1 recent lunch joins" : hiddenDays + " recent lunches join") + " the leaderboard once you've rated " + (hiddenDays === 1 ? "it" : "them") + ".</p>" : "";
    if (!rows.length) { body.innerHTML = '<p class="empty-note">Lunches show up here, ranked by average biscuits (weighted by how many ratings each got), once people start rating them.</p>' + hiddenNote; return; }
    const table = document.createElement("table"); table.className = "board";
    table.innerHTML = '<thead><tr><th>#</th><th>Lunch</th><th style="text-align:right">Avg</th></tr></thead>';
    const tb = document.createElement("tbody");
    rows.forEach((r, i) => {
      const tr = document.createElement("tr"); if (i < 3) tr.className = i === 0 ? "top first" : "top";
      const last = r.days.sort().slice(-1)[0];
      const tdR = document.createElement("td"); tdR.className = "rank"; tdR.textContent = i + 1;
      const tdD = document.createElement("td"); tdD.className = "dish"; tdD.textContent = r.name;
      if (r.avg >= 4.5 && r.ratings.length >= 3) { const p = document.createElement("span"); p.className = "pill good"; p.textContent = "crowd favorite"; tdD.appendChild(p); }
      if (r.avg < 2.5 && r.ratings.length >= 3) { const p = document.createElement("span"); p.className = "pill bad"; p.textContent = "retire it"; tdD.appendChild(p); }
      const sm = document.createElement("small");
      sm.textContent = (r.days.length > 1 ? "Served " + r.days.length + " times · last " : "Served ") + pretty(last, { month: "short", day: "numeric" }) + " · " + r.ratings.length + " rating" + (r.ratings.length > 1 ? "s" : "");
      if (state.canGhost) {
        const g = r.days.flatMap((d) => ghostsFor(d));
        if (g.length) sm.textContent += " · " + g.length + " ghost vote" + (g.length > 1 ? "s" : "") + " (" + (g.reduce((t, a) => t + a.ghost, 0) / g.length).toFixed(1) + ")";
      }
      tdD.appendChild(sm);
      const sp = spreadOf(r.ratings);
      tdD.appendChild(scoreStrip(r.avg, sp.lo, sp.hi, "Average " + r.avg.toFixed(1) + " · lowest " + sp.lo + " · highest " + sp.hi + "\n" +
        r.ratings.length + " rating" + (r.ratings.length > 1 ? "s" : "") + (r.days.length > 1 ? " across " + r.days.length + " visits" : "") +
        " · ranking score " + r.score.toFixed(2)));
      const tdA = document.createElement("td"); tdA.className = "avg";
      const av = document.createElement("span"); av.textContent = r.avg.toFixed(1); av.appendChild(cookieEl(true, { dots: false }));
      av.setAttribute("aria-label", r.avg.toFixed(1) + " out of 5"); tdA.appendChild(av);
      if (r.days.length > 1) { // served more than once: latest visit vs the one before
        const ds = r.days.slice().sort(), dayAvg = (d) => avg(ratingsFor(d));
        const t = trendBits(dayAvg(ds[ds.length - 1]), dayAvg(ds[ds.length - 2]));
        const tr2 = document.createElement("span"); tr2.className = "trend " + t.cls; tr2.textContent = t.cls === "same" ? "=" : t.text.replace(" ", "");
        tr2.title = "Last visit vs the one before: " + t.text; tr2.setAttribute("aria-label", tr2.title); tdA.appendChild(tr2);
      }
      tr.style.setProperty("--i", i);
      tr.append(tdR, tdD, tdA); tb.appendChild(tr);
    });
    table.appendChild(tb);
    body.replaceChildren(table);
    playOnce(body, rows.map((r) => r.name).join("|") + "|" + hiddenDays);
    body.insertAdjacentHTML("beforeend", '<p class="empty-note board-note">Ranked by average, weighted by number of ratings: a lunch with only a few ratings is pulled toward the office average (' +
      officeMean.toFixed(1) + ") until more people weigh in.</p>");
    if (hiddenNote) body.insertAdjacentHTML("beforeend", hiddenNote);
  }

  // ---------- streaks, recap, taste twins (see insights.js) ----------
  function computeInsights() {
    if (!state.loaded || !window.LunchInsights) { state.ins = null; return; }
    const workdays = (d) => !isNoLunchDay(d);
    const days = {}; Object.keys(state.days).filter(workdays).forEach((d) => { days[d] = state.days[d]; });
    state.ins = LunchInsights.build({
      votes: state.votes.filter((v) => workdays(v.day)),
      absences: state.absences.filter((a) => workdays(a.day) && !isAlumRow(a)),
      reactions: state.reactions, days, myId: voterId, myName: $("voterName").value.trim() || store("lunch.name") || "", isMe, today, isHidden: resultsHidden,
    });
  }

  function renderStreak() {
    const el = $("streakLine"); const ins = state.ins;
    const n = ins ? ins.myStreak : 0;
    const doneToday = myVote(lunchToday) || myAbsence(lunchToday);
    if (!n || state.day !== lunchToday || meAlumOn(lunchToday)) { el.hidden = true; return; }
    el.hidden = false;
    el.textContent = doneToday
      ? "🔥 You're on a " + n + "-lunch streak. Out-of-office days count too."
      : "🔥 Rate " + (lunchToday === today ? "today's" : pretty(lunchToday, { weekday: "long" }) + "'s") + " lunch (or mark yourself out) to keep your " + n + "-lunch streak going.";
  }

  const weekDates = (monday) => [0, 1, 2, 3, 4, 5, 6].map((i) => shift(monday, i)).filter((d) => !isNoLunchDay(d));
  const lunchNameOf = (d) => state.days[d] || "Unnamed lunch";
  const short = (d) => pretty(d, { weekday: "short", month: "short", day: "numeric" });
  $("prevWeek").addEventListener("click", () => { state.recapPicked = true; state.recapMonday = shift(state.recapMonday, -7); renderRecap(); });
  $("nextWeek").addEventListener("click", () => { state.recapPicked = true; if (state.recapMonday < mondayOf(lunchToday)) { state.recapMonday = shift(state.recapMonday, 7); renderRecap(); } });

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  const tied = (x) => !!(x && x.names && x.names.length > 1);
  function renderRecap() {
    const body = $("recapBody"), ins = state.ins, monday = state.recapMonday;
    const thisWeek = monday === mondayOf(lunchToday);
    $("weekLabel").textContent = thisWeek ? "This week" : "Week of " + pretty(monday, { month: "short", day: "numeric" });
    $("nextWeek").disabled = thisWeek;
    $("recapStatus").textContent = ""; $("recapText").hidden = true;
    if (!state.loaded || !ins) return;
    const r = ins.recap(monday, weekDates(monday), lunchNameOf, false);
    playOnce(body, monday + "|" + r.lunches + "|" + r.ratings);
    // Early in the week there's nothing to recap yet, so start on last week instead.
    if (!state.recapPicked && thisWeek && !r.lunches && !r.hiddenCount) { state.recapPicked = true; state.recapMonday = shift(monday, -7); return renderRecap(); }
    state.recapPicked = true;
    $("copyRecap").hidden = !r.lunches;
    body.replaceChildren();
    if (!r.lunches) {
      body.appendChild(el("p", "empty-note", r.hiddenCount
        ? "Rate this week's lunches (or mark yourself out) to see the recap."
        : "No lunches were rated this week."));
      return;
    }
    if (r.best) {
      const pod = el("div", "podium");
      const card = (cls, label, x) => { const d = el("div", cls); d.append(el("span", "eyebrow", label), el("span", "big-name", x.name), el("span", "detail", x.avg.toFixed(1) + " biscuits · " + x.n + (x.n === 1 ? " rating · " : " ratings · ") + short(x.day))); return d; };
      pod.appendChild(card("best", "Lunch of the week", r.best));
      if (r.worst) pod.appendChild(card("worst", "Biggest letdown", r.worst));
      body.appendChild(pod);
    }
    if (r.ranked && r.ranked.length >= 2) { // every lunch of the week on the same 1-5 ruler, in date order
      const g = el("div", "glance"); g.appendChild(el("span", "eyebrow", "Week at a glance"));
      const ul = el("ul");
      r.ranked.slice().sort((a, b) => a.day.localeCompare(b.day)).forEach((x) => {
        const li = el("li"); const rs2 = ratingsFor(x.day); const sp = spreadOf(rs2);
        li.append(el("span", "d", pretty(x.day, { weekday: "short" })), el("span", "nm", x.name),
          scoreStrip(x.avg, sp.lo, sp.hi, x.name + " · " + short(x.day) + "\nAverage " + x.avg.toFixed(1) + " · lowest " + sp.lo + " · highest " + sp.hi + " · " + x.n + " ratings"),
          el("span", "v", x.avg.toFixed(1)));
        ul.appendChild(li);
      });
      g.appendChild(ul); body.appendChild(g);
    }
    if (r.comment) {
      const q = el("blockquote", "quote");
      q.append(el("p", null, "\u201C" + r.comment.text + "\u201D"), el("span", null, r.comment.by + " · +" + r.comment.score + " · comment of the week"));
      body.appendChild(q);
    }
    const awards = [
      r.hot && [r.hot.names.length > 1 ? "Hottest streaks" : "Hottest streak", r.hot.name, "🔥 " + r.hot.n + " lunches in a row"],
      r.agreed && ["Most agreed-with", r.agreed.name, "+" + r.agreed.score + " from coworkers" + (tied(r.agreed) ? " each" : "")],
      r.harshest && [tied(r.harshest) ? "Harshest critics" : "Harshest critic", r.harshest.name, "Averaged " + r.harshest.avg.toFixed(1) + " biscuits" + (tied(r.harshest) ? " each" : "")],
      r.easiest && ["Easiest to please", r.easiest.name, "Averaged " + r.easiest.avg.toFixed(1) + " biscuits" + (tied(r.easiest) ? " each" : "")],
      r.contrarian && [tied(r.contrarian) ? "Contrarians" : "Contrarian", r.contrarian.name, r.contrarian.off.toFixed(1) + " biscuits off the group, on average"],
    ].filter(Boolean);
    if (awards.length) {
      const ul = el("ul", "awards");
      awards.forEach(([label, who, detail], n) => { const li = el("li"); li.style.setProperty("--n", n); li.append(el("span", "eyebrow", label), el("span", "who", who), el("span", "detail", detail)); ul.appendChild(li); });
      body.appendChild(ul);
    }
    let foot = r.lunches + " lunch" + (r.lunches > 1 ? "es" : "") + " · " + r.ratings + " rating" + (r.ratings === 1 ? "" : "s") + (r.outCount ? " · " + r.outCount + " out of office" : "");
    if (r.hiddenCount) foot += ". " + r.hiddenCount + " more lunch" + (r.hiddenCount > 1 ? "es join" : " joins") + " once you've rated " + (r.hiddenCount > 1 ? "them" : "it") + ".";
    body.appendChild(el("p", "recap-foot", foot));
  }

  // The recap for Teams: plain and tidy. Copied as rich text (bold headings, a real link) with a plain-text twin.
  function recapForTeams() {
    const monday = state.recapMonday;
    const r = state.ins.recap(monday, weekDates(monday), lunchNameOf, true);
    const days = weekDates(monday);
    const md = (d, withMonth) => parseYmd(d).toLocaleDateString(undefined, withMonth ? { month: "short", day: "numeric" } : { day: "numeric" });
    const first = days[0], last = days[days.length - 1];
    const range = first.slice(0, 7) === last.slice(0, 7) ? md(first, true) + "–" + md(last) : md(first, true) + " – " + md(last, true);
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const link = location.href.split("#")[0].split("?")[0];
    const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");

    const blocks = [];
    if (r.ranked && r.ranked.length)
      blocks.push({ head: "Rankings", lines: r.ranked.map((x, i) => (i + 1) + ". " + x.name + " · " + x.avg.toFixed(1) + " (" + plural(x.n, "rating") + ")") });
    if (r.comment)
      blocks.push({ head: "Comment of the week", lines: ["\u201C" + r.comment.text + "\u201D (" + r.comment.by + ", +" + r.comment.score + ")"] });
    const awards = [];
    if (r.hot) awards.push("Longest streak: " + r.hot.name + " (" + plural(r.hot.n, "lunch").replace("lunchs", "lunches") + ")");
    if (r.agreed) awards.push("Most agreed-with: " + r.agreed.name);
    if (r.harshest) awards.push((tied(r.harshest) ? "Harshest critics: " : "Harshest critic: ") + r.harshest.name + " (avg " + r.harshest.avg.toFixed(1) + ")");
    if (r.easiest) awards.push("Easiest to please: " + r.easiest.name + " (avg " + r.easiest.avg.toFixed(1) + ")");
    if (r.contrarian) awards.push((tied(r.contrarian) ? "Contrarians: " : "Contrarian: ") + r.contrarian.name);
    const pair = state.ins.taste.closestPair;
    if (pair) awards.push("Taste twins: " + pair.labelReal + " (" + similarity(pair.gap) + "% alike)");
    if (awards.length) blocks.push({ head: "Awards", lines: awards });

    const stats = plural(r.lunches, "lunch").replace("lunchs", "lunches") + " · " + plural(r.ratings, "rating") + (r.outCount ? " · " + r.outCount + " out of office" : "");
    const title = "Lunch recap · " + range;
    const text = [title, ""].concat(...blocks.map((b) => [b.head, ...b.lines, ""])).concat([stats, "Rate lunches: " + link]).join("\n");
    const html = "<p><b>" + esc(title) + "</b></p>" +
      blocks.map((b) => "<p><b>" + esc(b.head) + "</b><br>" + b.lines.map(esc).join("<br>") + "</p>").join("") +
      "<p>" + esc(stats) + "<br><a href=\"" + esc(link) + "\">Rate lunches</a></p>";
    return { text, html };
  }
  $("copyRecap").addEventListener("click", () => {
    if (!state.ins) return;
    const { text, html } = recapForTeams(), st = $("recapStatus"), pre = $("recapText");
    pre.textContent = text; pre.hidden = false; // show a preview of what was copied
    const done = () => { st.className = "status ok"; st.textContent = "Copied. Paste it in Teams."; };
    const fallback = () => { const rg = document.createRange(); rg.selectNodeContents(pre); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(rg); st.className = "status"; st.textContent = "Text selected. Press Ctrl+C to copy."; };
    if (!navigator.clipboard) return fallback();
    const plain = () => navigator.clipboard.writeText(text).then(done, fallback);
    if (window.ClipboardItem && navigator.clipboard.write) {
      navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]).then(done, plain);
    } else plain();
  });

  const similarity = (gap) => Math.round((1 - gap / 4) * 100);
  // Four quick figures: how much you've rated, how you rate compared with everyone, your streak.
  function renderMyNumbers(body) {
    const mine = state.votes.filter((v) => isMe(v.voter_id) && !isNoLunchDay(v.day));
    if (!mine.length) return;
    const seen = state.votes.filter((v) => !resultsHidden(v.day) && !isNoLunchDay(v.day));
    const myAvg = avg(mine), office = seen.length ? avg(seen) : myAvg;
    const diff = Math.round((Number(myAvg.toFixed(1)) - Number(office.toFixed(1))) * 10) / 10;
    const tile = (label, value, note) => { const d = el("div", "tile"); d.append(el("span", "tile-label", label), el("span", "tile-value", value)); if (note) d.appendChild(el("span", "tile-note", note)); return d; };
    const row = el("div", "tiles");
    row.append(
      tile("Lunches rated", String(mine.length)),
      tile("Your average", myAvg.toFixed(1), diff === 0 ? "Same as the office" : Math.abs(diff).toFixed(1) + (diff > 0 ? " above" : " below") + " the office"),
      tile("Office average", office.toFixed(1)),
      tile("Streak", String(state.ins ? state.ins.myStreak : 0), "lunches in a row"));
    body.appendChild(row);
  }

  function renderTaste() {
    const body = $("tasteBody"), ins = state.ins;
    if (!state.loaded || !ins) return;
    const t = ins.taste;
    body.replaceChildren();
    playOnce(body, (t.twin ? t.twin.name : "") + "|" + t.mine.length);
    renderMyNumbers(body);
    if (t.twin) {
      const box = el("div", "twin");
      const pair = el("span", "pair"); pair.append(cookieEl(true), cookieEl(true));
      const txt = el("div"); txt.append(el("span", "eyebrow", t.twin.count > 1 ? "Your taste twins (tied)" : "Your taste twin"), el("div", "big-name", t.twin.name),
        el("div", "detail", t.twin.count > 1 ? similarity(t.twin.gap) + "% alike each" : similarity(t.twin.gap) + "% alike across " + t.twin.shared + " lunches you both rated"));
      box.append(pair, txt); body.appendChild(box);
      if (t.mine.length > 1) {
        const ul = el("ul", "alike");
        t.mine.forEach((m) => {
          const li = el("li"); const bar = el("span", "bar"); const fill = el("i"); fill.style.width = similarity(m.gap) + "%"; bar.appendChild(fill);
          const nm = el("span", "nm"); nm.append(personButton(m.name, m.key), el("small", null, " · " + m.shared));
          li.append(nm, bar, el("span", "pct", similarity(m.gap) + "%"));
          if (t.twin.names && t.twin.names.includes(m.name)) li.classList.add("top");
          li.title = m.shared + " lunches you both rated"; ul.appendChild(li);
        });
        body.appendChild(ul);
      }
      if (t.opposite) {
        const pct = similarity(t.opposite.gap);
        body.appendChild(el("p", "empty-note", "Least alike: " + t.opposite.name + " (" + pct + "% alike" + (t.opposite.count > 1 ? " each" : "") + "). " +
          (pct >= 75 ? "Even so, you " + (t.opposite.count > 1 ? "all" : "two") + " agree most of the time." : pct >= 50 ? "You often see lunch differently." : "You " + (t.opposite.count > 1 ? "all" : "two") + " rarely agree.")));
      }
    } else {
      body.appendChild(el("p", "empty-note", t.myRated >= 2
        ? "Nobody has rated the same two lunches as you yet. Check back after a few more lunches."
        : "Rate at least two lunches to find out who in the office shares your taste."));
    }
    if (t.closestPair) {
      const p = t.closestPair;
      body.appendChild(el("p", "recap-foot", "Most alike in the office: " + p.label + " (" + similarity(p.gap) + "% alike" + (p.count > 1 ? " each" : " over " + p.shared + " lunches") + ")."));
    }
    const all = ins.everyone ? ins.everyone() : [];
    if (all.length) {
      const box = el("div", "everyone"), row = el("div", "p-people");
      box.append(el("span", "eyebrow", "Everyone's taste profiles"), row);
      all.forEach((x) => {
        const b = el("button", "p-chip"); b.type = "button"; b.append(avatar(x.realName, x.id), document.createTextNode(x.name + (alumSince(x.realName) ? " 🎓" : "")));
        b.title = "See " + (x.isMe ? "your" : x.name + "'s") + " taste profile";
        b.addEventListener("click", () => openProfile(x.key, b)); row.appendChild(b);
      });
      body.appendChild(box);
    }
  }

  // ---------- taste profiles: tap anyone's name ----------
  let profileKey = null, profileOpener = null;
  function personButton(label, key) {
    if (!key) return el("span", null, label);
    const b = el("button", "who-link", label); b.type = "button";
    b.title = "See " + (label === "You" ? "your" : label + "'s") + " taste profile";
    b.addEventListener("click", (e) => { e.stopPropagation(); openProfile(key, b); });
    return b;
  }
  // The picture next to a name opens the same profile (the name is the keyboard stop, so this one is skipped by Tab).
  function personAvatar(name, id) {
    const av = avatar(name, id), key = state.ins && state.ins.keyOf ? state.ins.keyOf(id, name) : null;
    if (!key) return av;
    const b = el("button", "av-link"); b.type = "button"; b.tabIndex = -1; b.setAttribute("aria-hidden", "true");
    b.title = "See " + (isMe(id) ? "your" : (name || "their") + "'s") + " taste profile";
    b.appendChild(av); b.addEventListener("click", (e) => { e.stopPropagation(); openProfile(key, b); });
    return b;
  }
  $("picLink").addEventListener("click", () => {
    const key = state.ins && state.ins.keyOf ? state.ins.keyOf(voterId, knownName()) : null;
    if (!key) return;
    const p = picFor(knownName()); picDraft = { color: p ? p.color : PIC_COLORS[0][0], emoji: p ? p.emoji : "" };
    openProfile(key, $("picLink"));
  });
  const nameEl = (label, id, name) => personButton(label, state.ins && state.ins.keyOf ? state.ins.keyOf(id, name) : null);
  function openProfile(key, opener) {
    profileKey = key; profileOpener = opener || null;
    $("pDrawer").hidden = false; $("pBackdrop").hidden = false;
    renderProfile(); $("pBody").scrollTop = 0;
    setTimeout(() => $("pClose").focus({ preventScroll: true }), 50);
  }
  function closeProfile() {
    picDraft = null;
    $("pDrawer").hidden = true; $("pBackdrop").hidden = true; profileKey = null;
    if (profileOpener && document.contains(profileOpener)) profileOpener.focus({ preventScroll: true });
  }
  $("pClose").addEventListener("click", closeProfile);
  $("pBackdrop").addEventListener("click", closeProfile);
  function renderProfile() {
    if (!profileKey || $("pDrawer").hidden || !state.ins || !state.ins.profile) return;
    const P = state.ins.profile(profileKey, lunchNameOf), body = $("pBody");
    if (!P) { closeProfile(); return; }
    const you = P.isMe, they = you ? "you" : "they", their = you ? "your" : "their", They = you ? "You" : P.realName;
    $("pEyebrow").textContent = you ? "Your taste profile" : "Taste profile";
    const keepScroll = body.scrollTop;
    body.replaceChildren();
    // Their color themes the whole profile (while editing yours, the preview color does).
    const myPic = you && picDraft ? picDraft : picFor(P.realName);
    if (myPic) { body.style.setProperty("--pc", myPic.color); body.classList.add("p-themed"); }
    else { body.style.removeProperty("--pc"); body.classList.remove("p-themed"); }
    const sec = (title, cls) => { const d = el("section", "p-sec" + (cls ? " " + cls : "")); if (title) d.appendChild(el("h3", null, title)); body.appendChild(d); return d; };
    const mini = (n) => { const x = el("span", "ghost-mini"); x.setAttribute("role", "img"); x.setAttribute("aria-label", n + " out of 5 biscuits"); for (let k = 1; k <= 5; k++) x.appendChild(cookieEl(k <= n, { dots: false })); return x; };
    const dayShort = (d) => pretty(d, { month: "short", day: "numeric" });
    const rich = (parts) => { const f = document.createDocumentFragment(); parts.forEach((x, i) => f.append(i % 2 ? el("b", null, x) : x)); return f; }; // "a", "bold", "c", ...

    // Hero: name, numbers at a glance, and a biscuit wearing their average face.
    const hero = el("div", "p-hero"), top = el("div", "p-hero-top"), hn = el("div", "p-hero-name");
    let av = avatar(P.realName, P.ids[0]);
    if (you && picDraft) { av.style.background = picDraft.color; av.textContent = picDraft.emoji || av.textContent; av.classList.toggle("has-emoji", !!picDraft.emoji);
      if (!picDraft.emoji) av.textContent = (P.realName || "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(); }
    av.classList.add("p-av");
    const h = el("h2", "p-name", you ? "You" : P.realName); h.id = "pName";
    const meta = [P.rated + (P.rated === 1 ? " lunch rated" : " lunches rated")];
    if (P.streak >= 2) meta.push("🔥 " + P.streak + " in a row");
    if (alumSince(P.realName)) meta.push("🎓 Alum since " + pretty(alumSince(P.realName), { month: "short", day: "numeric" }));
    hn.append(h, el("div", "p-meta", meta.join(" · ")));
    top.append(av, hn);
    if (P.rated) { const m = cookieEl(true, { face: Math.min(5, Math.max(1, Math.round(P.avg))) }); m.classList.add("p-mascot"); top.appendChild(m); }
    hero.appendChild(top);
    if (P.style) { const st = el("div", "p-style"); st.append(el("span", "p-style-title", P.style.title), el("span", "p-style-why", P.style.why)); hero.appendChild(st); }
    else if (P.rated) hero.appendChild(el("div", "p-style-why", "A rating style shows up after 3 rated lunches."));
    if (you && picsOn && !picDraft) {
      const eb = el("button", "p-edit-btn", "Change your picture"); eb.type = "button";
      eb.addEventListener("click", () => { const p = picFor(P.realName); picDraft = { color: p ? p.color : PIC_COLORS[0][0], emoji: p ? p.emoji : "" }; renderProfile(); });
      hero.appendChild(eb);
    }
    body.appendChild(hero);
    if (you && picDraft) body.appendChild(picEditor(P));

    requestAnimationFrame(() => { body.scrollTop = keepScroll; });
    const qa = profileAnswers(P);
    if (!P.rated && !qa.length) { body.appendChild(el("p", "empty-note", (you ? "You haven't" : P.realName + " hasn't") + " rated any lunches you can see yet.")); return; }

    if (P.badges.length) {
      const s1 = sec("Badges"), g = el("div", "p-badges");
      P.badges.forEach((x) => { const d = el("div", "p-badge"); d.append(el("span", "p-badge-icon", x.icon), el("span", "p-badge-title", x.title), el("span", "p-badge-why", x.why)); g.appendChild(d); });
      s1.appendChild(g);
    }

    if (P.rated) {
      const tile = (label, value, note) => { const d = el("div", "tile"); d.append(el("span", "tile-label", label), el("span", "tile-value", value)); if (note) d.appendChild(el("span", "tile-note", note)); return d; };
      const diff = Math.round((Number(P.avg.toFixed(1)) - Number(P.office.toFixed(1))) * 10) / 10;
      const tiles = el("div", "tiles");
      tiles.append(tile("Average", P.avg.toFixed(1), diff === 0 ? "Same as the office" : Math.abs(diff).toFixed(1) + (diff > 0 ? " above" : " below") + " the office"));
      if (P.match) tiles.appendChild(tile("Alike with you", P.match.pct + "%", P.match.shared + (P.match.shared === 1 ? " lunch" : " lunches") + " in common"));
      else tiles.appendChild(tile("Out of office", String(P.out), P.out === 1 ? "lunch missed" : "lunches missed"));
      if (state.extras) tiles.appendChild(tile("Agreed with", (P.agreed > 0 ? "+" : "") + P.agreed, "net up votes on " + their + " reviews"));
      tiles.appendChild(tile("Off from the office", "±" + P.offBy.toFixed(1), "biscuits on a typical lunch"));
      sec("By the numbers").appendChild(tiles);

      // Fun facts, only the ones there's enough data for.
      const facts = [];
      const clock = (m) => { const d = new Date(2000, 0, 1, Math.floor(m / 60), m % 60); return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }); };
      if (P.usualTime != null) facts.push(["⏰", [(you ? "You usually rate" : "Usually rates") + " around ", clock(P.usualTime), ""]]);
      if (P.moods) facts.push(["📅", ["Happiest on ", P.moods.happy.day, " (" + P.moods.happy.avg.toFixed(1) + "), grumpiest on ", P.moods.grumpy.day, " (" + P.moods.grumpy.avg.toFixed(1) + ")"]]);
      if (P.goTo && P.rated >= 3) facts.push(["🍪", ["Go-to rating: ", P.goTo.stars + (P.goTo.stars === 1 ? " biscuit" : " biscuits"), ", " + P.goTo.pct + "% of the time"]]);
      if (P.generous != null) facts.push(["💛", ["More generous than ", P.generous + "%", " of the office"]]);
      if (P.calledIt) facts.push(["🎯", ["Landed on the office average ", P.calledIt + (P.calledIt === 1 ? " time" : " times"), ""]]);
      if (P.firsts) facts.push(["⏱️", ["First to rate ", P.firsts + (P.firsts === 1 ? " lunch" : " lunches"), ""]]);
      if (P.words && !P.badges.some((x) => x.title === "Wordsmith")) facts.push(["✍️", ["Reviews average ", P.words + (P.words === 1 ? " word" : " words"), ""]]);
      const fives = P.dist[4] ? P.dist[4] + (P.dist[4] === 1 ? " perfect 5" : " perfect 5s") : "", ones = P.dist[0] ? P.dist[0] + (P.dist[0] === 1 ? " lonely 1" : " 1s") : "";
      if (fives || ones) facts.push(["🏅", fives && ones ? ["", fives, " and ", ones, " handed out"] : ["", fives || ones, " handed out"]]);
      if (P.ghosts) facts.push(["👻", ["", P.ghosts + (P.ghosts === 1 ? " ghost vote" : " ghost votes"), " cast from out of office"]]);
      if (facts.length) {
        const ul = el("ul", "p-facts");
        facts.forEach(([icon, parts]) => { const li = el("li"); li.append(el("span", "p-fact-icon", icon), el("span", "p-fact-text")); li.lastChild.appendChild(rich(parts)); ul.appendChild(li); });
        sec("Fun facts").appendChild(ul);
      }
    }

    if (qa.length) {
      const s2 = sec("Question of the week"), l = el("ul", "p-qa");
      qa.forEach((a) => {
        const li = el("li"); li.append(el("span", "p-qa-q", questionFor(a.day)), el("span", "p-qa-a", a.answer));
        const reps = qReplies.filter((r) => r.day === a.day && r.answer_voter_id === a.voter_id).length;
        li.appendChild(el("span", "p-qa-meta", weekLabel(a.day) + (reps ? " · " + reps + (reps === 1 ? " reply" : " replies") : "")));
        l.appendChild(li);
      });
      s2.appendChild(l);
    }
    if (!P.rated) return;

    const ds = sec("How " + they + " rate"), ul = el("ul", "p-dist"), most = Math.max(...P.dist, 1);
    for (let k = 5; k >= 1; k--) {
      const li = el("li"), bar = el("span", "bar"), fill = el("i"); fill.style.width = (P.dist[k - 1] / most * 100) + "%"; bar.appendChild(fill);
      const face = cookieEl(P.dist[k - 1] > 0, { face: k }); face.classList.add("k");
      li.append(face, bar, el("span", "c", String(P.dist[k - 1])));
      li.setAttribute("aria-label", P.dist[k - 1] + " lunches rated " + k); ul.appendChild(li);
    }
    ds.appendChild(ul);

    const lunchList = (title, rows, cls) => {
      if (!rows.length) return;
      const s3 = sec(title), l = el("ul", "p-list " + cls);
      rows.forEach((r) => { const li = el("li"); li.append(el("span", "ln", r.name), mini(r.stars), el("span", "sub", dayShort(r.day) + " · office average " + r.dayAvg.toFixed(1))); l.appendChild(li); });
      s3.appendChild(l);
    };
    lunchList("Favorites", P.favorites, "fav");
    lunchList("Least favorite", P.least, "least");

    if (P.hotTakes.length) {
      const s4 = sec("Hot takes"), l = el("ul", "p-takes");
      P.hotTakes.forEach((r) => {
        const li = el("li"), chip = el("span", "p-take-chip " + (r.gap > 0 ? "up" : "down"), (r.gap > 0 ? "+" : "−") + Math.abs(r.gap).toFixed(1));
        chip.title = (r.gap > 0 ? "Above" : "Below") + " the office average";
        const t = el("span", "p-take");
        t.append(rich([(you ? "You gave " : "Gave "), r.name, " " + r.stars + (r.stars === 1 ? " biscuit" : " biscuits") + " when the office averaged " + r.dayAvg.toFixed(1) + (r.gap > 0 ? ". Loved it more than most." : ". Not a fan.")]));
        li.append(chip, t); l.appendChild(li);
      });
      s4.appendChild(l);
    }

    if (P.twins.length || P.opposite) {
      const s5 = sec("Taste neighbors"), g = el("div", "p-people-cards");
      const card = (label, x, extra) => {
        const b = el("button", "p-person"); b.type = "button";
        const txt = el("span", "p-person-txt"); txt.append(el("span", "p-person-label", label), el("span", "p-person-name", x.name), el("span", "p-person-pct", x.pct + "% alike" + extra));
        const pp = state.ins.everyone().find((e) => e.key === x.key);
        b.append(avatar(pp ? pp.realName : x.name, pp ? pp.id : x.key), txt);
        b.addEventListener("click", () => openProfile(x.key, b)); return b;
      };
      if (P.twins.length) g.appendChild(card(P.twins.length > 1 ? "Taste twin (tied)" : "Taste twin", P.twins[0], P.twins.length > 1 ? " · +" + (P.twins.length - 1) + " more" : ""));
      if (P.opposite) g.appendChild(card("Least alike", P.opposite, ""));
      s5.appendChild(g);
    }

    if (P.bestReview || P.reviews.length) {
      const s6 = sec("Reviews");
      const quote = (r, star) => { const q = el("blockquote", "p-quote" + (star ? " best" : "")); if (star) q.appendChild(el("span", "p-quote-tag", "Most agreed-with · +" + r.net)); q.append(el("q", null, r.comment), el("span", "p-quote-meta", r.name + " · " + dayShort(r.day) + " · " + r.stars + "/5")); return q; };
      if (P.bestReview) s6.appendChild(quote(P.bestReview, true));
      P.reviews.filter((r) => !P.bestReview || r.day !== P.bestReview.day).forEach((r) => s6.appendChild(quote(r, false)));
    }
  }
  function picEditor(P) {
    const box = el("section", "p-sec p-editor");
    box.appendChild(el("h3", null, "Your picture"));
    const sw = el("div", "pic-swatches"); sw.setAttribute("role", "radiogroup"); sw.setAttribute("aria-label", "Color");
    PIC_COLORS.forEach(([c, label]) => {
      const b = el("button", "pic-swatch"); b.type = "button"; b.style.background = c; b.title = label;
      b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(picDraft.color === c)); b.setAttribute("aria-label", label);
      b.addEventListener("click", () => { picDraft.color = c; renderProfile(); });
      sw.appendChild(b);
    });
    const em = el("div", "pic-emoji"); em.setAttribute("role", "radiogroup"); em.setAttribute("aria-label", "Emoji");
    // An emoji typed below that isn't in the grid shows up first, already picked.
    const extra = picDraft.emoji && !PIC_EMOJI.includes(picDraft.emoji) ? [picDraft.emoji] : [];
    ["", ...extra, ...PIC_EMOJI].forEach((e) => {
      const b = el("button", "pic-em" + (e ? "" : " initials"), e || (P.realName || "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase());
      b.type = "button"; b.title = e ? "Use " + e : "Just my initials";
      b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(picDraft.emoji === e)); b.setAttribute("aria-label", e || "Initials");
      b.addEventListener("click", () => { picDraft.emoji = e; renderProfile(); });
      em.appendChild(b);
    });
    // Any emoji at all: type or paste it with the device's own emoji keyboard (pages can't list those).
    const any = el("input", "pic-any"); any.type = "text"; any.placeholder = "Or type any emoji…"; any.autocomplete = "off";
    any.setAttribute("aria-label", "Type any emoji"); any.setAttribute("enterkeyhint", "done");
    const anyNote = el("span", "pic-any-note", "Tip: on a laptop, press Win + . (Windows) or Ctrl + Cmd + Space (Mac) to open the emoji keyboard.");
    any.addEventListener("input", () => {
      const e = lastEmoji(any.value);
      if (!e) return;
      picDraft.emoji = e; picFocusAny = true; renderProfile();
    });
    const row = el("div", "pic-actions"), save = el("button", "btn primary", "Save picture"), cancel = el("button", "linkbtn subtle", "Cancel"), st = el("span", "status");
    save.type = "button"; cancel.type = "button"; st.setAttribute("role", "status");
    cancel.addEventListener("click", () => { picDraft = null; renderProfile(); });
    save.addEventListener("click", async () => {
      const name = knownName();
      if (!name) { closeProfile(); askWho("Tell us your name first, then pick your picture."); return; }
      save.disabled = true; st.className = "status"; st.textContent = "Saving…";
      const row2 = { name_key: picKey(name), voter_id: voterId, color: picDraft.color, emoji: picDraft.emoji };
      const { error } = await state.sb.from("profile_pictures").upsert(row2, { onConflict: "name_key" });
      save.disabled = false;
      if (error) { st.className = "status err"; st.textContent = "Didn't save. Try again."; return; }
      pics[row2.name_key] = { color: row2.color, emoji: row2.emoji }; picDraft = null;
      rerenderPeople();
    });
    row.append(save, cancel, st);
    box.append(el("span", "pic-label", "Color"), sw, el("span", "pic-label", "Emoji"), em, any, anyNote, row);
    if (picFocusAny) { picFocusAny = false; requestAnimationFrame(() => any.focus({ preventScroll: true })); }
    return box;
  }
  let picFocusAny = false;
  // The last whole emoji in some text (keeps skin tones, flags and family sequences together), or "".
  function lastEmoji(text) {
    const isEmoji = (g) => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g) && [...g].length <= 16;
    let parts;
    try { parts = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map((x) => x.segment); }
    catch (e) { parts = text.match(/\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*|\p{Regional_Indicator}{2}/gu) || []; }
    for (let i = parts.length - 1; i >= 0; i--) if (isEmoji(parts[i])) return parts[i];
    return "";
  }
  // ---------- what's new: pops up once per version ----------
  // Built from changelog.js: the newest release in full (with shortcuts), then every earlier one.
  const CHANGELOG = window.LUNCH_CHANGELOG || [];
  const APP_VERSION = CHANGELOG.length ? CHANGELOG[0].version : "";
  const wn = $("whatsNew");
  $("wnCookie").appendChild(cookieEl(true, { face: 5 }));
  $("appVersion").textContent = APP_VERSION ? "v" + APP_VERSION : "";
  const myProfileKey = () => (state.ins && state.ins.keyOf ? state.ins.keyOf(voterId, knownName()) : null);
  const ACTIONS = {
    question: { label: "Answer this week's question →", show: () => qotdOn && weekKey(today) && !qotdAnswers.some((a) => a.day === weekKey(today) && isMe(a.voter_id)), go: () => openDrawer(true) },
    profile: { label: "See your taste profile →", show: () => !!myProfileKey(), go: () => { const k = myProfileKey(); if (k) openProfile(k, $("wnOpen")); } },
    picture: { label: "Pick your picture →", show: () => picsOn && !!myProfileKey(), go: () => $("picLink").querySelector("button").click() },
  };
  const longDate = (d) => pretty(d, { month: "long", day: "numeric", year: "numeric" });
  function renderWhatsNew(historyOpen) {
    const body = $("wnBody"); body.replaceChildren();
    if (!CHANGELOG.length) return;
    const [latest, ...older] = CHANGELOG;
    $("wnVer").textContent = "Version " + latest.version;
    $("wnDate").textContent = longDate(latest.date);
    const ul = el("ul", "wn-list");
    latest.items.forEach((it) => {
      const li = el("li"), txt = el("div");
      txt.append(el("h3", null, it.title), el("p", null, it.text));
      const act = it.action && ACTIONS[it.action];
      if (act && act.show()) { const b = el("button", "wn-go", act.label); b.type = "button"; b.addEventListener("click", () => closeWhatsNew(act.go)); txt.appendChild(b); }
      const icon = el("span", "wn-icon", it.icon || "•"); icon.setAttribute("aria-hidden", "true");
      li.append(icon, txt); ul.appendChild(li);
    });
    body.appendChild(ul);
    if (older.length) {
      const hist = el("section", "wn-history"); hist.id = "wnHistory";
      hist.appendChild(el("h3", null, "Earlier updates"));
      older.forEach((r) => {
        const det = document.createElement("details"); det.className = "wn-old"; if (historyOpen && r === older[0]) det.open = true;
        const sum = document.createElement("summary");
        sum.append(el("span", "wn-old-ver", "v" + r.version), el("span", "wn-old-title", r.title));
        const when = el("div", "wn-old-when", longDate(r.date));
        const l = document.createElement("ul");
        r.items.forEach((it) => { const li = el("li"); li.append(el("b", null, it.title + (/[.?!]$/.test(it.title) ? " " : ". ")), it.text); l.appendChild(li); });
        det.append(sum, when, l); hist.appendChild(det);
      });
      body.appendChild(hist);
    }
  }
  function openWhatsNew(e) {
    renderWhatsNew(false);
    $("wnBody").scrollTop = 0;
    if (wn.showModal) { if (!wn.open) wn.showModal(); } else wn.setAttribute("open", "");
    $("wnOk").focus();
  }
  function closeWhatsNew(then) {
    store("lunch.seenVersion", APP_VERSION);
    if (wn.close) wn.close(); else wn.removeAttribute("open");
    if (then) setTimeout(then, 60);
  }
  wn.addEventListener("close", () => store("lunch.seenVersion", APP_VERSION)); // Esc counts as seen too
  wn.addEventListener("click", (e) => { if (e.target === wn) closeWhatsNew(); }); // tap outside the card
  $("wnOk").addEventListener("click", () => closeWhatsNew());
  $("wnOpen").addEventListener("click", openWhatsNew);
  function maybeWhatsNew() {
    if (!APP_VERSION || store("lunch.seenVersion") === APP_VERSION || document.body.classList.contains("meal-only")) return;
    // Brand-new people get the welcome card instead; they'll never need "what changed".
    if (!knownName() || !$("welcomeBox").hidden || !$("whoBox").hidden) { store("lunch.seenVersion", APP_VERSION); return; }
    setTimeout(() => { if ($("pDrawer").hidden && $("qDrawer").hidden) openWhatsNew(); }, 700);
  }

  // Their question-of-the-week answers you're allowed to see (this week's only once you've answered it yourself).
  function profileAnswers(P) {
    if (!qotdOn || !state.ins.personKey) return [];
    const KEY = weekKey(today), answeredThisWeek = qotdAnswers.some((a) => a.day === KEY && isMe(a.voter_id));
    return qotdAnswers.filter((a) => state.ins.personKey(a.voter_id, a.voter_name) === P.key && questionFor(a.day) && (a.day !== KEY || answeredThisWeek || P.isMe))
      .sort((x, y) => y.day.localeCompare(x.day)).slice(0, 6);
  }

  function renderShare() {
    const cfg = window.LUNCH_CONFIG || {};
    const lunch = state.days[lunchToday];
    $("shareText").textContent = "🍽️ Lunch poll for " + pretty(lunchToday) + (cfg.teamName ? " (" + cfg.teamName + ")" : "") +
      (lunch ? ": " + lunch : "") + "\nHow was it? Rate it 1–5 biscuits here: " + location.href.split("#")[0].split("?")[0];
  }
  $("copyShare").addEventListener("click", () => {
    const text = $("shareText").textContent, st = $("copyStatus");
    const fallback = () => { const r = document.createRange(); r.selectNodeContents($("shareText")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); st.className = "status"; st.textContent = "Text selected. Press Ctrl+C to copy."; };
    if (!navigator.clipboard) return fallback();
    navigator.clipboard.writeText(text).then(() => { st.className = "status ok"; st.textContent = "Copied"; }, fallback);
  });

  // ---------- the rent joke: the button just asks ----------
  $("rentJoke").addEventListener("click", (e) => {
    e.stopPropagation();
    const b = $("rentBubble"), open = b.hidden;
    b.hidden = !open; $("rentJoke").setAttribute("aria-expanded", String(open));
    if (open) logRentClick();
  });
  // Each click is logged for the owner to see in Supabase (supabase/003_rent_clicks.sql). The page can't read the log.
  function logRentClick() {
    if (!state.sb) return;
    if (store("lunch.rentClickDay") === today) return; // one click per person per day (the database checks too)
    const typed = $("voterName").value.trim();
    const known = state.votes.find((v) => isMe(v.voter_id) && v.voter_name) || state.absences.find((a) => isMe(a.voter_id) && a.voter_name);
    const name = (typed || (known && known.voter_name) || "").slice(0, 40);
    state.sb.from("rent_clicks").insert({ voter_id: voterId, voter_name: name, click_day: today })
      .then(({ error }) => { if (!error || error.code === "23505") store("lunch.rentClickDay", today); }, () => {});
  }
  document.addEventListener("click", (e) => {
    if (!$("rentBubble").hidden && !e.target.closest(".hero-side")) { $("rentBubble").hidden = true; $("rentJoke").setAttribute("aria-expanded", "false"); }
  });

  document.addEventListener("click", (e) => {
    const btn = e.target.closest && e.target.closest(".out-count, .has-tip");
    document.querySelectorAll(".out-count.open, .has-tip.open").forEach((b) => { if (b !== btn) b.classList.remove("open"); });
    if (btn) btn.classList.toggle("open");
  });

  // ---------- "voted before?" sync by name ----------
  const hasHistory = () => state.votes.some((v) => isMe(v.voter_id)) || state.absences.some((a) => isMe(a.voter_id));
  // Every id that has rated or marked itself out under this name, most recently active first.
  function idsForName(name) {
    const n = (name || "").trim().toLowerCase();
    if (!n) return [];
    const last = new Map();
    [...state.votes, ...state.absences].forEach((r) => {
      if ((r.voter_name || "").trim().toLowerCase() !== n) return;
      const prev = last.get(r.voter_id);
      if (!prev || prev < r.day) last.set(r.voter_id, r.day);
    });
    return [...last.entries()].sort((a, b) => b[1].localeCompare(a[1])).map((e) => e[0]);
  }
  function showLinkNote(text) { const el = $("linkNote"); el.textContent = text; el.hidden = !text; }
  function syncTo(name, ids) {
    adoptIds(ids);
    const n = state.votes.filter((v) => isMe(v.voter_id)).length;
    showLinkNote("Synced! This browser now has your " + n + " rating" + (n === 1 ? "" : "s") + " as " + name + ", plus your streak and results.");
  }
  // A new device voting under a name someone already used is that person: sync first, so nobody gets two ratings for a day.
  function autoSyncByName(name) {
    if (hasHistory()) return false;
    const ids = idsForName(name);
    if (!ids.length || ids.some(isMe)) return false;
    const named = [...state.votes, ...state.absences].find((r) => r.voter_id === ids[0] && r.voter_name);
    syncTo(named ? named.voter_name.trim() : name.trim(), ids);
    $("syncBox").hidden = true;
    return true;
  }

  function renderSync() {
    $("syncBox").hidden = true; // replaced by the single "Who's this?" card
    renderWho();
  }

  // ---------- "Who's this?": the one place a new browser gives its name ----------
  const knownName = () => $("voterName").value.trim() || (store("lunch.name") || "").trim();
  function renderWho() {
    $("whoBox").hidden = !(state.loaded && state.sb && !knownName());
  }
  function askWho(msg) {
    renderWho();
    const st = $("whoStatus"); st.className = "status err"; st.textContent = msg || "";
    $("whoBox").scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" });
    $("whoName").focus({ preventScroll: true });
  }
  $("whoForm").addEventListener("submit", (e) => {
    e.preventDefault();
    let name = $("whoName").value.trim().slice(0, 40);
    if (!name) { $("whoStatus").className = "status err"; $("whoStatus").textContent = "Type your name to continue."; return; }
    const ids = hasHistory() ? [] : idsForName(name);
    if (ids.length && !ids.some(isMe)) { // someone already rates with this name: this browser becomes them
      const named = [...state.votes, ...state.absences].find((r) => ids.includes(r.voter_id) && r.voter_name);
      if (named) name = named.voter_name.trim();
      syncTo(name, ids);
    } else {
      showWelcome(true); // a new face: show how it works
    }
    $("voterName").value = name; store("lunch.name", name); store("lunch.syncDone", "1");
    $("whoStatus").textContent = ""; $("whoBox").hidden = true;
    loadMyVoteIntoForm(); render(); renderQotd();
  });
  $("syncForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("syncName").value.trim(), st = $("syncStatus");
    if (!name) { st.className = "status err"; st.textContent = "Type the name you used when you rated before."; return; }
    const ids = idsForName(name);
    if (!ids.length) {
      st.className = "status err";
      st.textContent = "No ratings under \u201C" + name + "\u201D yet. Check the spelling, or tap I'm new here.";
      return;
    }
    st.textContent = "";
    const named = [...state.votes, ...state.absences].find((r) => ids.includes(r.voter_id) && (r.voter_name || "").trim().toLowerCase() === name.toLowerCase());
    const spelled = named ? named.voter_name.trim() : name;
    syncTo(spelled, ids);
    $("voterName").value = spelled; store("lunch.name", spelled);
    $("syncBox").hidden = true;
    loadMyVoteIntoForm(); render();
  });
  // "I'm new here" swaps the sync prompt for a short welcome that explains the app.
  function showWelcome(show) {
    $("welcomeBox").hidden = !show;
    if (show) { $("syncBox").hidden = true; $("welcomeBox").scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" }); $("welcomeOk").focus({ preventScroll: true }); }
  }
  $("syncSkip").addEventListener("click", () => { store("lunch.syncDone", "1"); showWelcome(true); });
  $("welcomeOk").addEventListener("click", () => { showWelcome(false); $("voterName").focus(); });
  $("howBtn").addEventListener("click", () => showWelcome($("welcomeBox").hidden));
  // Name the actual lunch days, e.g. "Monday to Thursday".
  (function () {
    const order = LUNCH_WEEKDAYS.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    const name = (w) => new Date(2024, 0, 1 + ((w + 6) % 7)).toLocaleDateString(undefined, { weekday: "long" }); // Jan 1 2024 was a Monday
    const run = order.every((w, i) => i === 0 || ((w + 6) % 7) === ((order[i - 1] + 6) % 7) + 1);
    $("howDays").textContent = order.length > 2 && run ? name(order[0]) + " to " + name(order[order.length - 1]) : order.map(name).join(", ");
  })();

  // ---------- personal link for other devices ----------
  function deviceLink() {
    return location.href.split("#")[0].split("?")[0] + "#device=" + [voterId, ...aliasIds].slice(0, 21).join(".");
  }
  $("deviceBtn").addEventListener("click", () => {
    const panel = $("devicePanel"), open = panel.hidden;
    panel.hidden = !open; $("deviceBtn").setAttribute("aria-expanded", String(open));
    if (open) { $("deviceLink").textContent = deviceLink(); $("deviceStatus").textContent = ""; }
  });
  $("copyDevice").addEventListener("click", () => {
    const text = deviceLink(), st = $("deviceStatus");
    const fallback = () => { const r = document.createRange(); r.selectNodeContents($("deviceLink")); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); st.className = "status"; st.textContent = "Link selected. Press Ctrl+C to copy."; };
    if (!navigator.clipboard) return fallback();
    navigator.clipboard.writeText(text).then(() => { st.className = "status ok"; st.textContent = "Copied. Open it on your other device."; }, fallback);
  });
  if (state0.linkNote) { $("linkNote").textContent = state0.linkNote; $("linkNote").hidden = false; }

  // ---------- question of the week (config.js → questions, or the owner panel) ----------
  // A question is stored under a date and runs for that whole Monday–Sunday week.
  // New ones are saved under the week's Monday; answers are stored under the question's own date.
  const CONFIG_QUESTIONS = ((window.LUNCH_CONFIG || {}).questions) || {};
  let dbQuestions = {}; // date -> question, from the questions table (009_question_admin.sql)
  const questionFor = (d) => dbQuestions[d] || CONFIG_QUESTIONS[d] || "";
  const allQuestionDays = () => [...new Set([...Object.keys(dbQuestions), ...Object.keys(CONFIG_QUESTIONS)])].filter((d) => questionFor(d)).sort();
  function weekKey(d) { // the stored date of the question running in d's week ("" if none)
    const mon = mondayOf(d), inWeek = allQuestionDays().filter((k) => mondayOf(k) === mon);
    if (!inWeek.length) return "";
    if (inWeek.includes(mon)) return mon;
    return inWeek.filter((k) => k <= d).pop() || inWeek[0];
  }
  const weekLabel = (d) => "Week of " + pretty(mondayOf(d), { month: "short", day: "numeric" });
  let qotdAnswers = [], qotdOn = false;
  // What this browser has already seen of the current question, so the tab can say what's new.
  // lunch.qSeen = { key: question date, at: newest answer time seen } (set when the drawer opens)
  const readSeen = () => { try { return JSON.parse(store("lunch.qSeen") || "{}") || {}; } catch (e) { return {}; } };
  let newIds = new Set(); // answers ("day|voter") and replies ("r<id>") to highlight while the drawer is open
  const repliesFor = (day) => qReplies.filter((r) => r.day === day);
  function unseen(KEY, rows) {
    const seen = readSeen(), others = (x) => !isMe(x.voter_id);
    if (seen.key !== KEY) return { question: true, answers: rows.filter(others), replies: [] };
    const after = (t) => String(t) > String(seen.at || "");
    return { question: false, answers: rows.filter((a) => others(a) && after(a.updated_at)), replies: repliesFor(KEY).filter((r) => others(r) && after(r.created_at)) };
  }
  function markSeen(KEY, rows) {
    const times = [...rows.map((a) => String(a.updated_at)), ...repliesFor(KEY).map((r) => String(r.created_at))];
    store("lunch.qSeen", JSON.stringify({ key: KEY, at: times.reduce((m, t) => (t > m ? t : m), "") }));
  }
  // Replies: which answer's reply box is open, and what's typed in each (kept across live re-renders).
  let qReplies = [], repliesOn = false, replyOpen = null;
  const replyDrafts = {};
  function answerList(list, rows, emptyText, locked) {
    list.replaceChildren();
    const sorted = rows.slice().sort((a, b) => (isMe(b.voter_id) - isMe(a.voter_id)) || String(a.updated_at).localeCompare(String(b.updated_at)));
    if (!sorted.length) { list.appendChild(el("p", "qotd-empty", emptyText || "No answers yet. Be the first!")); return; }
    if (locked) { // like lunch results: answer first, then see everyone else's (placeholders only, no real text on the page)
      const n = sorted.length, box = el("li", "qlocked");
      const fakes = el("div", "qlocked-rows");
      for (let i = 0; i < Math.min(n, 3); i++) { const f = el("div", "qfake"); f.append(el("i", "qfake-av"), el("i", "qfake-l1"), el("i", "qfake-l2")); f.style.setProperty("--w", (55 + ((i * 23) % 35)) + "%"); fakes.appendChild(f); }
      box.append(fakes, el("p", "qlocked-msg", "Share your answer to see what " + (n === 1 ? "1 coworker" : n + " coworkers") + " said"));
      list.appendChild(box); return;
    }
    sorted.forEach((a) => {
      const li = el("li"); const mid = el("div");
      const who = el("div", "who"); who.appendChild(nameEl(isMe(a.voter_id) ? "You" : (a.voter_name || "A coworker"), a.voter_id, a.voter_name));
      if (newIds.has(a.day + "|" + a.voter_id)) { li.classList.add("is-new"); who.appendChild(el("span", "new-tag", "New")); }
      mid.append(who, el("div", "ans", a.answer));
      if (repliesOn) {
        const key = a.day + "|" + a.voter_id;
        const reps = qReplies.filter((r) => r.day === a.day && r.answer_voter_id === a.voter_id).sort((x, y) => String(x.created_at).localeCompare(String(y.created_at)));
        if (reps.length) {
          const ul = el("ul", "replies");
          reps.forEach((r) => {
            const rl = el("li"); if (newIds.has("r" + r.id)) rl.classList.add("is-new");
            const rw = el("span", "reply-who"); rw.appendChild(nameEl(isMe(r.voter_id) ? "You" : (r.voter_name || "A coworker"), r.voter_id, r.voter_name));
            if (newIds.has("r" + r.id)) rw.appendChild(el("span", "new-tag", "New"));
            rl.append(rw, el("span", "reply-text", r.reply)); ul.appendChild(rl);
          });
          mid.appendChild(ul);
        }
        if (replyOpen === key) {
          const f = el("form", "reply-form"); f.dataset.key = key;
          const inp = el("input"); inp.type = "text"; inp.maxLength = 200; inp.placeholder = "Reply to " + (isMe(a.voter_id) ? "yourself" : (a.voter_name || "them")) + "…";
          inp.setAttribute("aria-label", "Your reply"); inp.autocomplete = "off"; inp.value = replyDrafts[key] || "";
          inp.addEventListener("input", () => { replyDrafts[key] = inp.value; });
          inp.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); replyOpen = null; renderQotd(); } });
          const send = el("button", "btn primary small", "Reply"); send.type = "submit";
          const st = el("span", "status"); st.setAttribute("role", "status");
          f.append(inp, send, st);
          f.addEventListener("submit", (e) => { e.preventDefault(); sendReply(a, inp, send, st); });
          mid.appendChild(f);
        } else {
          const rb = el("button", "linkbtn subtle reply-btn", "Reply"); rb.type = "button";
          rb.addEventListener("click", () => { replyOpen = key; renderQotd(); const i = document.querySelector('.reply-form[data-key="' + key + '"] input'); if (i) i.focus(); });
          mid.appendChild(rb);
        }
      }
      li.append(personAvatar(a.voter_name, a.voter_id), mid); list.appendChild(li);
    });
  }
  async function sendReply(a, inp, btn, st) {
    const text = inp.value.trim().slice(0, 200), name = knownName().slice(0, 40);
    if (!text) { st.className = "status err"; st.textContent = "Type a reply first."; return; }
    if (!name) { openDrawer(false); askWho("Tell us your name first, then come back to reply."); return; }
    btn.disabled = true; st.className = "status"; st.textContent = "Sending…";
    const row = { day: a.day, answer_voter_id: a.voter_id, voter_id: voterId, voter_name: name, reply: text };
    const { data, error } = await state.sb.from("answer_replies").insert(row).select();
    btn.disabled = false;
    if (error) { st.className = "status err"; st.textContent = "Didn't send. Try again."; return; }
    const saved = (data && data[0]) || Object.assign({ id: "local-" + Date.now(), created_at: new Date().toISOString() }, row);
    mergeRow(qReplies, saved, ["id"]);
    const key = a.day + "|" + a.voter_id; delete replyDrafts[key]; replyOpen = null;
    renderQotd();
  }
  function renderQotd() {
    const typing = document.activeElement && document.activeElement.closest && document.activeElement.closest(".reply-form");
    const typingKey = typing ? typing.dataset.key : null, caret = typing ? document.activeElement.selectionStart : 0;
    renderQotdInner();
    if (typingKey) { const i = document.querySelector('.reply-form[data-key="' + typingKey + '"] input'); if (i) { i.focus({ preventScroll: true }); i.setSelectionRange(caret, caret); } }
  }
  function renderQotdInner() {
    const KEY = weekKey(today), QUESTION = KEY ? questionFor(KEY) : "";
    const pastDays = allQuestionDays().filter((d) => d !== KEY && d <= today).reverse();
    // The tab only shows when there's something to see (and answers are set up).
    $("qTab").hidden = !(qotdOn && (QUESTION || pastDays.length));
    const todays = KEY ? qotdAnswers.filter((a) => a.day === KEY) : [];
    const mine = todays.find((a) => isMe(a.voter_id));
    // "New" for a question you haven't opened yet, "N new" for coworkers' answers since you last looked.
    const drawerOpen = !$("qDrawer").hidden;
    if (drawerOpen && KEY) {
      if (readSeen().key === KEY) { const u = unseen(KEY, todays); u.answers.forEach((a) => newIds.add(a.day + "|" + a.voter_id)); u.replies.forEach((r) => newIds.add("r" + r.id)); }
      markSeen(KEY, todays);
    }
    const fresh = KEY && !drawerOpen ? unseen(KEY, todays) : { question: false, answers: [], replies: [] };
    const freshN = fresh.answers.length + fresh.replies.length;
    const badge = fresh.question ? "New" : freshN ? freshN + " new" : "";
    if ($("qTabNew").textContent !== badge) $("qTabNew").textContent = badge;
    $("qTabNew").hidden = !badge;
    renderQCard(QUESTION, mine, todays, badge);
    $("qTabDot").hidden = !(QUESTION && !mine) || !!badge;
    if (!$("qMore").hidden && (state.day !== qMoreDay || (mine && !qMoreSharing && !$("qMoreAsk").hidden))) $("qMore").hidden = true;
    $("qTab").setAttribute("aria-label", "Question of the week" + (fresh.question ? " (new question)" : freshN ? " (" + badge + ")" : QUESTION && !mine ? " (not answered yet)" : ""));
    $("qotdCard").hidden = !QUESTION; $("qotdNone").hidden = !!QUESTION;
    if (QUESTION) {
      $("qotdQuestion").textContent = QUESTION;
      if (document.activeElement !== $("qotdInput") && !$("qotdInput").dataset.dirty) $("qotdInput").value = mine ? mine.answer : "";
      $("qotdSave").textContent = mine ? "Update" : "Share";
      answerList($("qotdList"), todays, null, !mine); // hidden until you answer
    }
    $("qPast").hidden = !pastDays.length;
    const past = $("qPastList"), open = new Set([...past.querySelectorAll("details[open]")].map((d) => d.dataset.day));
    past.replaceChildren();
    pastDays.slice(0, 20).forEach((d) => {
      const rows = qotdAnswers.filter((a) => a.day === d);
      const det = document.createElement("details"); det.dataset.day = d; if (open.has(d)) det.open = true;
      const sum = document.createElement("summary");
      sum.append(el("span", "qd", weekLabel(d)), el("span", "qq", questionFor(d)),
        el("span", "qn", rows.length + " answer" + (rows.length === 1 ? "" : "s")));
      const ul = el("ul", "qotd-list"); answerList(ul, rows, "Nobody answered this one.");
      det.append(sum, ul); past.appendChild(det);
    });
  }
  // The big card at the top: this week's question with an answer box, until you've answered.
  let qCardJustAnswered = false;
  function renderQCard(QUESTION, mine, todays, badge) {
    const card = $("qCard");
    card.hidden = !(qotdOn && QUESTION);
    document.body.classList.toggle("has-qcard", !card.hidden);
    if (card.hidden) return;
    const others = todays.filter((a) => !isMe(a.voter_id));
    $("qCardAsk").hidden = !!mine; $("qCardDone").hidden = !mine;
    if (mine) {
      $("qCardMine").textContent = "\u201C" + mine.answer + "\u201D";
      $("qCardSee").textContent = others.length ? "See " + (others.length === 1 ? "1 answer" : "all " + others.length + " answers") + (badge && badge !== "New" ? " (" + badge + ")" : "") + " →" : "See answers →";
      $("qCardDone").setAttribute("aria-label", "You answered this week's question. See everyone's answers.");
      if (qCardJustAnswered && !calm()) { qCardJustAnswered = false; $("qCardDone").animate([{ transform: "scale(.97)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 350, easing: "ease-out" }); }
      return;
    }
    const sunday = shift(mondayOf(today), 6), left = Math.round((parseYmd(sunday) - parseYmd(today)) / 864e5);
    $("qCardWhen").textContent = " · " + (left <= 0 ? "last day to answer" : left === 1 ? "1 day left" : "open through Sunday");
    $("qCardQ").textContent = QUESTION;
    $("qCardNew").textContent = badge === "New" ? "New" : ""; $("qCardNew").hidden = badge !== "New";
    const faces = $("qCardFaces"); faces.replaceChildren(); others.slice(-5).forEach((a) => faces.appendChild(avatar(a.voter_name, a.voter_id)));
    $("qCardCount").textContent = others.length
      ? (others.length === 1 ? "1 coworker has" : others.length + " coworkers have") + " answered. Share yours to see what they said."
      : "Nobody has answered yet. Be the first!";
    if (others.length && matchMedia("(max-width: 600px)").matches) $("qCardCount").textContent = others.length + " answered · share yours to see theirs";
  }

  // Right after you rate: ask this week's question in place, unless you've answered or said "Maybe later" today.
  let qMoreDay = null, qMoreSharing = false;
  function offerQuestion(day) {
    const KEY = weekKey(today);
    if (!KEY || !qotdOn || store("lunch.qLater") === today || qotdAnswers.some((a) => a.day === KEY && isMe(a.voter_id))) return;
    const others = qotdAnswers.filter((a) => a.day === KEY && !isMe(a.voter_id)).length;
    $("qMoreQ").textContent = questionFor(KEY);
    $("qMoreCount").textContent = others ? others + (others === 1 ? " coworker" : " coworkers") + " answered" : "Be the first to answer";
    $("qMoreAsk").hidden = false; $("qMoreDone").hidden = true; $("qMoreStatus").textContent = "";
    qMoreDay = day; $("qMore").hidden = false;
  }
  $("qMoreLater").addEventListener("click", () => { store("lunch.qLater", today); $("qMore").hidden = true; });
  $("qMoreSee").addEventListener("click", () => { $("qMore").hidden = true; openDrawer(true); });
  $("qMoreForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const st = $("qMoreStatus"), answer = $("qMoreInput").value.trim().slice(0, 200);
    if (!answer) { st.className = "status err"; st.textContent = "Type an answer first."; return; }
    $("qMoreSave").disabled = true; st.className = "status"; st.textContent = "Sharing…";
    qMoreSharing = true;
    const res = await shareAnswer(answer);
    qMoreSharing = false; $("qMoreSave").disabled = false;
    if (res.err) { st.className = "status err"; st.textContent = res.err; return; }
    $("qMoreInput").value = ""; st.textContent = "";
    $("qMoreAsk").hidden = true; $("qMoreDone").hidden = false;
  });

  // Save (or update) your answer to this week's question. Used by the drawer and the box under the rating.
  async function shareAnswer(answer) {
    const KEY = weekKey(today);
    if (!KEY) return { err: "There's no question this week." };
    const name = knownName().slice(0, 40);
    if (!name) return { needName: true, err: "Tell us your name first." };
    const mine = qotdAnswers.find((a) => a.day === KEY && isMe(a.voter_id));
    const row = { day: KEY, voter_id: mine ? mine.voter_id : voterId, voter_name: name, answer, updated_at: new Date().toISOString() };
    const { error } = await state.sb.from("answers").upsert(row);
    if (error) return { err: "Didn't save. Check your connection and try again." };
    mergeRow(qotdAnswers, row, ["day", "voter_id"]);
    renderQotd();
    return { ok: true, updated: !!mine };
  }

  function openDrawer(open) {
    $("qDrawer").hidden = !open; $("qBackdrop").hidden = !open;
    if (open) newIds = new Set();
    $("qTab").setAttribute("aria-expanded", String(open));
    if (open) { renderQotd(); setTimeout(() => ($("qotdCard").hidden ? $("qClose") : $("qotdInput")).focus({ preventScroll: true }), 50); }
    else { renderQotd(); $("qTab").focus({ preventScroll: true }); }
  }
  $("qTab").addEventListener("click", () => openDrawer(true));
  $("qCardDone").addEventListener("click", () => openDrawer(true));
  $("qCardInput").addEventListener("input", () => { $("qCardInput").dataset.dirty = "1"; });
  $("qCardForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const st = $("qCardStatus"), answer = $("qCardInput").value.trim().slice(0, 200);
    if (!answer) { st.className = "status err"; st.textContent = "Type an answer first."; $("qCardInput").focus(); return; }
    if (!knownName()) { askWho("Tell us your name first, then come back to share your answer."); return; }
    $("qCardSave").disabled = true; st.className = "status"; st.textContent = "Sharing…";
    qCardJustAnswered = true;
    const res = await shareAnswer(answer);
    $("qCardSave").disabled = false;
    if (res.err) { qCardJustAnswered = false; st.className = "status err"; st.textContent = res.err; return; }
    $("qCardInput").value = ""; delete $("qCardInput").dataset.dirty; st.textContent = "";
    renderQotd();
  });
  $("qClose").addEventListener("click", () => openDrawer(false));
  $("qBackdrop").addEventListener("click", () => openDrawer(false));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.target.closest(".reply-form")) return;
    if (!$("pDrawer").hidden) closeProfile();
    else if (!$("qDrawer").hidden) openDrawer(false);
  });
  $("qotdInput").addEventListener("input", () => { $("qotdInput").dataset.dirty = "1"; });
  $("qotdForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const answer = $("qotdInput").value.trim().slice(0, 200), st = $("qotdStatus");
    const name = knownName().slice(0, 40);
    if (!answer) { st.className = "status err"; st.textContent = "Type an answer first."; return; }
    if (!name) { st.className = "status"; st.textContent = ""; openDrawer(false); askWho("Tell us your name first, then come back to share your answer."); return; }
    $("qotdSave").disabled = true; st.className = "status"; st.textContent = "Sharing…";
    const res = await shareAnswer(answer);
    $("qotdSave").disabled = false;
    if (res.err) { st.className = "status err"; st.textContent = res.err; return; }
    delete $("qotdInput").dataset.dirty;
    st.className = "status ok"; st.textContent = res.updated ? "Updated ✓" : "Shared ✓";
  });
  async function loadQotd() {
    if (!state.sb) return;
    const q = await state.sb.from("questions").select("day, question");
    if (!q.error) { dbQuestions = {}; q.data.forEach((r) => { dbQuestions[r.day] = r.question; }); }
    renderAdmin();
    const rr = await state.sb.from("answer_replies").select("id, day, answer_voter_id, voter_id, voter_name, reply, created_at").limit(5000);
    repliesOn = !rr.error; qReplies = rr.error ? [] : rr.data; // from 010_answer_replies.sql
    const { data, error } = await state.sb.from("answers").select("day, voter_id, voter_name, answer, updated_at").limit(5000);
    qotdOn = !error; // from 008_question_of_the_day.sql
    qotdAnswers = error ? [] : data;
    renderQotd();
  }

  // ---------- owner tools: add questions of the week (private link: #admin=<key>) ----------
  let adminToken = store("lunch.adminToken") || "", isAdmin = false, confirmDel = null;
  (function readAdminLink() {
    const m = /^#admin=([a-f0-9]{16,128})$/.exec(location.hash);
    if (!m) return;
    adminToken = m[1]; store("lunch.adminToken", adminToken);
    history.replaceState(null, "", location.pathname + location.search); // keep the key out of the address bar
  })();
  async function checkAdmin() {
    if (!adminToken || !state.sb) return;
    const { data, error } = await state.sb.rpc("is_admin", { token: adminToken });
    isAdmin = !error && data === true;
    if (!error && data === false) { store("lunch.adminToken", ""); adminToken = ""; banner("That owner link didn't work. Run supabase/009_question_admin.sql again to see the right one."); }
    renderAdmin();
  }
  function renderAdmin() {
    const card = $("adminCard");
    card.hidden = !isAdmin;
    if (!isAdmin) return;
    renderMealAdmin();
    const thisMon = mondayOf(today);
    if (!$("qDate").value) $("qDate").value = weekKey(today) ? shift(thisMon, 7) : thisMon; // next free week
    const list = $("qList"); list.replaceChildren();
    const days = Object.keys(dbQuestions).sort();
    const upcoming = days.filter((d) => mondayOf(d) >= thisMon), past = days.filter((d) => mondayOf(d) < thisMon).slice(-5).reverse();
    if (!days.length) { list.appendChild(el("li", "admin-empty", "No questions yet. Add one above.")); return; }
    const row = (d, isPast) => {
      const now = mondayOf(d) === thisMon;
      const li = el("li", isPast ? "past" : (now ? "today" : ""));
      li.append(el("span", "qd", now ? "This week" : weekLabel(d)), el("span", "qq", dbQuestions[d]));
      const edit = el("button", "linkbtn subtle", "Edit"); edit.type = "button";
      edit.addEventListener("click", () => { $("qDate").value = d; $("qText").value = dbQuestions[d]; $("qText").focus(); });
      const del = el("button", "linkbtn subtle del", confirmDel === d ? "Confirm delete" : "Delete"); del.type = "button";
      del.addEventListener("click", async () => {
        if (confirmDel !== d) { confirmDel = d; renderAdmin(); return; }
        confirmDel = null;
        const { error } = await state.sb.rpc("delete_question", { token: adminToken, d });
        if (error) { $("qStatus").className = "status err"; $("qStatus").textContent = "Couldn't delete it. Try again."; return; }
        delete dbQuestions[d]; renderAdmin(); renderQotd();
        $("qStatus").className = "status ok"; $("qStatus").textContent = "Deleted";
      });
      const acts = el("span", "qa"); acts.append(edit, del); li.appendChild(acts);
      return li;
    };
    if (upcoming.length) { list.appendChild(el("li", "admin-head", "Upcoming")); upcoming.forEach((d) => list.appendChild(row(d, false))); }
    if (past.length) { list.appendChild(el("li", "admin-head", "Recent")); past.forEach((d) => list.appendChild(row(d, true))); }
  }
  $("qForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const picked = $("qDate").value, q = $("qText").value.trim(), st = $("qStatus");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(picked)) { st.className = "status err"; st.textContent = "Pick a week."; return; }
    // Any day picked means its whole week; reuse that week's existing entry so editing replaces it.
    const existing = Object.keys(dbQuestions).filter((k) => mondayOf(k) === mondayOf(picked));
    const d = existing.includes(mondayOf(picked)) ? mondayOf(picked) : (existing[0] || mondayOf(picked));
    if (q.length < 3) { st.className = "status err"; st.textContent = "Type a question (at least 3 characters)."; return; }
    $("qSave").disabled = true; st.className = "status"; st.textContent = "Saving…";
    const { error } = await state.sb.rpc("set_question", { token: adminToken, d, q });
    $("qSave").disabled = false;
    if (error) { st.className = "status err"; st.textContent = "Couldn't save it. Try again."; return; }
    dbQuestions[d] = q; $("qText").value = ""; $("qDate").value = d;
    st.className = "status ok"; st.textContent = "Saved for " + (mondayOf(d) === mondayOf(today) ? "this week" : "the week of " + pretty(mondayOf(d), { month: "short", day: "numeric" })) + " ✓";
    renderAdmin(); renderQotd();
  });
  // ---------- special meals (013_special_meals.sql): company dinners and the like, rated on their own ----------
  let meals = [], mealVotes = [], mealsOn = false, mealsLoaded = false, confirmMealDel = null;
  // A shareable link to one meal: https://…/lunch-scorecard/#meal=12 shows just that meal's card.
  const mealOnly = (() => { const m = /^#meal=(\d{1,12})$/.exec(location.hash); return m ? Number(m[1]) : null; })();
  if (mealOnly) { document.body.classList.add("meal-only"); $("mealOnlyBack").hidden = false; }
  const mealLink = (id) => location.href.split("#")[0].split("?")[0] + "#meal=" + id;
  const mealDrafts = {}; // meal id -> { stars, comment } while someone is rating
  async function loadMeals() {
    if (!state.sb) return;
    const [m, v] = await Promise.all([
      state.sb.from("meals").select("id, day, name").limit(500),
      state.sb.from("meal_votes").select("meal_id, voter_id, voter_name, stars, comment, updated_at").limit(10000),
    ]);
    mealsOn = !m.error && !v.error; mealsLoaded = true;
    meals = mealsOn ? m.data : []; mealVotes = mealsOn ? v.data : [];
    renderMeals(); renderMealAdmin();
  }
  const mealVotesFor = (id) => mealVotes.filter((v) => v.meal_id === id).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
  const myMealVote = (id) => mealVotes.find((v) => v.meal_id === id && isMe(v.voter_id));
  // Shown from the day before (as "coming up") until a week after, like the lunch rating window.
  const shownMeals = () => meals.filter((m) => m.day >= today && m.day <= shift(today, 1)) // past meals move to their own card
    .sort((a, b) => mealRank(a) - mealRank(b) || (a.day < today ? b.day.localeCompare(a.day) : a.day.localeCompare(b.day)) || a.id - b.id);
  const mealRank = (m) => (m.day === today ? 0 : m.day > today ? 1 : 2); // today's first, then coming up, then recent
  const mealOpen = (m) => m.day <= today && m.day >= shift(today, -MAX_BACK_DAYS); // rating: from the day of the meal for a week
  function mealWhen(d) { return d === today ? "Today" : d === shift(today, 1) ? "Tomorrow" : d === shift(today, -1) ? "Yesterday" : pretty(d, { weekday: "short", month: "short", day: "numeric" }); }
  function renderMeals() {
    const box = $("mealsBox");
    let list = mealsOn ? shownMeals() : [];
    if (mealOnly) {
      const m = meals.find((x) => x.id === mealOnly);
      list = m ? [m] : [];
      if (!m && mealsLoaded) { box.hidden = false; box.replaceChildren(el("p", "meal-only-gone", "That meal isn't here anymore.")); return; }
    }
    // Keep typing in a review box when a coworker's rating arrives live.
    const act = document.activeElement, keepId = act && act.dataset && act.dataset.meal, caret = keepId ? act.selectionStart : 0;
    box.hidden = !list.length; box.replaceChildren();
    list.forEach((m) => box.appendChild(mealCard(m)));
    renderPastMeals();
    if (keepId) { const t = document.querySelector('textarea[data-meal="' + keepId + '"]'); if (t) { t.focus({ preventScroll: true }); t.setSelectionRange(caret, caret); } }
  }
  function mealCard(m) {
    const card = el("article", "meal"), rs = mealVotesFor(m.id), mine = myMealVote(m.id);
    const upcoming = m.day > today, alum = meAlumOn(m.day);
    const top = el("div", "meal-top"); top.appendChild(el("span", "meal-eyebrow", "🍽️ Special meal · " + mealWhen(m.day)));
    const h = el("h2", "meal-name", m.name); h.id = "meal-" + m.id; card.setAttribute("aria-labelledby", h.id);
    card.append(top, h);
    if (upcoming) { card.appendChild(el("p", "meal-note", "Rating opens " + (m.day === shift(today, 1) ? "tomorrow" : mealWhen(m.day)) + ". Enjoy!")); return card; }
    const open = mealOpen(m);
    if (!open) card.appendChild(el("p", "meal-note", "Rating closed " + pretty(shift(m.day, MAX_BACK_DAYS), { month: "short", day: "numeric" }) + "."));
    if (!alum && open) {
      const d = mealDrafts[m.id] || (mealDrafts[m.id] = { stars: mine ? mine.stars : 0, comment: mine ? mine.comment || "" : "" });
      const form = el("form", "meal-form");
      form.appendChild(el("span", "meal-eyebrow", mine ? "Your rating" : "How was it?"));
      const stars = el("div", "meal-stars"); stars.setAttribute("role", "radiogroup"); stars.setAttribute("aria-label", "Your rating for " + m.name);
      for (let i = 1; i <= 5; i++) {
        const b = el("button", "meal-star"); b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(d.stars === i)); b.setAttribute("aria-label", i + " biscuit" + (i > 1 ? "s" : ""));
        b.appendChild(cookieEl(i <= d.stars, { face: i }));
        b.addEventListener("click", () => { d.stars = i; renderMeals(); const t = $("mealsBox").querySelector('textarea[data-meal="' + m.id + '"]'); if (t && t.value.trim().length < MIN_REVIEW) t.focus(); });
        stars.appendChild(b);
      }
      const ta = el("textarea"); ta.rows = 2; ta.maxLength = 200; ta.placeholder = "What made it good or bad? (required)"; ta.value = d.comment; ta.dataset.meal = m.id;
      ta.setAttribute("aria-label", "Your review of " + m.name);
      const row = el("div", "meal-row"), save = el("button", "meal-save", mine ? "Update rating" : "Save rating"), st = el("span", "status"); st.setAttribute("role", "status");
      save.type = "submit";
      const changed = !mine || mine.stars !== d.stars || (mine.comment || "") !== d.comment.trim();
      const hint = !d.stars ? "Tap a biscuit to pick your score." : d.comment.trim().length < MIN_REVIEW ? "Write a short review to save your rating." : "";
      save.disabled = !d.stars || d.comment.trim().length < MIN_REVIEW || !changed;
      ta.addEventListener("input", () => { d.comment = ta.value; const ok = d.stars && d.comment.trim().length >= MIN_REVIEW; save.disabled = !ok; hintEl.textContent = !d.stars ? "Tap a biscuit to pick your score." : ok ? "" : "Write a short review to save your rating."; });
      const hintEl = el("span", "meal-hint", mine && !changed ? "" : hint);
      row.append(save, hintEl, st);
      form.append(stars, ta, row);
      form.addEventListener("submit", (e) => { e.preventDefault(); saveMealVote(m, d, st, save); });
      card.appendChild(form);
    }
    // Results: like lunch, they show once you've rated (alumni can always look).
    const res = el("div", "meal-results");
    if (!rs.length) res.appendChild(el("p", "meal-locked", "No ratings yet. Be the first!"));
    else if (!mine && !alum && open) res.appendChild(el("p", "meal-locked", "Rate it to see what " + (rs.length === 1 ? "1 coworker" : rs.length + " coworkers") + " thought."));
    else {
      const avgV = rs.reduce((t, r) => t + r.stars, 0) / rs.length, a = el("div", "meal-avg");
      a.append(el("b", null, avgV.toFixed(1)), el("span", null, "out of 5 · " + rs.length + (rs.length === 1 ? " rating" : " ratings")));
      const ul = el("ul", "meal-list");
      rs.forEach((r) => {
        const li = el("li"), mid = el("div"), who = el("div", "who");
        who.appendChild(nameEl(isMe(r.voter_id) ? "You" : (r.voter_name || "A coworker"), r.voter_id, r.voter_name));
        mid.appendChild(who); if (r.comment) mid.appendChild(el("div", "note", r.comment));
        li.append(personAvatar(r.voter_name, r.voter_id), mid, ghostMini(r.stars)); ul.appendChild(li);
      });
      res.append(a, ul);
    }
    card.appendChild(res);
    return card;
  }
  // Past special meals: a list that opens into each meal's card (rate it there while its week is open).
  function renderPastMeals() {
    const card = $("pastMealsCard"), wrap = $("pastMealsList");
    const past = mealsOn && !mealOnly ? meals.filter((m) => m.day < today).sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id) : [];
    card.hidden = !past.length;
    const openIds = new Set([...wrap.querySelectorAll("details[open]")].map((d) => d.dataset.id));
    wrap.replaceChildren();
    past.forEach((m) => {
      const rs = mealVotesFor(m.id), mine = myMealVote(m.id), open = mealOpen(m);
      const det = document.createElement("details"); det.dataset.id = m.id; if (openIds.has(String(m.id))) det.open = true;
      const sum = document.createElement("summary");
      const score = el("span", "pm-score");
      const canSee = rs.length && (mine || !open || meAlumOn(m.day));
      score.textContent = canSee ? (rs.reduce((t, r) => t + r.stars, 0) / rs.length).toFixed(1) : "–";
      score.appendChild(el("small", null, rs.length + (rs.length === 1 ? " rating" : " ratings")));
      sum.append(el("span", "pm-date", pretty(m.day, { weekday: "short", month: "short", day: "numeric" })), score, el("span", "pm-name", m.name));
      if (open && !mine && !meAlumOn(m.day)) sum.appendChild(el("span", "pm-open", "You can still rate this"));
      det.appendChild(sum);
      det.addEventListener("toggle", () => { if (det.open && !det.querySelector(".meal")) det.appendChild(mealCard(m)); });
      if (det.open) det.appendChild(mealCard(m));
      wrap.appendChild(det);
    });
  }
  async function saveMealVote(m, d, st, btn) {
    const name = knownName().slice(0, 40);
    if (!name) { askWho("Tell us your name first, then save your rating."); return; }
    if (!d.stars || d.comment.trim().length < MIN_REVIEW) return;
    const mine = myMealVote(m.id);
    const row = { meal_id: m.id, voter_id: mine ? mine.voter_id : voterId, voter_name: name, stars: d.stars, comment: d.comment.trim().slice(0, 200), updated_at: new Date().toISOString() };
    btn.disabled = true; st.className = "status"; st.textContent = "Saving…";
    const { error } = await state.sb.from("meal_votes").upsert(row);
    if (error) { btn.disabled = false; st.className = "status err"; st.textContent = /closed/i.test(error.message) ? "Rating is closed for this meal." : "Didn't save. Try again."; return; }
    mergeRow(mealVotes, row, ["meal_id", "voter_id"]); delete mealDrafts[m.id];
    renderMeals(); renderMealAdmin();
    const card = $("meal-" + m.id); if (card) { const s = card.closest(".meal").querySelector(".status"); if (s) { s.className = "status ok"; s.textContent = "Saved ✓"; } }
    crumbBurst(card);
  }
  // Owner panel: add and remove special meals.
  function renderMealAdmin() {
    $("mealAdmin").hidden = !(isAdmin && mealsOn);
    if ($("mealAdmin").hidden) return;
    if (!$("mealDate").value) $("mealDate").value = today;
    const list = $("mealList"); list.replaceChildren();
    const all = meals.slice().sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id).slice(0, 15);
    if (!all.length) { list.appendChild(el("li", "admin-empty", "No special meals yet. Add one above.")); return; }
    all.forEach((m) => {
      const n = mealVotesFor(m.id).length, li = el("li", m.day < shift(today, -MAX_BACK_DAYS) ? "past" : m.day === today ? "today" : "");
      li.append(el("span", "qd", mealWhen(m.day)), el("span", "qq", m.name + " · " + n + (n === 1 ? " rating" : " ratings")));
      const del = el("button", "linkbtn subtle del", confirmMealDel === m.id ? "Confirm delete" : "Delete"); del.type = "button";
      del.addEventListener("click", async () => {
        if (confirmMealDel !== m.id) { confirmMealDel = m.id; renderMealAdmin(); return; }
        confirmMealDel = null;
        const { error } = await state.sb.rpc("delete_meal", { token: adminToken, meal: m.id });
        if (error) { $("mealStatus").className = "status err"; $("mealStatus").textContent = "Couldn't delete it. Try again."; return; }
        meals = meals.filter((x) => x.id !== m.id); mealVotes = mealVotes.filter((v) => v.meal_id !== m.id);
        renderMeals(); renderMealAdmin(); $("mealStatus").className = "status ok"; $("mealStatus").textContent = "Deleted";
      });
      const copy = el("button", "linkbtn subtle", "Copy link"); copy.type = "button"; copy.title = mealLink(m.id);
      copy.addEventListener("click", () => {
        const url = mealLink(m.id), st = $("mealStatus");
        const done = () => { st.className = "status ok"; st.textContent = "Link copied: " + url; };
        if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => { st.className = "status"; st.textContent = url; });
        else { st.className = "status"; st.textContent = url; }
      });
      const acts = el("span", "qa"); acts.append(copy, del); li.appendChild(acts); list.appendChild(li);
    });
  }
  $("mealForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = $("mealDate").value, n = $("mealName").value.trim(), st = $("mealStatus");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { st.className = "status err"; st.textContent = "Pick a date."; return; }
    if (n.length < 2) { st.className = "status err"; st.textContent = "Name the meal."; return; }
    $("mealSave").disabled = true; st.className = "status"; st.textContent = "Adding…";
    const { data, error } = await state.sb.rpc("add_meal", { token: adminToken, d, n });
    $("mealSave").disabled = false;
    if (error) { st.className = "status err"; st.textContent = "Couldn't add it. Try again."; return; }
    if (typeof data === "number" && !meals.some((x) => x.id === data)) meals.push({ id: data, day: d, name: n });
    $("mealName").value = ""; st.className = "status ok"; st.textContent = "Added for " + mealWhen(d).toLowerCase() + " ✓";
    renderMeals(); renderMealAdmin();
  });

  $("adminOff").addEventListener("click", () => { store("lunch.adminToken", ""); adminToken = ""; isAdmin = false; renderAdmin(); });

  // ---------- boot ----------
  paintStars(); render();

  const cfg = window.LUNCH_CONFIG || {};
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase) {
    const b = $("banner");
    b.className = "setup"; b.hidden = false;
    b.innerHTML = "<p><strong>This poll isn't connected to a database yet.</strong></p><p>Add your Supabase URL and anon key to <code>config.js</code>, then run <code>supabase/schema.sql</code> in the Supabase SQL Editor. The README has the steps.</p>";
    state.loaded = true; render(); return;
  }

  state.sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);

  async function loadAll() {
    const [d, v] = await Promise.all([
      state.sb.from("days").select("day, lunch"),
      state.sb.from("votes").select("day, voter_id, voter_name, stars, comment, updated_at").limit(10000),
    ]);
    if (d.error || v.error) {
      banner("Couldn't load the results: " + (d.error || v.error).message + ". Reload the page to try again.");
      return;
    }
    banner("");
    state.days = {}; d.data.forEach((r) => { state.days[r.day] = r.lunch; });
    state.votes = v.data;
    // These tables come from supabase/002_out_of_office_and_rating_votes.sql; the page still works without them.
    let [a, x] = await Promise.all([
      state.sb.from("absences").select("day, voter_id, voter_name, ate, ghost, ate_stars").limit(10000),
      state.sb.from("rating_votes").select("day, rated_voter_id, voter_id, value").limit(50000),
    ]);
    state.canRateOwn = !a.error; // 012_alumni_lunch_rating.sql
    if (a.error) a = await state.sb.from("absences").select("day, voter_id, voter_name, ate, ghost").limit(10000); // before 012 is run
    state.canGhost = !a.error;
    if (a.error) a = await state.sb.from("absences").select("day, voter_id, voter_name, ate").limit(10000); // before 007 is run
    state.canShareAte = !a.error;
    if (a.error) a = await state.sb.from("absences").select("day, voter_id, voter_name").limit(10000); // before 005 is run
    state.extras = !a.error && !x.error;
    state.absences = a.error ? [] : a.data;
    state.reactions = x.error ? [] : x.data;
    const o = await state.sb.from("ooo_votes").select("day, ooo_voter_id, voter_id, voter_name, value").limit(20000);
    state.oooOn = !o.error; // from 006_out_of_office_votes.sql; the page works without it
    state.oooVotes = o.error ? [] : o.data;
    const first = !state.loaded;
    state.loaded = true;
    if (first || !state.dirty) loadMyVoteIntoForm();
    if (!$("voterName").value.trim()) { // e.g. a newly linked device: use the name on your latest rating
      const mine = state.votes.filter((v) => isMe(v.voter_id) && v.voter_name).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))[0];
      if (mine) { $("voterName").value = mine.voter_name; store("lunch.name", mine.voter_name); updateSubmit(); }
    }
    render();
  }

  const timer = setTimeout(() => { if (!state.loaded) banner("Results are taking a while to load. They'll appear as soon as they arrive."); }, 10000);
  loadAll().finally(() => clearTimeout(timer));
  loadQotd().then(checkAdmin).then(loadPics).then(maybeWhatsNew);
  loadMeals();

  // Live updates while the page is open.
  state.sb.channel("lunch")
    .on("postgres_changes", { event: "*", schema: "public", table: "votes" }, (p) => {
      if (p.new && p.new.day) { mergeVote(p.new); if (!state.dirty) loadMyVoteIntoForm(); render(); }
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "absences" }, (p) => {
      if (p.new && p.new.day) { mergeRow(state.absences, p.new, ["day", "voter_id"]); render(); }
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "ooo_votes" }, (p) => {
      if (p.new && p.new.day) { mergeRow(state.oooVotes, p.new, ["day", "ooo_voter_id", "voter_id"]); renderTally(); }
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "rating_votes" }, (p) => {
      if (p.new && p.new.day) { mergeRow(state.reactions, p.new, ["day", "rated_voter_id", "voter_id"]); renderTally(); }
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "questions" }, () => { loadQotd(); })
    .on("postgres_changes", { event: "*", schema: "public", table: "meals" }, () => { loadMeals(); })
    .on("postgres_changes", { event: "*", schema: "public", table: "meal_votes" }, (p) => {
      if (p.new && p.new.meal_id) { mergeRow(mealVotes, p.new, ["meal_id", "voter_id"]); renderMeals(); renderMealAdmin(); }
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "profile_pictures" }, (p) => {
      if (p.new && p.new.name_key) { pics[p.new.name_key] = { color: p.new.color, emoji: p.new.emoji }; rerenderPeople(); }
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "answers" }, (p) => {
      if (p.new && p.new.day) { mergeRow(qotdAnswers, p.new, ["day", "voter_id"]); renderQotd(); }
    })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "answer_replies" }, (p) => {
      if (p.new && p.new.id) { mergeRow(qReplies, p.new, ["id"]); renderQotd(); }
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "days" }, (p) => {
      if (p.new && p.new.day) { state.days[p.new.day] = p.new.lunch; render(); }
    })
    .subscribe();

  // Refresh when someone comes back to the tab the next day.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && ymd(new Date()) !== today) location.reload();
  });
})();
