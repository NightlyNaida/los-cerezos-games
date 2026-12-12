// «Испорченный телефон» — интерфейс, холст, альбомы.
import { AVATARS, COLORS, MAX_PLAYERS, MIN_PLAYERS, TIME_OPTIONS, randomPrompt } from "./gartic-game.mjs";

const API = "/api/gartic";
const TITLE = "Испорченный телефон";

const $ = (sel, root = document) => root.querySelector(sel);
const app = $("#app");
const dlg = $("#dlg");

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem("gartic:" + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem("gartic:" + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem("gartic:" + k); } catch {} },
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const profileFace = () => { try { return localStorage.getItem("msc:profile-avatar"); } catch { return null; } };

const settings = { sound: true, ...(store.get("settings") || {}) };
let audioCtx = null;
function beep(freqs = [523, 784], dur = 0.14) {
  if (!settings.sound) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audioCtx.currentTime;
    freqs.forEach((f, i) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = "triangle";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.001, t0 + i * dur * 0.75);
      g.gain.exponentialRampToValueAtTime(0.08, t0 + i * dur * 0.75 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + i * dur * 0.75 + dur);
      o.connect(g).connect(audioCtx.destination);
      o.start(t0 + i * dur * 0.75);
      o.stop(t0 + i * dur * 0.75 + dur + 0.02);
    });
  } catch {}
}

const S = {
  screen: "home",
  name: store.get("name") || "",
  avatar: store.get("avatar") || { ch: profileFace() ? AVATARS.length - 1 : 0, color: profileFace() ? COLORS.length - 1 : 0 },
  room: null,
  key: null,
  data: null,
  skew: 0,
  busy: false,
  textDraft: "",
  lastRound: -1,
  lastPhase: null,
  // Холст
  color: "#1e1635",
  size: 7,
  tool: "pen", // pen | eraser | fill
  undo: [],
};

const DRAW_COLORS = [
  "#1e1635", "#ffffff", "#e5483a", "#f07c24", "#ffd447", "#27ae60",
  "#00a8cc", "#2f80ed", "#7b4dff", "#eb4d91", "#8b5a2b", "#8e9aa6",
];
const BRUSH_SIZES = [4, 9, 16, 26];

function avatarHtml(a, cls = "") {
  const key = `av:${a?.ch}:${a?.color}`;
  const face = window.lcFaces?.[key];
  const col = COLORS[a?.color] || COLORS[0];
  const html = face
    ? `<span class="ava ${cls}" style="--ac:${col}"><img src="${esc(face)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block"></span>`
    : `<span class="ava ${cls}" style="--ac:${col}">${AVATARS[a?.ch] || AVATARS[0]}</span>`;
  return window.lcMedals ? window.lcMedals(key, html) : html;
}

function avatarPicker(sel, taken = []) {
  const usedCh = new Set(taken.map((a) => a?.ch));
  const usedCol = new Set(taken.map((a) => a?.color));
  if (profileFace()) {
    return `<div class="picker">
      <p class="muted" style="margin:0">За столом будет ваша аватарка из профиля. Цвет рамки можно сменить, чтобы уступить друзьям:</p>
      <div class="pick-label">Цвет рамки</div>
      <div class="pick-colors">${COLORS.map((c, i) => `<button class="pick-col ${sel.color === i ? "on" : ""}" style="--ac:${c}" data-do="avColor" data-i="${i}" ${usedCol.has(i) ? "disabled" : ""} aria-label="Цвет ${i + 1}"></button>`).join("")}</div>
    </div>`;
  }
  return `<div class="picker">
    <div class="pick-label">Персонаж</div>
    <div class="pick-chars">${AVATARS.map((e, i) => `<button class="pick-ch ${sel.ch === i ? "on" : ""}" data-do="avChar" data-i="${i}" ${usedCh.has(i) ? "disabled" : ""}>${avatarHtml({ ch: i, color: sel.color })}</button>`).join("")}</div>
    <div class="pick-label">Цвет</div>
    <div class="pick-colors">${COLORS.map((c, i) => `<button class="pick-col ${sel.color === i ? "on" : ""}" style="--ac:${c}" data-do="avColor" data-i="${i}" ${usedCol.has(i) ? "disabled" : ""} aria-label="Цвет ${i + 1}"></button>`).join("")}</div>
  </div>`;
}

