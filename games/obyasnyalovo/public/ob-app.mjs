// «Объяснялово» — интерфейс. Вся игра считается на сервере (/api/obyasnyalovo), здесь только экран.
import { METHODS, SIDE_NAMES, SIDE_COLORS, MAX_PLAYERS, MAX_SIDES, TIMES, FINISH } from "./ob-game.mjs";
import { LEVELS } from "./ob-words.mjs";

const API = "/api/obyasnyalovo";
const TITLE = "Объяснялово";
const AVATARS = ["🦊", "🐸", "🐼", "🐙", "🦄", "🐧", "🐯", "🐨", "🦉", "🐷", "🐵", "🐢", "🦀", "🐳", "🐝", "🦖"];
const COLORS = SIDE_COLORS;
const EMOJI = (
  "😀 😂 😍 😱 😴 🤔 😡 🤢 🥶 🥵 😎 🤫 🤯 🥳 😭 🙈 👍 👎 👏 🙏 💪 🦵 👀 👂 👃 👄 🧠 ❤️ 💔 💤 💯 ❓ ❗ ➕ ➖ ✖️ 🚫 ⬆️ ⬇️ ⬅️ ➡️ 🔄 " +
  "👶 👦 👧 👨 👩 👴 👵 👮 👷 💂 🕵️ 👨‍⚕️ 👨‍🍳 👨‍🎓 👨‍🏫 👨‍🚀 👨‍🚒 🤴 👸 🧙 🧛 🧟 🧜 🧚 🎅 🤡 👻 👽 🤖 💀 " +
  "🐶 🐱 🐭 🐰 🦊 🐻 🐼 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🦆 🦉 🐴 🦄 🐝 🦋 🐌 🐞 🐜 🕷️ 🐢 🐍 🐙 🦀 🐟 🐬 🐳 🦈 🐊 🐘 🦒 " +
  "🌳 🌵 🌷 🌹 🌻 🍄 🍁 🌍 🌙 ⭐ ☀️ ☁️ 🌧️ ⛈️ ❄️ 🌈 🔥 💧 🌊 ⛰️ 🌋 🏝️ 🏜️ " +
  "🍎 🍌 🍉 🍇 🍓 🍒 🍋 🥕 🥔 🍅 🥒 🧅 🧄 🍞 🧀 🥚 🥛 🍕 🍔 🌭 🥟 🍲 🍰 🍫 🍬 🍦 ☕ 🍵 🍺 🍷 " +
  "🏠 🏫 🏥 🏪 🏰 ⛪ 🎪 🏟️ 🗽 🗼 🌉 🚗 🚕 🚌 🚓 🚑 🚒 🚲 🛴 🚂 🚇 ✈️ 🚁 🚀 ⛵ 🚢 ⚓ 🚦 ⛽ " +
  "⚽ 🏀 🏐 🎾 🏓 🥊 ⛸️ 🎿 🏊 🚴 🧗 🎣 🎮 🎲 🧩 ♟️ 🎯 🎳 🎸 🎹 🥁 🎤 🎧 🎬 🎨 📷 " +
  "📱 💻 ⌚ ⏰ ⌛ 💡 🔦 🕯️ 💰 💳 🎁 🎈 🎉 🎂 🔑 🔒 🔨 🔧 ✂️ 📌 📎 📚 📖 ✏️ ✉️ 📦 🗑️ 🛏️ 🛁 🚽 🧸 👓 👑 🎩 👗 👕 👖 🧦 👟 💍 💄 ☂️ 💊 💉 🌡️ 🧲 🔭 🔬"
).split(" ");
const DRAW_COLORS = ["#222222", "#e0476a", "#3f8fbf", "#4f9a5a", "#f5b72c", "#8e5bd6", "#a8743a", "#ffffff"];
const DRAW_WIDTHS = [3, 6, 12, 28];

const $ = (sel, root = document) => root.querySelector(sel);
const app = $("#app");
const dlg = $("#dlg");
const store = {
  get(k) {
    try {
      return JSON.parse(localStorage.getItem("obyasnyalovo:" + k));
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem("obyasnyalovo:" + k, JSON.stringify(v));
    } catch {}
  },
  del(k) {
    try {
      localStorage.removeItem("obyasnyalovo:" + k);
    } catch {}
  },
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
const stepsWord = (n) => `${n} ${plural(n, "клетка", "клетки", "клеток")}`;

// ---------- Звуки (синтез, без файлов) ----------
const settings = { sound: true, ...(store.get("settings") || {}) };
let audioCtx = null;
function tone(freqs, type = "triangle", len = 0.14, vol = 0.08) {
  if (!settings.sound) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const c = audioCtx, t0 = c.currentTime;
    freqs.forEach((f, i) => {
      const o = c.createOscillator(), gn = c.createGain();
      o.type = type;
      o.frequency.value = f;
      const t = t0 + i * len * 0.8;
      gn.gain.setValueAtTime(0.0001, t);
      gn.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(gn).connect(c.destination);
      o.start(t);
      o.stop(t + len + 0.02);
    });
  } catch {}
}
const sndOk = () => tone([660, 880, 1320], "triangle", 0.12);
const sndTurn = () => tone([523, 784], "triangle", 0.16);
const sndEnd = () => tone([440, 330, 220], "sawtooth", 0.18, 0.05);

const S = {
  screen: "home",
  name: store.get("name") || "",
  avatar: store.get("avatar") || { ch: Math.floor(Math.random() * AVATARS.length), color: Math.floor(Math.random() * COLORS.length) },
  room: null,
  key: null,
  data: null,
  peek: null,
  skew: 0,
  busy: false,
  pen: { c: DRAW_COLORS[0], w: 6 },
  drawing: null, // текущий штрих (точки) — пока палец не отпущен, экран не перерисовываем
  pending: [], // свои штрихи, ещё не подтверждённые сервером
  lastOk: 0,
  lastPhase: null,
  lastTurnKey: null,
};

// ---------- Мелочи ----------
const ICON = {
  theme: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 5.5q4.5-2 9 1 4.5-3 9-1v13q-4.5-2-9 1-4.5-3-9-1z"/><path d="M12 6.5v13"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M10.3 3h3.4l.5 2.4 1.9.8 2-1.4 2.4 2.4-1.4 2 .8 1.9 2.4.5v3.4l-2.4.5-.8 1.9 1.4 2-2.4 2.4-2-1.4-1.9.8-.5 2.4h-3.4l-.5-2.4-1.9-.8-2 1.4-2.4-2.4 1.4-2-.8-1.9L3 13.7v-3.4l2.4-.5.8-1.9-1.4-2 2.4-2.4 2 1.4 1.9-.8z"/><circle cx="12" cy="12" r="3"/></svg>',
  exit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4H5v16h9M10 12h10M16.5 8.5 20 12l-3.5 3.5"/></svg>',
};
const hbtn = (action, label, icon) => `<button class="quiet hb" data-do="${action}" title="${label}" aria-label="${label}">${icon}<span class="lbl">${label}</span></button>`;
function header(tag = "", inGame = false) {
  return `<header class="bar"><div class="bar-in">
    <span data-platform-nav="obyasnyalovo"></span>
    <button class="brand" data-do="home" title="Главное меню"><span class="mark">🗣️</span><span class="brand-text">${TITLE}</span></button>
    ${tag ? `<span class="tag">${tag}</span>` : ""}
    <span class="grow"></span>
    ${inGame ? hbtn("leave", "Выйти", ICON.exit) : ""}
    ${hbtn("settings", "Настройки", ICON.gear)}
    ${hbtn("rules", "Правила", ICON.book)}
    <button class="quiet icon" id="themeToggle" title="Сменить тему" aria-label="Сменить тему">${ICON.theme}</button>
  </div></header>`;
}
const profileFace = () => {
  try {
    return localStorage.getItem("msc:profile-avatar");
  } catch {
    return null;
  }
};
function avatarHtml(a, cls = "") {
  const key = `av:${a?.ch}:${a?.color}`;
  const face = window.lcFaces?.[key];
  const col = COLORS[a?.color] || COLORS[0];
  const html = face
    ? `<span class="ava ${cls}" style="--ac:${col}"><img src="${esc(face)}" alt=""></span>`
    : `<span class="ava ${cls}" style="--ac:${col}">${AVATARS[a?.ch] || AVATARS[0]}</span>`;
  return window.lcMedals ? window.lcMedals(key, html) : html;
}
function avatarPicker(sel, taken = []) {
  const usedCh = new Set(taken.map((a) => a?.ch)), usedCol = new Set(taken.map((a) => a?.color));
  if (profileFace()) {
    return `<div class="picker">
      <p class="muted" style="margin:0 0 0.35rem">За столом будет ваша аватарка из профиля. Цвет рамки можно сменить, чтобы уступить друзьям:</p>
      <div class="pick-row">${COLORS.map((c, i) => `<button class="pick-col ${sel.color === i ? "on" : ""}" style="--ac:${c}" data-do="avColor" data-i="${i}" ${usedCol.has(i) ? "disabled" : ""} aria-label="Цвет ${i + 1}"></button>`).join("")}</div>
    </div>`;
  }
  return `<div class="picker">
    <div class="pick-row">${AVATARS.map((e, i) => `<button class="pick-ch ${sel.ch === i ? "on" : ""}" data-do="avChar" data-i="${i}" ${usedCh.has(i) ? "disabled" : ""}>${avatarHtml({ ch: i, color: sel.color })}</button>`).join("")}</div>
    <div class="pick-row">${COLORS.map((c, i) => `<button class="pick-col ${sel.color === i ? "on" : ""}" style="--ac:${c}" data-do="avColor" data-i="${i}" ${usedCol.has(i) ? "disabled" : ""} aria-label="Цвет ${i + 1}"></button>`).join("")}</div>
  </div>`;
}
let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3000);
}
function openDialog(kind, html) {
  if (dlg.open) dlg.close();
  dlg.dataset.kind = kind;
  dlg.innerHTML = `<div class="dlg-body">${html}</div>`;
  dlg.showModal();
}
function closeDialog(kind) {
  if (dlg.open && (!kind || dlg.dataset.kind === kind)) dlg.close();
}
dlg.addEventListener("click", (e) => {
  if (e.target === dlg && dlg.dataset.kind !== "result") dlg.close();
});

// ---------- Экраны ----------
// Перерисовка без потери набранного текста и фокуса.
function paint(html) {
  const active = document.activeElement;
  const keep = {};
  for (const el of app.querySelectorAll("input[id], textarea[id]")) keep[el.id] = { v: el.value, s: el.selectionStart, e: el.selectionEnd };
  const focusId = active && app.contains(active) ? active.id : null;
  const scroll = app.querySelector(".chat")?.scrollTop;
  app.innerHTML = html;
  for (const [id, k] of Object.entries(keep)) {
    const el = document.getElementById(id);
    if (el && !el.readOnly && el.dataset.fresh == null) el.value = k.v;
  }
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el) {
      el.focus({ preventScroll: true });
      try {
        el.setSelectionRange(keep[focusId]?.s ?? el.value.length, keep[focusId]?.e ?? el.value.length);
      } catch {}
    }
  }
  const chatEl = app.querySelector(".chat");
  if (chatEl) chatEl.scrollTop = scroll != null && !S.chatJump ? scroll : chatEl.scrollHeight;
  S.chatJump = false;
  afterPaint();
}