function header(tag = "", { exit = false } = {}) {
  return `<header class="bar"><div class="bar-in">
    <span data-platform-nav="gartic"></span>
    <button class="brand" data-do="home"><span class="mark">🎨</span><span class="brand-text">${TITLE}</span></button>
    ${tag ? `<span class="tag">${tag}</span>` : ""}
    <span class="grow"></span>
    ${exit ? `<button class="quiet" data-do="leave">Выйти</button>` : ""}
    <button class="quiet" data-do="rules">Правила</button>
    <button class="quiet" id="themeToggle" title="Сменить тему" aria-label="Сменить тему">◐</button>
  </div></header>`;
}

let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3000);
}

// ---------- API и long-polling ----------
async function api(action = null, payload = {}) {
  const qs = S.room ? `?room=${encodeURIComponent(S.room)}` : "";
  const headers = { "Content-Type": "application/json" };
  if (S.key) headers.Authorization = "Bearer " + S.key;
  const res = await fetch(API + qs, action ? { method: "POST", headers, body: JSON.stringify({ action, ...payload }) } : { headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Ошибка сервера");
  return data;
}

let pollTimer = null;
function schedulePoll() {
  clearTimeout(pollTimer);
  if (S.screen !== "online" || !S.room) return;
  pollTimer = setTimeout(async () => {
    try {
      const qs = `?room=${encodeURIComponent(S.room)}&since=${S.data?.rev || 0}`;
      const headers = S.key ? { Authorization: "Bearer " + S.key } : {};
      const r = await fetch(API + qs, { headers });
      if (r.ok) {
        const d = await r.json();
        if (!d.same) applyData(d);
      }
    } catch {}
    schedulePoll();
  }, 1400);
}

function applyData(d) {
  S.data = d;
  if (d.now) S.skew = d.now - Date.now();
  if (d.game) {
    if (d.game.round !== S.lastRound || d.game.phase !== S.lastPhase) {
      S.lastRound = d.game.round;
      S.lastPhase = d.game.phase;
      S.textDraft = "";
      S.undo = [];
      savedCanvasUrl = null;
      beep();
    }
    window.dispatchEvent(new CustomEvent("lc:game", { detail: { game: "gartic", key: d.code, you: d.you, view: d.game } }));
  } else {
    S.lastRound = -1;
    S.lastPhase = null;
    window.dispatchEvent(new CustomEvent("lc:game", { detail: { game: "gartic", key: d.code, you: d.you, view: null } }));
  }
  render();
}

async function doAction(action, payload = {}) {
  if (S.busy) return;
  S.busy = true;
  try {
    applyData(await api(action, payload));
  } catch (e) {
    toast(e.message);
  } finally {
    S.busy = false;
  }
}

// ---------- Холст ----------
let savedCanvasUrl = null;
function setupCanvas() {
  const canvas = $("#drawCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (savedCanvasUrl) {
    const img = new Image();
    img.onload = () => ctx.drawImage(img, 0, 0);
    img.src = savedCanvasUrl;
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const pushUndo = () => {
    S.undo.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (S.undo.length > 25) S.undo.shift();
  };

  let drawing = false;
  let lastX = 0;
  let lastY = 0;
  const pt = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * canvas.width, ((e.clientY - r.top) / r.height) * canvas.height];
  };

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    const [x, y] = pt(e);
    pushUndo();
    if (S.tool === "fill") {
      floodFill(ctx, Math.round(x), Math.round(y), S.color);
      savedCanvasUrl = canvas.toDataURL("image/webp", 0.78);
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    drawing = true;
    lastX = x;
    lastY = y;
    ctx.beginPath();
    ctx.arc(x, y, S.size / 2, 0, Math.PI * 2);
    ctx.fillStyle = S.tool === "eraser" ? "#ffffff" : S.color;
    ctx.fill();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!drawing) return;
    const [x, y] = pt(e);
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(x, y);
    ctx.strokeStyle = S.tool === "eraser" ? "#ffffff" : S.color;
    ctx.lineWidth = S.size;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    lastX = x;
    lastY = y;
  });

  const endDraw = () => {
    if (!drawing) return;
    drawing = false;
    savedCanvasUrl = canvas.toDataURL("image/webp", 0.78);
  };
  canvas.addEventListener("pointerup", endDraw);
  canvas.addEventListener("pointercancel", endDraw);
}

function floodFill(ctx, sx, sy, hex) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const i0 = (sy * w + sx) * 4;
  const tr = d[i0], tg = d[i0 + 1], tb = d[i0 + 2];
  const n = parseInt(hex.slice(1), 16);
  const fr = (n >> 16) & 255, fg = (n >> 8) & 255, fb = n & 255;
  if (Math.abs(tr - fr) < 6 && Math.abs(tg - fg) < 6 && Math.abs(tb - fb) < 6) return;
  const vis = new Uint8Array(w * h);
  const stack = [sx, sy];
  vis[sy * w + sx] = 1;
  while (stack.length) {
    const y = stack.pop();
    const x = stack.pop();
    const off = (y * w + x) * 4;
    if (Math.abs(d[off] - tr) > 34 || Math.abs(d[off + 1] - tg) > 34 || Math.abs(d[off + 2] - tb) > 34) continue;
    d[off] = fr; d[off + 1] = fg; d[off + 2] = fb; d[off + 3] = 255;
    if (x > 0 && !vis[y * w + x - 1]) { vis[y * w + x - 1] = 1; stack.push(x - 1, y); }
    if (x < w - 1 && !vis[y * w + x + 1]) { vis[y * w + x + 1] = 1; stack.push(x + 1, y); }
    if (y > 0 && !vis[(y - 1) * w + x]) { vis[(y - 1) * w + x] = 1; stack.push(x, y - 1); }
    if (y < h - 1 && !vis[(y + 1) * w + x]) { vis[(y + 1) * w + x] = 1; stack.push(x, y + 1); }
  }
  ctx.putImageData(img, 0, 0);
}

// ---------- Экраны ----------
function render() {
  document.title = TITLE;
  if (S.screen === "home") return renderHome();
  if (S.screen === "join") return renderJoin();
  const d = S.data;
  if (!d) {
    app.innerHTML = header(`Комната ${esc(S.room)}`) + `<main class="center-msg"><p>Подключаемся…</p></main>`;
    return;
  }
  if (!d.game) return renderLobby(d);
  if (d.game.phase === "play") return renderPlay(d);
  return renderAlbum(d);
}

function renderHome() {
  app.innerHTML =
    header() +
    `<main class="home">
      <section class="hero">
        <div>
          <h1>${TITLE}</h1>
          <p>Каждый придумывает смешную фразу, следующий рисует её, третий пытается угадать по рисунку — и так по кругу. В конце вся компания вместе смотрит получившиеся альбомы!</p>
        </div>
      </section>
      <section class="panel">
        <label class="field" style="max-width:360px">Ваше имя
          <input id="nameInput" maxlength="20" placeholder="Как вас называть?" value="${esc(S.name)}" />
        </label>
        ${avatarPicker(S.avatar)}
      </section>
      <section class="panel" style="max-width:540px">
        <h2>Играть с друзьями</h2>
        <button class="btn primary" data-do="create">Создать комнату</button>
        <div class="join-row">
          <input id="codeInput" maxlength="6" placeholder="Код комнаты" style="text-transform:uppercase" />
          <button class="btn" data-do="joinCode">Войти</button>
        </div>
      </section>
    </main>`;
}