function render() {
  if (S.drawing) return; // рисуем — не мешаем
  document.title = TITLE;
  if (S.screen === "home") return renderHome();
  if (S.screen === "join") return renderJoin();
  const d = S.data;
  if (!d) return paint(header(`Комната ${esc(S.room)}`) + `<main class="center-msg"><p>Подключаемся…</p></main>`);
  if (!d.game) return renderLobby(d);
  return renderGame(d);
}

function renderHome() {
  closeDialog("result");
  paint(
    header() +
      `<main class="home">
      <section class="hero">
        <h1>${TITLE}</h1>
        <p>Компания, ссылка и минута на ход. Объясняй слово тем способом, что выпал на клетке:
        <b>словами</b> и <b>жестами</b> в звонке, <b>рисунком</b> на экране, <b>эмодзи</b> или <b>подсказками</b> в чат.
        Угадали — шаг вперёд. Кто первым дойдёт до финиша, тот и победил.</p>
        <div class="hero-methods">${Object.values(METHODS).map((m) => `<span class="mchip">${m.icon} ${m.name}</span>`).join("")}</div>
      </section>
      <section class="panel">
        <label class="field">Ваше имя
          <input id="nameInput" maxlength="20" autocomplete="nickname" placeholder="Как вас называть?" value="${esc(S.name)}" data-fresh />
        </label>
        ${avatarPicker(S.avatar)}
      </section>
      <section class="panel">
        <h2>Играть с друзьями</h2>
        <p class="muted">Создайте комнату и отправьте ссылку — каждый играет со своего телефона. Голосом и жестами объясняют в звонке (Discord, Telegram — что удобно).</p>
        <button class="btn primary" data-do="create">Создать комнату</button>
        <div class="join-row">
          <input id="codeInput" maxlength="6" placeholder="Код комнаты" autocapitalize="characters" spellcheck="false" />
          <button class="btn" data-do="joinCode">Войти</button>
        </div>
      </section>
    </main>`,
  );
}

function renderJoin() {
  const taken = (S.peek?.seats || []).map((s) => s.avatar);
  paint(
    header(`Комната ${esc(S.room)}`) +
      `<main class="home narrow"><section class="panel">
        <h2>Вход в комнату <code>${esc(S.room)}</code></h2>
        ${S.peek?.game && S.peek.game.phase !== "over" ? `<p class="wait">Там уже идёт партия — войти можно, когда она закончится.</p>` : ""}
        <label class="field">Ваше имя
          <input id="nameInput" maxlength="20" autocomplete="nickname" placeholder="Как вас называть?" value="${esc(S.name)}" data-fresh />
        </label>
        ${avatarPicker(S.avatar, taken)}
        <button class="btn primary" data-do="joinRoom">Войти</button>
        <button class="btn" data-do="home">В главное меню</button>
      </section></main>`,
  );
}

function optButtons(name, value, list, disabled) {
  return `<div class="seg">${list.map(([v, label]) => `<button class="${v === value ? "on" : ""}" data-do="opt" data-k="${name}" data-v="${v}" ${disabled ? "disabled" : ""}>${label}</button>`).join("")}</div>`;
}
const winsLine = (wins, id) => (wins?.[id] ? ` <em class="wins">🏆×${wins[id]}</em>` : "");