function renderJoin() {
  app.innerHTML =
    header(`Комната ${esc(S.room)}`) +
    `<main class="home narrow">
      <section class="panel">
        <h2>Вход в комнату <code>${esc(S.room)}</code></h2>
        <label class="field">Ваше имя
          <input id="nameInput" maxlength="20" placeholder="Как вас называть?" value="${esc(S.name)}" />
        </label>
        ${avatarPicker(S.avatar)}
        <button class="btn primary" data-do="joinRoom">Войти в комнату</button>
      </section>
    </main>`;
}

function renderLobby(d) {
  const isHost = d.you === d.host;
  const mine = d.seats.find((s) => s.id === d.you);
  const taken = d.seats.filter((s) => s.id !== d.you).map((s) => s.avatar);
  const link = `${location.origin}/gartic/?room=${d.code}`;
  app.innerHTML =
    header(`Комната ${d.code}`, { exit: true }) +
    `<main class="home">
      <div class="lobby-grid">
        <section class="panel">
          <h2>Игроки (${d.seats.length}/${MAX_PLAYERS})</h2>
          <div class="join-row">
            <input id="linkInput" readonly value="${esc(link)}" />
            <button class="btn small" data-do="copy">Копировать</button>
          </div>
          <ul class="seats">${d.seats.map((s) => `<li>
            ${avatarHtml(s.avatar)}
            <span class="grow">${esc(s.name)} ${s.id === d.you ? "(вы)" : ""} ${s.id === d.host ? "👑" : ""}</span>
            ${isHost && s.id !== d.you ? `<button class="btn small" data-do="kick" data-id="${s.id}">×</button>` : ""}
          </li>`).join("")}</ul>
        </section>
        <section class="panel">
          <h2>Настройки</h2>
          ${isHost ? `
            <label class="field">Время на этап
              <select id="timeSel">${TIME_OPTIONS.map((t) => `<option value="${t.s}" ${t.s === d.opts.drawSec ? "selected" : ""}>${t.label}</option>`).join("")}</select>
            </label>
            <button class="btn primary" data-do="start" ${d.seats.length < MIN_PLAYERS ? "disabled" : ""}>Начать игру</button>
            ${d.seats.length < MIN_PLAYERS ? `<p class="muted">Нужно минимум ${MIN_PLAYERS} игрока — отправьте ссылку друзьям.</p>` : ""}
          ` : `<p class="muted">Время на этап: ${TIME_OPTIONS.find((t) => t.s === d.opts.drawSec)?.label || "60 сек"}.</p><p><b>Ждём, пока хозяин начнёт игру…</b></p>`}
          ${mine ? avatarPicker(mine.avatar, taken) : ""}
        </section>
      </div>
    </main>`;
}

function renderPlay(d) {
  const G = d.game;
  const done = !!G.submitted[d.you];
  const isHost = d.you === d.host;
  const stepLbl = `Этап ${G.round + 1} из ${G.rounds}`;
  const headerBar = `<div class="status-bar">
    <span class="step-pill">${stepLbl} · ${G.kind === "text" ? (G.round === 0 ? "Придумай фразу" : "Опиши рисунок") : "Нарисуй!"}</span>
    <span class="muted">Готовы: <b>${G.doneCount}</b> из ${G.total}</span>
    ${G.deadline ? `<span class="timer" data-deadline="${G.deadline}"></span>` : ""}
    ${isHost ? `<button class="btn small" data-do="hostNext">Дальше →</button>` : ""}
  </div>`;

  if (done) {
    app.innerHTML =
      header(`Комната ${d.code}`, { exit: true }) +
      `<main class="play-wrap">${headerBar}
        <section class="panel" style="text-align:center;padding:2rem 1rem">
          <h2>Готово! Ждём остальных…</h2>
          <p class="muted">Сдали ${G.doneCount} из ${G.total}</p>
          <div class="row" style="justify-content:center"><button class="btn" data-do="unsubmit">Изменить свой ответ</button></div>
        </section>
      </main>`;
    return;
  }

  if (G.kind === "text") {
    app.innerHTML =
      header(`Комната ${d.code}`, { exit: true }) +
      `<main class="play-wrap">${headerBar}
        ${G.prompt ? `<div class="prompt-box"><p class="muted" style="margin:0 0 0.5rem">Что здесь нарисовано?</p>${G.prompt.value ? `<img class="prompt-img" src="${esc(G.prompt.value)}" alt="Рисунок" />` : `<div class="prompt-phrase muted"><i>Игрок не успел нарисовать — придумай подпись наугад!</i></div>`}</div>` : ""}
        <section class="panel">
          <label class="field">${G.round === 0 ? "Придумайте смешную или необычную фразу:" : "Опишите рисунок одной фразой:"}
            <input id="phraseInput" maxlength="90" autocomplete="off" placeholder="Например: Кот в скафандре варит борщ" value="${esc(S.textDraft)}" />
          </label>
          <div class="row">
            ${G.round === 0 ? `<button class="btn gold" data-do="idea">🎲 Случайная идея</button>` : ""}
            <span class="grow"></span>
            <button class="btn primary" data-do="submitText">Готово!</button>
          </div>
        </section>
      </main>`;
    return;
  }

  app.innerHTML =
    header(`Комната ${d.code}`, { exit: true }) +
    `<main class="play-wrap">${headerBar}
      <div class="prompt-box">
        <p class="muted" style="margin:0 0 0.2rem">Нарисуй это:</p>
        <div class="prompt-phrase">${esc(G.prompt?.value || "Сюрприз!")}</div>
      </div>
      <section class="panel draw-panel">
        <div class="tools">
          <div class="palette">${DRAW_COLORS.map((c) => `<button class="swatch ${S.color === c && S.tool !== "eraser" ? "on" : ""}" style="--sw:${c}" data-do="swatch" data-c="${c}" aria-label="Цвет ${c}"></button>`).join("")}</div>
          <div class="sizes">${BRUSH_SIZES.map((sz) => `<button class="tool-btn ${S.size === sz ? "on" : ""}" data-do="size" data-s="${sz}">${sz}px</button>`).join("")}</div>
          <div class="tool-btns">
            <button class="tool-btn ${S.tool === "pen" ? "on" : ""}" data-do="tool" data-t="pen">✏️ Кисть</button>
            <button class="tool-btn ${S.tool === "fill" ? "on" : ""}" data-do="tool" data-t="fill">🪣 Заливка</button>
            <button class="tool-btn ${S.tool === "eraser" ? "on" : ""}" data-do="tool" data-t="eraser">🧽 Ластик</button>
            <button class="tool-btn" data-do="undo">↩ Отмена</button>
            <button class="tool-btn" data-do="clear">🗑</button>
          </div>
        </div>
        <div class="canvas-wrap"><canvas id="drawCanvas" width="560" height="360"></canvas></div>
        <div class="row"><span class="grow"></span><button class="btn primary" data-do="submitDraw">Готово!</button></div>
      </section>
    </main>`;
  setupCanvas();
}