function renderLobby(d) {
  closeDialog("result");
  const isHost = d.you === d.host;
  const link = `${location.origin}${location.pathname}?room=${d.room}`;
  const o = d.opts;
  const mine = d.seats.find((s) => s.id === d.you);
  const taken = d.seats.filter((s) => s.id !== d.you).map((s) => s.avatar);
  const seatLi = (s) =>
    `<li>${avatarHtml(s.avatar)}<span class="grow">${esc(s.name)}${s.id === d.you ? " <em>(вы)</em>" : ""}${s.id === d.host ? " <em>· хозяин</em>" : ""}${winsLine(d.wins, s.id)}</span>
      ${o.mode === "teams" && (s.id === d.you || isHost) ? `<span class="side-pick">${SIDE_NAMES.map((n, i) => `<button class="dot ${s.side === i ? "on" : ""}" style="--sc:${SIDE_COLORS[i]}" data-do="side" data-side="${i}" data-id="${s.id}" title="${n}"></button>`).join("")}</span>` : ""}
      ${isHost && s.id !== d.host ? `<button class="quiet" data-do="kick" data-id="${s.id}">Убрать</button>` : ""}</li>`;
  let players;
  if (o.mode === "teams") {
    players = SIDE_NAMES.map((n, i) => {
      const list = d.seats.filter((s) => s.side === i);
      if (!list.length && i > 1) return "";
      return `<div class="team" style="--sc:${SIDE_COLORS[i]}"><h3>${n} <small>${list.length}</small></h3><ul class="seats">${list.map(seatLi).join("") || `<li class="muted">пока никого</li>`}</ul></div>`;
    }).join("");
  } else players = `<ul class="seats">${d.seats.map(seatLi).join("")}</ul>`;
  const sideCounts = SIDE_NAMES.map((_, i) => d.seats.filter((s) => s.side === i).length).filter(Boolean);
  const teamsOk = o.mode !== "teams" || (sideCounts.length >= 2 && sideCounts.every((n) => n >= 2));
  paint(
    header(`Комната ${esc(d.room)}`) +
      `<main class="home lobby">
      <section class="panel">
        <h2>Комната <code class="code">${esc(d.room)}</code></h2>
        <p class="muted">Отправьте друзьям ссылку — они войдут, указав имя.</p>
        <div class="join-row"><input readonly id="linkInput" value="${esc(link)}" /><button class="btn" data-do="copy">Копировать</button></div>
        <h3>Игроки ${d.seats.length}/${MAX_PLAYERS}</h3>
        ${players}
        ${o.mode === "teams" ? `<p class="muted small">Нажмите на цветной кружок, чтобы перейти в другую команду. В каждой команде нужно хотя бы двое.</p>` : ""}
      </section>
      <section class="panel">
        <h2>Настройки</h2>
        <div class="opt"><span>Как играем</span>${optButtons("mode", o.mode, [["solo", "Каждый за себя"], ["teams", "Командами"]], !isHost)}</div>
        <div class="opt"><span>Есть звонок?</span>${optButtons("call", String(o.call), [["true", "Да — можно голосом и жестами"], ["false", "Нет — только на экране"]], !isHost)}</div>
        <div class="opt"><span>Слова</span>${optButtons("level", o.level, [[1, LEVELS[1]], [2, LEVELS[2]], [3, LEVELS[3]], [0, "Все"]], !isHost)}</div>
        <div class="opt"><span>Время хода</span>${optButtons("seconds", o.seconds, TIMES.map((t) => [t, t + " с"]), !isHost)}</div>
        ${
          isHost
            ? `<button class="btn primary big" data-do="start" ${d.seats.length < 2 || !teamsOk ? "disabled" : ""}>Начать игру</button>
               ${d.seats.length < 2 ? `<p class="muted small">Нужно хотя бы двое.</p>` : !teamsOk ? `<p class="muted small">Нужно минимум две команды по двое.</p>` : ""}`
            : `<p class="wait">Ждём, пока хозяин начнёт игру…</p>`
        }
        <button class="btn" data-do="leave">Выйти из комнаты</button>
      </section>
      ${mine ? `<section class="panel"><h2>Ваш персонаж</h2>${avatarPicker(mine.avatar || S.avatar, taken)}</section>` : ""}
    </main>`,
  );
}

// ---------- Игра ----------
const playerOf = (G, id) => G.players.find((p) => p.id === id);
const sideName = (G, i) => (G.mode === "teams" ? `«${G.sides[i].name}»` : G.sides[i].name);
const nowServer = () => Date.now() + S.skew;

function boardHtml(G) {
  const cells = G.cells;
  return `<div class="board">${cells
    .map((m, i) => {
      const here = G.sides.map((s, k) => [s, k]).filter(([s]) => s.pos === i);
      const info = METHODS[m];
      const label = m === "start" ? "Старт" : m === "finish" ? "Финиш" : info.name;
      return `<div class="cell c-${m} ${G.sides[G.turn].pos === i ? "cur" : ""}" title="${i}: ${label}">
        <span class="ci">${m === "start" ? "🚩" : m === "finish" ? "🏁" : info.icon}</span>
        ${here.length ? `<span class="tokens">${here.map(([s, k]) => `<i style="--sc:${s.color}" title="${esc(sideName(G, k))}" class="${k === G.turn ? "now" : ""}"></i>`).join("")}</span>` : ""}
      </div>`;
    })
    .join("")}</div>`;
}

function sidesHtml(G, you) {
  const meSide = playerOf(G, you)?.side;
  return `<div class="sides">${G.sides
    .map((s, i) => {
      const who = G.mode === "teams" ? s.members.map((id) => playerOf(G, id)).map((p) => avatarHtml(p.avatar, "xs")).join("") : avatarHtml(playerOf(G, s.members[0]).avatar, "xs");
      const mv = G.moves?.[i];
      return `<div class="side ${i === G.turn ? "turn" : ""} ${i === meSide ? "mine" : ""}" style="--sc:${s.color}">
        <span class="who">${who}</span><b>${esc(s.name)}</b><span class="pos">${s.pos}/${G.finish}</span>
        ${mv ? `<span class="mv ${mv > 0 ? "up" : "down"}">${mv > 0 ? "+" : ""}${mv}</span>` : ""}
      </div>`;
    })
    .join("")}</div>`;
}

function timerHtml(G) {
  const left = Math.max(0, G.turnEnd - nowServer());
  const frac = Math.min(1, left / (G.seconds * 1000));
  return `<div class="timer ${left < 10000 ? "hot" : ""}"><span id="timerText">${Math.ceil(left / 1000)}</span><i style="width:${(frac * 100).toFixed(1)}%" id="timerBar"></i></div>`;
}