function renderAlbum(d) {
  const G = d.game;
  const isHost = d.you === d.host;
  const pMap = Object.fromEntries(G.players.map((p) => [p.id, p]));
  const alb = G.albums[G.showAlbum] || G.albums[0];
  const visibleSteps = G.phase === "over" ? alb.steps : alb.steps.slice(0, G.showStep + 1);
  const hasMore = G.phase === "reveal" && (G.showStep + 1 < alb.steps.length || G.showAlbum + 1 < G.albums.length);

  app.innerHTML =
    header(`Комната ${d.code}`, { exit: true }) +
    `<main class="play-wrap">
      <div class="status-bar">
        <span class="step-pill">Альбом игрока ${esc(pMap[alb.ownerId]?.name || "?")} (${G.showAlbum + 1}/${G.albums.length})</span>
        <div class="row">
          ${G.phase === "reveal" && isHost ? `<button class="btn primary small" data-do="hostNext">${hasMore ? "Дальше →" : "Завершить показ"}</button>` : ""}
          ${G.phase === "over" && isHost ? `<button class="btn primary small" data-do="start">Новая игра</button><button class="btn small" data-do="toLobby">В лобби</button>` : ""}
        </div>
      </div>
      ${G.phase === "over" ? `<div class="album-tabs">${G.albums.map((a, i) => `<button class="album-tab ${i === G.showAlbum ? "on" : ""}" data-do="pickAlbum" data-i="${i}">${esc(pMap[a.ownerId]?.name || "Игрок")}</button>`).join("")}</div>` : ""}
      <div class="album-feed">${visibleSteps.map((st, si) => {
        const author = pMap[st.by];
        const reacts = ["😂", "🔥", "💀", "❤️"].map((em) => {
          const arr = st.reactions?.[em] || [];
          const mine = arr.includes(d.you);
          return `<button class="react-btn ${mine ? "on" : ""}" data-do="react" data-a="${G.showAlbum}" data-s="${si}" data-e="${em}">${em}${arr.length ? ` <span>${arr.length}</span>` : ""}</button>`;
        }).join("");
        return `<div class="album-step">
          <div class="step-author">${avatarHtml(author?.avatar, "sm")}<span>${esc(author?.name || "?")}</span><span class="muted">${st.kind === "text" ? (si === 0 ? "придумал фразу" : "угадал") : "нарисовал"}</span></div>
          ${st.kind === "text" ? `<div class="step-text">${esc(st.value)}</div>` : st.value ? `<img class="step-img" src="${esc(st.value)}" alt="Рисунок" />` : `<div class="step-text muted"><i>(не успел нарисовать)</i></div>`}
          <div class="react-row">${reacts}</div>
        </div>`;
      }).join("")}</div>
    </main>`;
}

// Таймер
setInterval(() => {
  const dl = S.data?.game?.deadline;
  const now = Date.now() + S.skew;
  for (const el of document.querySelectorAll(".timer[data-deadline]")) {
    const s = Math.max(0, Math.ceil((Number(el.dataset.deadline) - now) / 1000));
    el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    el.classList.toggle("hot", s <= 10);
  }
  if (dl && now > dl + 400 && S.screen === "online") {
    api().then((d) => { if (!d.same) applyData(d); }).catch(() => {});
  }
}, 500);

// ---------- События ----------
async function createOrJoin(isCreate) {
  const name = ($("#nameInput")?.value || S.name || "Игрок").trim().slice(0, 20);
  store.set("name", (S.name = name));
  const data = await api(isCreate ? "create" : "join", { name, avatar: S.avatar });
  S.room = data.code;
  S.key = data.key;
  store.set("key:" + data.code, data.key);
  S.screen = "online";
  history.replaceState(null, "", `/gartic/?room=${data.code}`);
  applyData(data);
  schedulePoll();
}

const handlers = {
  home: () => { S.screen = "home"; S.room = null; S.key = null; S.data = null; history.replaceState(null, "", "/gartic/"); render(); },
  create: () => createOrJoin(true).catch((e) => toast(e.message)),
  joinRoom: () => createOrJoin(false).catch((e) => toast(e.message)),
  joinCode: () => {
    const c = ($("#codeInput")?.value || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(c)) return toast("Введите 6-значный код");
    S.room = c;
    S.screen = "join";
    render();
  },
  copy: async () => {
    try { await navigator.clipboard.writeText($("#linkInput").value); toast("Ссылка скопирована"); } catch { toast("Скопируйте вручную"); }
  },
  avChar: (b) => {
    S.avatar = { ...S.avatar, ch: Number(b.dataset.i) };
    store.set("avatar", S.avatar);
    if (S.screen === "online") doAction("avatar", { avatar: S.avatar }); else render();
  },
  avColor: (b) => {
    S.avatar = { ...S.avatar, color: Number(b.dataset.i) };
    store.set("avatar", S.avatar);
    if (S.screen === "online") doAction("avatar", { avatar: S.avatar }); else render();
  },
  kick: (b) => doAction("kick", { id: b.dataset.id }),
  leave: async () => { try { await api("leave"); } catch {} store.del("key:" + S.room); handlers.home(); },
  start: () => doAction("start"),
  toLobby: () => doAction("lobby"),
  hostNext: () => doAction("hostNext"),
  idea: () => { S.textDraft = randomPrompt(); const inp = $("#phraseInput"); if (inp) inp.value = S.textDraft; },
  submitText: () => {
    const txt = ($("#phraseInput")?.value || S.textDraft).trim();
    if (!txt) return toast("Напишите фразу!");
    doAction("submit", { text: txt });
  },
  submitDraw: () => {
    const c = $("#drawCanvas");
    if (!c) return;
    let url = c.toDataURL("image/webp", 0.78);
    if (!url.startsWith("data:image/webp")) url = c.toDataURL("image/png");
    doAction("submit", { image: url });
  },
  unsubmit: () => doAction("unsubmit"),
  swatch: (b) => { S.color = b.dataset.c; if (S.tool === "eraser") S.tool = "pen"; renderTools(); },
  size: (b) => { S.size = Number(b.dataset.s); renderTools(); },
  tool: (b) => { S.tool = b.dataset.t; renderTools(); },
  undo: () => {
    const c = $("#drawCanvas");
    if (!c || !S.undo.length) return;
    c.getContext("2d").putImageData(S.undo.pop(), 0, 0);
    savedCanvasUrl = c.toDataURL("image/webp", 0.78);
  },
  clear: () => {
    const c = $("#drawCanvas");
    if (!c) return;
    const ctx = c.getContext("2d");
    S.undo.push(ctx.getImageData(0, 0, c.width, c.height));
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
    savedCanvasUrl = c.toDataURL("image/webp", 0.78);
  },
  pickAlbum: (b) => doAction("selectAlbum", { album: Number(b.dataset.i) }),
  react: (b) => doAction("react", { album: Number(b.dataset.a), step: Number(b.dataset.s), emoji: b.dataset.e }),
  rules: () => {
    dlg.innerHTML = `<div class="dlg-in"><h2>Правила «Испорченного телефона»</h2>
      <p>1. На первом этапе каждый придумывает фразу (можно нажать «Случайная идея»).</p>
      <p>2. На следующем этапе вы получаете фразу соседа и рисуете её на холсте.</p>
      <p>3. Затем следующий игрок видит только рисунок и пытается описать его фразой — и так по кругу.</p>
      <p>4. В финале вся компания смотрит получившиеся цепочки-альбомы и ставит реакции!</p>
      <button class="btn primary" onclick="document.getElementById('dlg').close()">Понятно</button></div>`;
    dlg.showModal();
  },
};

function renderTools() {
  document.querySelectorAll(".swatch").forEach((el) => el.classList.toggle("on", el.dataset.c === S.color && S.tool !== "eraser"));
  document.querySelectorAll("[data-do='size']").forEach((el) => el.classList.toggle("on", Number(el.dataset.s) === S.size));
  document.querySelectorAll("[data-do='tool']").forEach((el) => el.classList.toggle("on", el.dataset.t === S.tool));
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-do]");
  if (!b || b.disabled) return;
  handlers[b.dataset.do]?.(b, e);
});
document.addEventListener("input", (e) => {
  if (e.target.id === "nameInput") store.set("name", (S.name = e.target.value));
  if (e.target.id === "phraseInput") S.textDraft = e.target.value;
});
document.addEventListener("change", (e) => {
  if (e.target.id === "timeSel") doAction("settings", { drawSec: Number(e.target.value) });
});
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    if ($("#drawCanvas")) { e.preventDefault(); handlers.undo(); }
  }
});
addEventListener("lc:faces", () => render());

// Старт
const urlCode = new URLSearchParams(location.search).get("room")?.toUpperCase();
if (urlCode && /^[A-Z0-9]{6}$/.test(urlCode)) {
  S.room = urlCode;
  const savedKey = store.get("key:" + urlCode);
  if (savedKey) {
    S.key = savedKey;
    S.screen = "online";
    api().then((d) => { applyData(d); schedulePoll(); }).catch(() => { S.screen = "join"; render(); });
  } else {
    S.screen = "join";
    render();
  }
} else {
  render();
}