function strokesSvg(strokes) {
  return strokes
    .map((s) => {
      const p = s.p;
      if (p.length < 4) {
        return `<circle cx="${p[0]}" cy="${p[1]}" r="${s.w / 2}" fill="${s.c}"/>`;
      }
      let d = `M${p[0]} ${p[1]}`;
      for (let i = 2; i < p.length - 2; i += 2) d += `Q${p[i]} ${p[i + 1]} ${(p[i] + p[i + 2]) / 2} ${(p[i + 1] + p[i + 3]) / 2}`;
      d += `L${p[p.length - 2]} ${p[p.length - 1]}`;
      return `<path d="${d}" stroke="${s.c}" stroke-width="${s.w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    })
    .join("");
}
function canvasHtml(G, editable) {
  const strokes = [...G.strokes, ...(editable ? S.pending : [])];
  return `<div class="canvas-wrap"><svg class="canvas ${editable ? "edit" : ""}" id="canvas" viewBox="0 0 1000 1000" preserveAspectRatio="none"><rect width="1000" height="1000" fill="#fffdf8"/>${strokesSvg(strokes)}<g id="live"></g></svg></div>`;
}

function chatHtml(G) {
  const rows = G.chat
    .map((m) => {
      const p = m.id ? playerOf(G, m.id) : null;
      const name = p ? `<b>${esc(p.name)}:</b> ` : "";
      return `<li class="m-${m.kind}">${name}${esc(m.text)}</li>`;
    })
    .join("");
  return `<ul class="chat">${rows || `<li class="muted">Здесь появятся догадки</li>`}</ul>`;
}

function methodBanner(G, big = false) {
  const m = METHODS[G.method];
  return `<div class="method ${big ? "big" : ""}"><span class="mi">${m.icon}</span><div><b>${m.name}</b><small>${m.text}</small></div></div>`;
}

function stageHtml(G, you) {
  const expl = playerOf(G, G.explainer);
  const isExpl = you === G.explainer;
  const turnSide = sideName(G, G.turn);
  if (G.phase === "ready") {
    return `<section class="stage ready">
      <p class="who-turn">${avatarHtml(expl.avatar, "sm")} Объясняет <b>${esc(expl.name)}</b>${G.mode === "teams" ? ` за ${esc(turnSide)}` : ""}</p>
      ${methodBanner(G, true)}
      ${isExpl ? `<button class="btn primary big" data-do="go">Начать — ${G.seconds} секунд</button>` : `<p class="wait">Ждём, пока ${esc(expl.name)} начнёт…</p>`}
      ${G.mode === "teams" && !isExpl ? `<p class="muted small">${playerOf(G, you)?.side === G.turn ? "Угадывает ваша команда — пишите ответы в поле внизу." : "Сейчас угадывает другая команда: вы будете видеть слово и следить, чтобы всё было честно."}</p>` : ""}
    </section>`;
  }
  if (G.phase === "explain") {
    let main = "";
    if (G.method === "draw") main = canvasHtml(G, isExpl) + (isExpl ? drawTools() : "");
    else if (G.method === "emoji") main = `<div class="emoji-board">${G.emoji.map((e) => `<span>${e}</span>`).join("") || `<span class="muted small">${isExpl ? "Выбирайте эмодзи внизу" : "Ждём эмодзи…"}</span>`}</div>` + (isExpl ? emojiTools() : "");
    else if (G.method === "hints" || G.method === "three") main = chatHtml(G) + (isExpl ? `<div class="send-row"><input id="hintInput" maxlength="80" placeholder="${G.method === "three" ? `Подсказка (осталось слов: ${G.hintsLeft})` : "Подсказка — без самого слова"}" autocomplete="off" /><button class="btn primary" data-do="hint">Отправить</button></div>` : "");
    else main = `<div class="voice"><span>${METHODS[G.method].icon}</span><p>${isExpl ? (G.method === "talk" ? "Объясняйте голосом в звонке" : "Показывайте жестами на видео — ни звука!") : G.method === "talk" ? "Слушайте объяснение в звонке" : "Смотрите на жесты в звонке"}</p></div>`;
    const wordCard = G.word ? `<div class="word-card ${isExpl ? "" : "spy"}"><small>${isExpl ? "Ваше слово" : "Слово (его не видят угадывающие)"}</small><b>${esc(G.word)}</b></div>` : "";
    const done = G.words.length ? `<div class="done">${G.words.map((w) => `<span class="${w.ok ? "ok" : w.skip ? "skip" : ""}">${w.ok ? "✓" : "⏭"} ${esc(w.w)}</span>`).join("")}</div>` : "";
    let controls = "";
    if (isExpl) {
      const guessers = G.mode === "solo" ? G.players.filter((p) => p.id !== you) : [];
      controls = `<div class="ex-controls">
        ${G.mode === "solo" ? `<div class="got-who"><span class="small muted">Угадали вслух? Кто:</span>${guessers.map((p) => `<button class="btn ok sm" data-do="got" data-by="${p.id}">${esc(p.name)}</button>`).join("")}</div>` : `<button class="btn ok" data-do="got">✓ Угадали</button>`}
        <button class="btn" data-do="skip">⏭ Пропустить <small>−1</small></button>
      </div>`;
    }
    const guess = G.canGuess
      ? `<div class="send-row guess"><input id="guessInput" maxlength="60" placeholder="Ваша догадка…" autocomplete="off" enterkeyhint="send" /><button class="btn primary" data-do="guess">Ответить</button></div>`
      : !isExpl
        ? `<div class="send-row guess"><input id="guessInput" maxlength="60" placeholder="Можно комментировать…" autocomplete="off" /><button class="btn" data-do="guess">Отправить</button></div>`
        : "";
    const showChat = !(G.method === "hints" || G.method === "three");
    return `<section class="stage explain">
      <div class="stage-top">${timerHtml(G)}<span class="who-turn small">${avatarHtml(expl.avatar, "xs")} ${esc(expl.name)} · ${METHODS[G.method].icon} ${METHODS[G.method].name}</span></div>
      ${wordCard}
      ${controls}
      ${isExpl ? `<p class="muted small rule">${METHODS[G.method].text}</p>` : ""}
      ${main}
      ${done}
      ${guess}
      ${showChat ? chatHtml(G) : ""}
    </section>`;
  }
  // Итоги хода / конец партии
  const got = G.words.filter((w) => w.ok).length;
  const nextSide = (G.turn + 1) % G.sides.length;
  const mineNext = G.sides[nextSide].members.includes(you);
  const waitLeft = Math.max(0, 5000 - (nowServer() - G.resultAt));
  return `<section class="stage result">
    <h2>${G.phase === "over" ? "Партия окончена" : `Ход ${esc(turnSide)}: угадано ${got}`}</h2>
    <ul class="words">${G.words
      .map((w) => `<li class="${w.ok ? "ok" : w.skip ? "skip" : "late"}"><span>${w.ok ? "✓" : w.skip ? "⏭" : "⌛"}</span><b>${esc(w.w)}</b>${w.ok && w.by ? `<small>${esc(playerOf(G, w.by)?.name)}</small>` : w.skip ? "<small>пропуск −1</small>" : !w.ok ? "<small>не успели</small>" : ""}</li>`)
      .join("") || `<li class="muted">Ни одного слова…</li>`}</ul>
    ${
      G.phase === "result"
        ? mineNext || waitLeft === 0
          ? `<button class="btn primary big" data-do="next">Дальше — ход ${esc(sideName(G, nextSide))}</button>`
          : `<p class="wait">Сейчас ход ${esc(sideName(G, nextSide))}…</p>`
        : ""
    }
  </section>`;
}

function drawTools() {
  return `<div class="tools">
    ${DRAW_COLORS.map((c) => `<button class="swatch ${S.pen.c === c ? "on" : ""}" style="--sw:${c}" data-do="pen" data-c="${c}" aria-label="Цвет"></button>`).join("")}
    <span class="sep"></span>
    ${DRAW_WIDTHS.map((w) => `<button class="width ${S.pen.w === w ? "on" : ""}" data-do="pen" data-w="${w}" aria-label="Толщина ${w}"><i style="--w:${Math.max(3, w / 2)}px"></i></button>`).join("")}
    <span class="sep"></span>
    <button class="quiet" data-do="undo" title="Отменить">↶</button>
    <button class="quiet" data-do="clear" title="Очистить">🗑️</button>
  </div>`;
}
function emojiTools() {
  return `<div class="emoji-pal">${EMOJI.map((e) => `<button data-do="emoji" data-e="${e}">${e}</button>`).join("")}</div><div class="tools"><button class="btn sm" data-do="emojiBack">⌫ Убрать последний</button></div>`;
}

function renderGame(d) {
  const G = d.game;
  window.dispatchEvent(new CustomEvent("lc:game", { detail: { game: "obyasnyalovo", key: d.room, you: d.you, view: G } }));
  // Звуки и смена хода
  const turnKey = `${G.round}:${G.turn}:${G.phase}`;
  if (turnKey !== S.lastTurnKey) {
    if (G.phase === "ready" && G.explainer === d.you) sndTurn();
    if (G.phase === "result" && S.lastPhase === "explain") sndEnd();
    if (G.phase === "explain") S.pending = [];
    S.lastTurnKey = turnKey;
    S.lastPhase = G.phase;
  }
  const okCount = G.words.filter((w) => w.ok).length;
  if (G.phase === "explain" && okCount > S.lastOk) sndOk();
  S.lastOk = G.phase === "explain" ? okCount : 0;
  paint(
    header(`Комната ${esc(d.room)}`, true) +
      `<main class="game">
      ${sidesHtml(G, d.you)}
      ${boardHtml(G)}
      ${stageHtml(G, d.you)}
    </main>`,
  );
  if (G.phase === "over") showResult(d);
  else closeDialog("result");
}

let resultShown = null;
function showResult(d) {
  const G = d.game;
  const key = d.room + ":" + d.rev;
  if (dlg.open && dlg.dataset.kind === "result") return;
  if (resultShown === `${d.room}:${G.round}:${G.winner}`) return;
  resultShown = `${d.room}:${G.round}:${G.winner}`;
  const order = G.sides.map((s, i) => [s, i]).sort((a, b) => b[0].pos - a[0].pos);
  const isHost = d.you === d.host;
  const title = G.winner == null ? "Партия окончена" : `🏁 ${esc(sideName(G, G.winner))} — ${G.mode === "teams" ? "победители" : "победитель"}!`;
  openDialog(
    "result",
    `<h2>${title}</h2><ol class="finish">${order.map(([s, i]) => `<li class="${i === G.winner ? "win" : ""}" style="--sc:${s.color}"><i class="dot"></i><span class="grow">${esc(s.name)}</span><b>${s.pos}/${G.finish}</b></li>`).join("")}</ol>
    <div class="dialog-actions">${isHost ? `<button class="btn primary" data-do="again">Ещё партия</button><button class="btn" data-do="toLobby">В комнату</button>` : `<p class="muted">Ждём, пока хозяин начнёт новую партию…</p>`}<button class="btn" data-do="closeDialog">Посмотреть поле</button></div>`,
  );
  void key;
}

// Таймер тикает без полной перерисовки.
setInterval(() => {
  const G = S.data?.game;
  if (!G || G.phase !== "explain") return;
  const left = Math.max(0, G.turnEnd - nowServer());
  const t = $("#timerText"), b = $("#timerBar");
  if (t) t.textContent = Math.ceil(left / 1000);
  if (b) b.style.width = ((left / (G.seconds * 1000)) * 100).toFixed(1) + "%";
  $(".timer")?.classList.toggle("hot", left < 10000);
}, 250);

// ---------- Рисование ----------
function afterPaint() {
  const svg = $("#canvas.edit");
  if (!svg) return;
  const pt = (e) => {
    const r = svg.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.height) * 1000)];
  };
  const live = $("#live", svg);
  const drawLive = () => {
    live.innerHTML = strokesSvg([{ c: S.pen.c, w: S.pen.w, p: S.drawing }]);
  };
  svg.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    svg.setPointerCapture(e.pointerId);
    S.drawing = pt(e);
    drawLive();
  });
  svg.addEventListener("pointermove", (e) => {
    if (!S.drawing) return;
    const [x, y] = pt(e);
    const n = S.drawing.length;
    if (Math.hypot(x - S.drawing[n - 2], y - S.drawing[n - 1]) < 6) return;
    if (n >= 1990) return;
    S.drawing.push(x, y);
    drawLive();
  });
  const finish = () => {
    if (!S.drawing) return;
    const s = { c: S.pen.c, w: S.pen.w, p: S.drawing };
    S.drawing = null;
    S.pending.push(s);
    sendStroke(s);
    render();
  };
  svg.addEventListener("pointerup", finish);
  svg.addEventListener("pointercancel", finish);
}
async function sendStroke(s) {
  try {
    const d = await api({ action: "stroke", s });
    S.pending = S.pending.filter((x) => x !== s);
    applyData(d);
  } catch (e) {
    S.pending = S.pending.filter((x) => x !== s);
    toast(e.message);
    render();
  }
}

// ---------- Окна ----------
function showRules() {
  openDialog(
    "rules",
    `<h2>Как играть в «${TITLE}»</h2>
    <div class="rules">
      <p><b>Суть.</b> Объясняй слова так, чтобы тебя поняли, — и угадывай, что объясняют другие. Поле — дорожка из ${FINISH} клеток. Кто первым дойдёт до финиша, тот и победил.</p>
      <p><b>Ход.</b> У объясняющего минута (можно поменять в настройках). Он видит слово и объясняет его способом, который указан на клетке, где стоит его фишка. Угадали — сразу следующее слово.</p>
      <p><b>Очки.</b> Каждое угаданное слово — +1 клетка, каждый пропуск — −1. В игре «каждый за себя» клетку получает и объясняющий, и тот, кто угадал первым.</p>
      <p><b>Как угадывать.</b> Пишите ответ в поле внизу — игра сама проверит (опечатки и другие окончания прощаются). Если угадали голосом в звонке — объясняющий жмёт «Угадали».</p>
      <p><b>Командами.</b> Объясняют по очереди внутри команды, угадывают только свои. Соперники видят слово и следят за честностью.</p>
      <ul class="mlist">${Object.values(METHODS).map((m) => `<li><span>${m.icon}</span><span><b>${m.name}.</b> ${m.text}</span></li>`).join("")}</ul>
      <p class="muted">Если звонка нет — выберите в настройках «только на экране», и клетки «Словами» и «Жестами» станут подсказками и эмодзи.</p>
    </div>
    <div class="dialog-actions"><button class="btn primary" data-do="closeDialog">Понятно</button></div>`,
  );
}
function showSettings() {
  openDialog(
    "settings",
    `<h2>Настройки</h2>
    <label class="check"><input type="checkbox" id="setSound" ${settings.sound ? "checked" : ""} /><span><b>Звуки</b><br><small class="muted">Сигнал вашего хода, угаданного слова и конца минуты.</small></span></label>
    <div class="dialog-actions"><button class="btn primary" data-do="closeDialog">Готово</button></div>`,
  );
}

// ---------- Сеть ----------
async function api(body, query = "") {
  const url = API + (S.room ? `?room=${encodeURIComponent(S.room)}${query}` : "");
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(S.key ? { Authorization: "Bearer " + S.key } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let data;
  try {
    data = await res.json();
  } catch {
    throw Object.assign(Error("Сервер игры не отвечает"), { status: res.status });
  }
  if (!res.ok) throw Object.assign(Error(data.error || "Ошибка"), { status: res.status });
  return data;
}
function applyData(d) {
  if (!d || d.same) return;
  if (S.data && S.data.room === d.room && d.rev < S.data.rev) return;
  S.data = d;
  S.skew = d.now - Date.now();
  if (S.key && !d.you) {
    store.del("key:" + S.room);
    S.key = null;
    S.data = null;
    S.peek = d;
    toast("Вас нет в этой комнате — войдите заново");
    S.screen = "join";
  }
  const mine = d.seats?.find((s) => s.id === d.you);
  if (mine?.avatar) {
    S.avatar = mine.avatar;
    store.set("avatar", S.avatar);
  }
  render();
}
let pollTimer, pollFails = 0;
const stopPolling = () => clearTimeout(pollTimer);
async function poll() {
  clearTimeout(pollTimer);
  if (S.screen !== "online" || !S.room) return;
  const room = S.room;
  try {
    const d = await api(null, S.data ? `&since=${S.data.rev}` : "");
    if (room !== S.room) return;
    pollFails = 0;
    applyData(d);
  } catch (e) {
    if (e.status === 404) {
      toast("Комната не найдена — возможно, она устарела");
      store.del("key:" + room);
      return goHome();
    }
    if (++pollFails === 3) toast("Нет связи с сервером, пробуем ещё…");
  }
  const fast = S.data?.game?.phase === "explain" ? 450 : 1000;
  if (S.screen === "online") pollTimer = setTimeout(poll, document.hidden ? 4000 : fast);
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && S.screen === "online") poll();
});
async function openJoin(code) {
  S.room = code;
  S.key = null;
  S.peek = null;
  S.screen = "join";
  render();
  try {
    S.peek = await api();
    if (S.screen === "join" && S.room === code) render();
  } catch (e) {
    if (e.status === 404) {
      toast("Комната не найдена — проверьте код");
      goHome();
    }
  }
}
function enterRoom(code, key, data) {
  S.room = code;
  S.key = key;
  store.set("key:" + code, key);
  S.screen = "online";
  history.replaceState(null, "", `${location.pathname}?room=${code}`);
  if (data) applyData(data);
  else render();
  poll();
}
function readName() {
  const input = $("#nameInput");
  if (input) {
    S.name = input.value.trim().slice(0, 20);
    store.set("name", S.name);
  }
  if (!S.name) {
    toast("Введите имя");
    input?.focus();
    return false;
  }
  return true;
}
function goHome() {
  stopPolling();
  S.screen = "home";
  S.room = null;
  S.key = null;
  S.data = null;
  S.peek = null;
  history.replaceState(null, "", location.pathname);
  closeDialog();
  render();
}
async function doAction(action, payload = {}) {
  if (S.busy) return;
  S.busy = true;
  try {
    applyData(await api({ action, ...payload }));
  } catch (e) {
    toast(e.message);
    render();
  } finally {
    S.busy = false;
  }
}
function setAvatar(patch) {
  S.avatar = { ...S.avatar, ...patch };
  store.set("avatar", S.avatar);
  if (S.screen === "online" && S.data && !S.data.game) doAction("avatar", { avatar: S.avatar });
  else render();
}
async function sendText(inputId, action) {
  const input = $("#" + inputId);
  const text = input?.value.trim();
  if (!text) return;
  input.value = "";
  S.chatJump = true;
  try {
    applyData(await api({ action, text }));
  } catch (e) {
    toast(e.message);
    if (action === "hint") input.value = text;
  }
  $("#" + inputId)?.focus();
}

const handlers = {
  home: () => {
    if (S.screen === "online" && S.data && !confirm("Выйти в меню? Вы останетесь в комнате и сможете вернуться по ссылке.")) return;
    goHome();
  },
  rules: showRules,
  settings: showSettings,
  closeDialog: () => closeDialog(),
  avChar: (b) => setAvatar({ ch: Number(b.dataset.i) }),
  avColor: (b) => setAvatar({ color: Number(b.dataset.i) }),
  create: async () => {
    if (!readName()) return;
    try {
      S.room = null;
      S.key = null;
      const d = await api({ action: "create", name: S.name, avatar: S.avatar });
      enterRoom(d.room, d.key, d);
    } catch (e) {
      toast(e.message);
    }
  },
  joinCode: () => {
    const code = $("#codeInput").value.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) return toast("Код комнаты — 6 символов");
    readName();
    const key = store.get("key:" + code);
    if (key) return enterRoom(code, key, null);
    openJoin(code);
  },
  joinRoom: async () => {
    if (!readName()) return;
    try {
      S.key = null;
      const d = await api({ action: "join", name: S.name, avatar: S.avatar });
      enterRoom(d.room, d.key, d);
    } catch (e) {
      toast(e.message);
      if (e.status === 404) goHome();
    }
  },
  copy: async () => {
    const link = $("#linkInput").value;
    try {
      await navigator.clipboard.writeText(link);
      toast("Ссылка скопирована");
    } catch {
      $("#linkInput").select();
      toast("Скопируйте ссылку вручную");
    }
  },
  opt: (b) => {
    const k = b.dataset.k;
    let v = b.dataset.v;
    if (k === "call") v = v === "true";
    else if (k === "level" || k === "seconds") v = Number(v);
    doAction("opts", { opts: { [k]: v } });
  },
  side: (b) => doAction("side", { side: Number(b.dataset.side), id: b.dataset.id }),
  kick: (b) => doAction("kick", { id: b.dataset.id }),
  start: () => doAction("start"),
  again: () => {
    closeDialog();
    resultShown = null;
    doAction("again");
  },
  toLobby: () => {
    closeDialog();
    resultShown = null;
    doAction("lobby");
  },
  leave: async () => {
    if (!confirm("Выйти из комнаты?")) return;
    try {
      await api({ action: "leave" });
    } catch {}
    store.del("key:" + S.room);
    goHome();
  },
  go: () => doAction("go"),
  got: (b) => doAction("got", { by: b.dataset.by }),
  skip: () => doAction("skip"),
  next: () => doAction("next"),
  guess: () => sendText("guessInput", "guess"),
  hint: () => sendText("hintInput", "hint"),
  emoji: (b) => doAction("emoji", { e: b.dataset.e }),
  emojiBack: () => doAction("emojiBack"),
  pen: (b) => {
    if (b.dataset.c) S.pen.c = b.dataset.c;
    if (b.dataset.w) S.pen.w = Number(b.dataset.w);
    render();
  },
  undo: () => doAction("undo"),
  clear: () => {
    if (confirm("Стереть весь рисунок?")) doAction("clear");
  },
};

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-do]");
  if (!b || b.disabled) return;
  handlers[b.dataset.do]?.(b, e);
});
document.addEventListener("change", (e) => {
  if (e.target.id === "setSound") {
    settings.sound = e.target.checked;
    store.set("settings", settings);
    if (settings.sound) sndTurn();
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "nameInput") store.set("name", (S.name = e.target.value.trim().slice(0, 20)));
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  if (e.target.id === "codeInput") handlers.joinCode();
  else if (e.target.id === "nameInput" && S.screen === "join") handlers.joinRoom();
  else if (e.target.id === "guessInput") handlers.guess();
  else if (e.target.id === "hintInput") handlers.hint();
});
addEventListener("lc:faces", () => render());

// ---------- Старт ----------
const code = new URLSearchParams(location.search).get("room")?.toUpperCase();
if (code && /^[A-Z0-9]{6}$/.test(code)) {
  const key = store.get("key:" + code);
  if (key) enterRoom(code, key, null);
  else openJoin(code);
} else render();
void MAX_SIDES;
