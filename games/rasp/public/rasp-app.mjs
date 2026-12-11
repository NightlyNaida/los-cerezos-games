// «Распиздяй» — интерфейс. Игра с ботами считается прямо в браузере,
// онлайн-игра — на сервере (/api/rasp), браузер раз в секунду спрашивает новое состояние.
import {
  newGame, act, botAction, view, freeAvatar, validAvatar, beats, closeTimeout, CLOSE_GRACE, CLOSE_WARN,
  MAX_PLAYERS, SUIT_NAMES, SUIT_SYMBOLS, SUITS, AVATAR_COLORS,
} from "./rasp-game.mjs";
import { cardHtml, backHtml, suitSvg, avatarHtml, CHARACTERS } from "./rasp-art.mjs";

const API = "/api/rasp";
const TITLE = "Распиздяй";
const PRACTICE_BOTS = ["Сиплый", "Хмурый", "Профессор", "Бублик", "Шнырь"];

const $ = (sel, root = document) => root.querySelector(sel);
const app = $("#app");
const dlg = $("#dlg");

const store = {
  get(k) {
    try { return JSON.parse(localStorage.getItem("rasp:" + k)); } catch { return null; }
  },
  set(k, v) {
    try { localStorage.setItem("rasp:" + k, JSON.stringify(v)); } catch {}
  },
  del(k) {
    try { localStorage.removeItem("rasp:" + k); } catch {}
  },
};

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function plural(n, one, few, many) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
const cardsWord = (n) => `${n} ${plural(n, "карта", "карты", "карт")}`;
const timesWord = (n) => `${n} ${plural(n, "раз", "раза", "раз")}`;

// ---------- Настройки ----------
const settings = { hints: true, sort: "suit", sound: true, ...(store.get("settings") || {}) };
const saveSettings = () => store.set("settings", settings);

let audioCtx = null;
function chime() {
  if (!settings.sound) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audioCtx.currentTime;
    // Два глухих «стука по решётке».
    [196, 147].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      const t = t0 + i * 0.14;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  } catch {}
}

const S = {
  screen: "home", // home | join | online | practice
  name: store.get("name") || "",
  avatar: validAvatar(store.get("avatar")) ? store.get("avatar") : freeAvatar([]),
  room: null,
  key: null,
  data: null,
  peek: null,
  skew: 0,
  practice: null, // { g, bots, tally, dealer }
  busy: false,
  prevKey: null,
  prevAct: null,
  rects: null,
  resultShown: null,
  myTurnKey: null,
  myTurnStart: 0,
  autoKeep: null,
};

// ---------- Значки шапки ----------
const ICON = {
  theme: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M10.3 3h3.4l.5 2.4 1.9.8 2-1.4 2.4 2.4-1.4 2 .8 1.9 2.4.5v3.4l-2.4.5-.8 1.9 1.4 2-2.4 2.4-2-1.4-1.9.8-.5 2.4h-3.4l-.5-2.4-1.9-.8-2 1.4-2.4-2.4 1.4-2-.8-1.9L3 13.7v-3.4l2.4-.5.8-1.9-1.4-2 2.4-2.4 2 1.4 1.9-.8z"/><circle cx="12" cy="12" r="3"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 5.5q4.5-2 9 1 4.5-3 9-1v13q-4.5-2-9 1-4.5-3-9-1z"/><path d="M12 6.5v13"/></svg>',
  exit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4H5v16h9M10 12h10M16.5 8.5 20 12l-3.5 3.5"/></svg>',
  bars: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="1"/><path d="M8.5 3v18M15.5 3v18M3 12h18"/></svg>',
};

function hbtn(action, label, icon, title = label) {
  return `<button class="quiet hb" data-do="${action}" title="${title}" aria-label="${label}">${icon}<span class="lbl">${label}</span></button>`;
}
function header(tag = "", exit = "", inGame = false) {
  return `<header class="bar"><div class="bar-in">
    <span data-platform-nav="rasp"></span>
    <button class="brand" data-do="home" title="Главное меню"><span class="mark">${ICON.bars}</span><span class="brand-text">${TITLE}</span></button>
    ${tag ? `<span class="tag">${tag}</span>` : ""}
    <span class="grow"></span>
    ${exit}
    ${hbtn("settings", "Настройки", ICON.gear)}
    ${inGame ? hbtn("history", "Ходы", ICON.list, "Кто как походил") : ""}
    ${hbtn("rules", "Правила", ICON.book)}
    <button class="quiet icon" id="themeToggle" title="День или ночь в камере" aria-label="Сменить тему">${ICON.theme}</button>
  </div></header>`;
}

// Своя аватарка из профиля платформы (если есть — выбирать персонажа не нужно).
const profileFace = () => {
  try {
    return localStorage.getItem("msc:profile-avatar");
  } catch {
    return null;
  }
};
function avatarPicker(sel, taken = []) {
  const usedCh = new Set(taken.map((a) => a?.ch));
  const usedCol = new Set(taken.map((a) => a?.color));
  if (profileFace()) {
    return `<div class="picker">
      <p class="muted" style="margin:0 0 0.35rem">Вместо наколки за столом будет твоя аватарка из профиля. Цвет можно сменить, чтобы уступить друзьям:</p>
      <div class="pick-label">Цвет</div>
      <div class="pick-colors">${AVATAR_COLORS.map(
        (c, i) => `<button class="pick-col ${sel.color === i ? "on" : ""}" style="--ac:${c.hex}" data-do="avColor" data-i="${i}" ${usedCol.has(i) ? "disabled" : ""}
          title="${c.name}${usedCol.has(i) ? " · занято" : ""}" aria-label="${c.name}" aria-pressed="${sel.color === i}"></button>`,
      ).join("")}</div>
    </div>`;
  }
  return `<div class="picker">
    <div class="pick-label">Наколка</div>
    <div class="pick-chars">${CHARACTERS.map(
      (c, i) => `<button class="pick-ch ${sel.ch === i ? "on" : ""}" data-do="avChar" data-i="${i}" ${usedCh.has(i) ? "disabled" : ""}
        title="${c.name}${usedCh.has(i) ? " · занято" : ""}" aria-pressed="${sel.ch === i}">${avatarHtml({ ch: i, color: sel.color })}<small>${c.name}</small></button>`,
    ).join("")}</div>
    <div class="pick-label">Цвет</div>
    <div class="pick-colors">${AVATAR_COLORS.map(
      (c, i) => `<button class="pick-col ${sel.color === i ? "on" : ""}" style="--ac:${c.hex}" data-do="avColor" data-i="${i}" ${usedCol.has(i) ? "disabled" : ""}
        title="${c.name}${usedCol.has(i) ? " · занято" : ""}" aria-label="${c.name}" aria-pressed="${sel.color === i}"></button>`,
    ).join("")}</div>
  </div>`;
}

// ---------- Экраны ----------
function render() {
  document.title = TITLE;
  if (S.screen === "home") return renderHome();
  if (S.screen === "join") return renderJoin();
  if (S.screen === "practice") return renderTable(practiceCtx());
  if (S.screen === "online") {
    const d = S.data;
    if (!d) {
      app.innerHTML = header(`Хата ${esc(S.room)}`) + `<main class="center-msg"><p>Заходим в хату…</p></main>`;
      return;
    }
    if (!d.game) return renderLobby(d);
    return renderTable(onlineCtx(d));
  }
}

function modeOptions(selected) {
  return [
    ["hints", "С подсказками"],
    ["hard", "Без подсказок — косяк, и скинутся по хуевой"],
  ]
    .map(([v, t]) => `<option value="${v}" ${v === selected ? "selected" : ""}>${t}</option>`)
    .join("");
}

function renderHome() {
  closeDialog("result");
  const saved = store.get("practice");
  const canResume = saved?.g && saved.g.phase !== "over";
  const demo = [
    { id: -1, s: "H", r: 14 },
    { id: -2, s: "S", r: 6 },
    { id: -3, s: "D", r: 12 },
    { id: -4, s: "C", r: 9 },
  ];
  app.innerHTML =
    header() +
    `<main class="home">
      <section class="hero">
        <div class="hero-text">
          <h1>${TITLE}</h1>
          <p>Дворовая карточная игра для 2–6 человек. Сначала тянете карты из колоды и подкидываете соперникам,
          потом бьётесь, как в «Дураке». Кто первым скинул все карты — свободен. <b>Последний с картами — Распиздяй.</b></p>
        </div>
        <div class="hero-cards">${demo.map((c, i) => `<div class="hc" style="--i:${i}">${cardHtml(c)}</div>`).join("")}</div>
      </section>
      <section class="panel me-setup">
        <label class="field name-field">Погоняло
          <input id="nameInput" maxlength="20" autocomplete="nickname" placeholder="Как тебя звать?" value="${esc(S.name)}" />
        </label>
        ${avatarPicker(S.avatar)}
      </section>
      <div class="modes">
        <section class="panel">
          <h2>С корешами онлайн</h2>
          <p class="muted">Создай хату и скинь ссылку. Пустые шконки можно занять ботами.</p>
          <button class="btn primary" data-do="create">Создать хату</button>
          <div class="join-row">
            <input id="codeInput" maxlength="6" placeholder="Код хаты" autocapitalize="characters" spellcheck="false" />
            <button class="btn" data-do="joinCode">Войти</button>
          </div>
        </section>
        <section class="panel">
          <h2>С ботами</h2>
          <p class="muted">Играется прямо в браузере, без интернета.</p>
          <label class="field">Ботов
            <select id="botsSel">${Array.from({ length: MAX_PLAYERS - 1 }, (_, i) => i + 1).map((n) => `<option ${n === 2 ? "selected" : ""}>${n}</option>`).join("")}</select>
          </label>
          <label class="field">Режим
            <select id="modeSel">${modeOptions(store.get("mode") || "hints")}</select>
          </label>
          <button class="btn primary" data-do="practice">Играть с ботами</button>
          ${canResume ? `<button class="btn" data-do="resume">Продолжить партию</button>` : ""}
        </section>
      </div>
    </main>`;
}

function renderJoin() {
  const taken = (S.peek?.seats || []).map((s) => s.avatar);
  if (taken.some((a) => a?.ch === S.avatar.ch || a?.color === S.avatar.color)) S.avatar = freeAvatar(taken, S.avatar);
  app.innerHTML =
    header(`Хата ${esc(S.room)}`) +
    `<main class="home narrow">
      <section class="panel me-setup">
        <h2>Вход в хату <code>${esc(S.room)}</code></h2>
        ${S.peek?.game ? `<p class="wait">В хате уже идёт партия — войти можно, когда смотрящий вернётся в хату.</p>` : ""}
        <label class="field">Погоняло
          <input id="nameInput" maxlength="20" autocomplete="nickname" placeholder="Как тебя звать?" value="${esc(S.name)}" />
        </label>
        ${avatarPicker(S.avatar, taken)}
        <button class="btn primary" data-do="joinRoom">Зайти в хату</button>
        <button class="btn" data-do="home">В главное меню</button>
      </section>
    </main>`;
  $("#nameInput").focus();
}

function tallyLine(tally, id) {
  const n = tally?.[id] || 0;
  return n ? ` <em class="tally">распиздяй ${timesWord(n)}</em>` : "";
}

function renderLobby(d) {
  closeDialog("result");
  const isHost = d.you === d.host;
  const link = `${location.origin}${location.pathname}?room=${d.room}`;
  const mine = d.seats.find((s) => s.id === d.you);
  const taken = d.seats.filter((s) => s.id !== d.you).map((s) => s.avatar);
  app.innerHTML =
    header(`Хата ${esc(d.room)}`) +
    `<main class="home lobby-grid">
      <section class="panel lobby">
        <h2>Хата <code class="code">${esc(d.room)}</code></h2>
        <p class="muted">Скинь корешам ссылку — зайдут, назвав погоняло.</p>
        <div class="join-row"><input readonly id="linkInput" value="${esc(link)}" /><button class="btn" data-do="copy">Копировать</button></div>
        <h3>Шконки ${d.seats.length}/${MAX_PLAYERS}</h3>
        <ul class="seats">${d.seats
          .map(
            (s) => `<li>${avatarHtml(s.avatar)}
              <span class="grow">${esc(s.name)}${s.bot ? " <em>· бот</em>" : ""}${s.id === d.you ? " <em>(ты)</em>" : ""}${s.id === d.host ? " <em>· смотрящий</em>" : ""}${tallyLine(d.tally, s.id)}</span>
              ${isHost && s.id !== d.host ? `<button class="quiet" data-do="kick" data-id="${s.id}">Выгнать</button>` : ""}</li>`,
          )
          .join("")}</ul>
        ${
          isHost
            ? `<label class="field">Режим<select id="roomMode">${modeOptions(d.mode)}</select></label>
              <button class="btn" data-do="addBot" ${d.seats.length >= MAX_PLAYERS ? "disabled" : ""}>+ Подсадить бота</button>
              <button class="btn primary" data-do="start" ${d.seats.length < 2 ? "disabled" : ""}>Раздавать</button>
              ${d.seats.length < 2 ? `<p class="muted">Нужно минимум двое: позови кореша или подсади бота.</p>` : ""}`
            : `<p class="wait">Ждём, пока смотрящий начнёт раздачу… Режим: ${d.mode === "hard" ? "без подсказок (за косяк скидываются по хуевой)" : "с подсказками"}.</p>`
        }
        <button class="btn" data-do="leave">Выйти из хаты</button>
      </section>
      ${mine ? `<section class="panel"><h2>Твоя наколка</h2><p class="muted">У каждого своя — занятые недоступны.</p>${avatarPicker(mine.avatar || S.avatar, taken)}</section>` : ""}
    </main>`;
}

// Пришли личные аватарки игроков из профиля платформы — перерисовать.
addEventListener("lc:faces", () => render());

function practiceCtx() {
  return { G: view(S.practice.g, "me"), you: "me", host: "me", online: false, key: "practice", tag: "С ботами", tally: S.practice.tally || {} };
}
function onlineCtx(d) {
  return { G: d.game, you: d.you, host: d.host, online: true, key: d.room, tag: `Хата ${esc(d.room)}`, turnMs: d.turnMs, tally: d.tally || {} };
}

function seatOrder(G, you) {
  const i = G.players.findIndex((p) => p.id === you);
  if (i < 0) return G.players;
  return [...G.players.slice(i + 1), ...G.players.slice(0, i)];
}

function sortHand(hand, trump) {
  const suitOrder = (s) => (s === trump ? 9 : SUITS.indexOf(s));
  return [...hand].sort((a, b) =>
    settings.sort === "rank" ? a.r - b.r || suitOrder(a.s) - suitOrder(b.s) : suitOrder(a.s) - suitOrder(b.s) || a.r - b.r,
  );
}

const placeWord = (n) => `${n}-е место`;

// Когда начался мой ход — для звука, вспышки и заголовка вкладки.
// ---------- Полёт карт ----------
// Перед перерисовкой запоминаем, где лежала каждая карта; после — показываем, куда она переехала.
const FLY_MS = 620;
function snapshotTable(you) {
  const rect = (el) => el?.getBoundingClientRect() || null;
  const snap = { rects: {}, html: {}, seats: {}, table: [], deck: rect($("#app .deck")) };
  document.querySelectorAll("#app [data-cid]").forEach((el) => {
    snap.rects[el.dataset.cid] = el.getBoundingClientRect();
    snap.html[el.dataset.cid] = el.outerHTML;
  });
  document.querySelectorAll("#app [data-seat]").forEach((el) => (snap.seats[el.dataset.seat] = rect(el.querySelector(".ava") || el)));
  snap.seats[you] = rect($("#app .me .ava")) || rect($("#app .me"));
  document.querySelectorAll("#app .table-cards .card[data-cid]").forEach((el) => snap.table.push({ rect: el.getBoundingClientRect(), html: el.outerHTML }));
  return snap;
}

// Копия карты, летящая поверх стола (когда в месте назначения карту не видно — например, в руку бота).
function flyGhost(html, from, to, delay = 0) {
  if (!from || !to) return;
  const wrap = document.createElement("div");
  wrap.className = "flyer";
  wrap.innerHTML = html;
  const card = wrap.firstElementChild;
  if (!card) return;
  card.classList.remove("ok", "catchable", "top", "drawn");
  card.style.setProperty("--w", `${from.width}px`);
  card.removeAttribute("data-cid");
  card.removeAttribute("data-do");
  wrap.style.cssText = `position:fixed;left:${from.left}px;top:${from.top}px;z-index:35;pointer-events:none`;
  document.body.append(wrap);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const sc = Math.max(0.25, Math.min(1.2, to.width / from.width));
  wrap
    .animate(
      [{ transform: "none", opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(${sc}) rotate(10deg)`, opacity: 0.85 }],
      { duration: FLY_MS, delay, easing: "cubic-bezier(.3,.7,.3,1)", fill: "both" },
    )
    .finished.then(() => wrap.remove(), () => wrap.remove());
}

function animateMove(mv, old, you) {
  if (!old) return;
  // Круг закрыт — карты со стола улетают в биту.
  if (mv.kind === "close") {
    const bita = $("#app .bita")?.getBoundingClientRect();
    old.table.forEach((t, i) => flyGhost(t.html, t.rect, bita, i * 70));
    return;
  }
  if (mv.card == null) return;
  let from = old.rects[mv.card] || null;
  if (mv.kind === "draw") from = old.deck || from;
  if (!from) from = old.seats[mv.by] || null; // карта была в скрытой руке
  if (!from) return;
  const el = $(`#app [data-cid="${mv.card}"]`);
  if (el) {
    // Карта видна в новом месте — сама «прилетает» туда из старого.
    const to = el.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    if (Math.abs(dx) + Math.abs(dy) < 4) return;
    const sc = Math.max(0.25, Math.min(2.5, from.width / (to.width || 1)));
    el.style.position ||= "relative";
    el.style.zIndex = "20";
    el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${sc}) rotate(-10deg)` }, { transform: "none" }], {
      duration: FLY_MS,
      easing: "cubic-bezier(.3,.7,.3,1)",
    }).finished.then(() => (el.style.zIndex = ""), () => {});
    return;
  }
  // Карту в новом месте не видно (ушла в руку соперника) — летит её копия к его месту за столом.
  const receiver = mv.kind === "take" ? mv.by : mv.to || mv.by;
  const html = old.html[mv.card] || backHtml("lg");
  flyGhost(html, from, old.seats[receiver] || $(`#app [data-seat="${receiver}"] .ava`)?.getBoundingClientRect());
}

// Звук старта партии (файл sounds/start.mp3). Играет один раз на новую партию и только при включённом звуке;
// если файла нет — просто тишина.
let startAudio = null;
function playStartSound(G) {
  if (!G.startedAt || S.lastStart === G.startedAt) return;
  const fresh = Date.now() + S.skew - G.startedAt < 8000; // старую партию после перезагрузки не озвучиваем
  S.lastStart = G.startedAt;
  if (!fresh || !settings.sound) return;
  try {
    startAudio ||= new Audio("sounds/start.mp3");
    startAudio.currentTime = 0;
    startAudio.play().catch(() => {});
  } catch {}
}

// Звук, когда кого-то поймали на неправильной карте (файл sounds/catch.mp3).
let catchAudio = null;
function playCatchSound(G, ctxKey) {
  const l = G.last;
  if (!l) return;
  const key = `${ctxKey}:${G.startedAt}:${l.n}`;
  if (S.lastCatch === key) return;
  // Любое «Заметил!» (и поймал, и обвинил зря) и вскрытые косяки раздачи.
  const isBust = l.kind === "catch" || l.kind === "busted";
  if (!isBust) return;
  S.lastCatch = key;
  if (!settings.sound || S.prevAct === l.n) return; // после перезагрузки страницы не повторяем
  try {
    catchAudio ||= new Audio("sounds/catch.mp3");
    catchAudio.currentTime = 0;
    catchAudio.play().catch(() => {});
  } catch {}
}

// Звук конца партии (файл sounds/over.mp3) — один раз, когда партия закончилась у тебя на глазах.
let overAudio = null;
function playOverSound(G, ctxKey) {
  const key = `${ctxKey}:${G.startedAt}`;
  if (G.phase !== "over" || S.lastOver === key) return;
  S.lastOver = key;
  if (!settings.sound) return;
  try {
    overAudio ||= new Audio("sounds/over.mp3");
    overAudio.currentTime = 0;
    overAudio.play().catch(() => {});
  } catch {}
}

// Звеним и мигаем, только когда ход перешёл ко мне (в наборе ход длится, пока подкидываешь).
function trackMyTurn(ctx, myTurn) {
  const key = `${ctx.key}`;
  if (myTurn && !(S.wasMyTurn && S.myTurnKey === key)) {
    S.myTurnStart = Date.now();
    chime();
  }
  S.wasMyTurn = myTurn;
  S.myTurnKey = key;
  document.title = myTurn ? `🃏 Твой ход! · ${TITLE}` : TITLE;
  return myTurn ? Date.now() - (S.myTurnStart || 0) : null;
}

function renderTable(ctx) {
  window.dispatchEvent(new CustomEvent("lc:game", { detail: { game: "rasp", key: ctx.key, you: ctx.you, view: ctx.G } })); // достижения и аватарки платформы
  const { G, you } = ctx;
  const me = G.players.find((p) => p.id === you);
  const current = G.players.find((p) => p.id === G.turn);
  const over = G.phase === "over";
  // Пока стопку не закрыли, ходить никто не может.
  const myTurn = !over && G.turn === you && me?.out == null && !G.closing;
  // Обновлять экран раз в секунду, пока идёт закрытие круга, — чтобы появился и тикал отсчёт.
  clearTimeout(S.closeTimer);
  if (G.closing) {
    const nowS = Date.now() + S.skew;
    const next = nowS < G.closing.warnAt ? G.closing.warnAt - nowS + 30 : 1000 - ((nowS - G.closing.warnAt) % 1000) + 30;
    if (nowS < G.closing.deadline + 2000) S.closeTimer = setTimeout(() => currentView() && render(), next);
  }
  // Подсказки зависят от режима партии, а не от личной настройки — правила у всех одни.
  const hints = G.mode !== "hard";
  const penalty = G.phase === "penalty";
  const draw = G.phase === "draw";
  const fight = G.phase === "fight";
  const top = G.closing ? null : G.table[G.table.length - 1]?.card;

  // Запоминаем, где были карты, — чтобы анимировать их перелёт.
  const sameGame = S.prevKey === ctx.key;
  const moved = sameGame && G.last && S.prevAct !== G.last.n ? G.last : null;
  const old = moved ? snapshotTable(you) : null;

  playStartSound(G);
  // Только если стол уже был открыт — не при входе в уже закончившуюся или идущую партию.
  if (S.prevKey === ctx.key) {
    playCatchSound(G, ctx.key);
    playOverSound(G, ctx.key);
  } else if (G.phase === "over") S.lastOver = `${ctx.key}:${G.startedAt}`;
  const turnAge = trackMyTurn(ctx, myTurn);
  const fx = turnAge != null && turnAge < 3000 ? `style="animation-delay:-${turnAge}ms"` : "";

  const opps = seatOrder(G, you).filter((p) => p.id !== you);
  const canTarget = myTurn && draw && !!G.drawn;
  // Перекладывание своей верхней карты сопернику — до того, как тянешь из колоды.
  const canShift = myTurn && draw && !G.drawn;
  if (!canShift || (G.players.find((p) => p.id === you)?.pileCount ?? 0) < 2) S.shiftSel = false;
  const shifting = canShift && S.shiftSel;
  const seatHtml = (p) => {
    const target = (canTarget && p.canPlace) || (shifting && p.canShift);
    const pickable = canTarget || shifting;
    const status =
      p.out != null
        ? `<span class="out-badge ${p.id === G.loser ? "loser" : ""}">${p.id === G.loser ? "Распиздяй" : `Свободен · ${placeWord(p.out)}`}</span>`
        : "";
    let cards = "";
    if (draw) {
      cards = `<div class="pile-mini">${p.pileTop ? cardHtml(p.pileTop, { cls: "sm" }) : ""}<span class="cnt">${p.pileCount}</span></div>`;
    } else {
      const n = Math.min(p.handCount, 10);
      cards = `<div class="fan">${Array.from({ length: n }, () => backHtml("xs")).join("")}${p.handCount > n ? `<span class="more">+${p.handCount - n}</span>` : ""}</div>`;
    }
    return `<div class="seat ${p.id === G.turn && !over ? "turn" : ""} ${target && hints ? "target" : ""} ${pickable ? "pickable" : ""} ${p.out != null ? "is-out" : ""}"
      data-seat="${p.id}" ${pickable ? `data-target="${p.id}"` : ""}>
      <div class="seat-head">${avatarHtml(p.avatar)}
        <div class="seat-name"><b>${esc(p.name)}</b><small>${draw ? `в стопке ${p.pileCount}` : `${cardsWord(p.handCount)} в руке`}${p.closed ? ` · закрытых ${p.closed}` : ""}</small></div>
      </div>
      <div class="seat-cards">${cards}<div class="closed">${Array.from({ length: p.closed }, () => backHtml("xs")).join("")}</div></div>
      ${status}${tallyLine(ctx.tally, p.id)}
    </div>`;
  };

  // Подсказка игроку
  let prompt;
  if (over) prompt = "Партия окончена";
  else if (!me) prompt = `Ходит ${esc(current?.name)}`;
  else if (me.out != null) prompt = `Ты свободен — ${placeWord(me.out)}. Смотри, кто останется распиздяем`;
  else if (!myTurn && penalty) {
    const debt = G.penalties[0];
    prompt = debt?.to === you ? `Тебе скидывают по хуевой: ${esc(debt.fromName)} выбирает карту…` : `${esc(debt?.fromName)} скидывает по хуевой игроку ${esc(debt?.toName)}…`;
  } else if (G.closing)
    prompt = G.closing.mine
      ? "Круг окончен — нажми на стопку, закрой круг"
      : hints
        ? "Круг окончен — ждём, пока закроют стопку"
        : "Круг окончен — кто сходил последним, закрывает стопку (нажать на неё)";
  else if (!myTurn) prompt = `Ходит ${esc(current?.name)}…`;
  else if (draw && !G.drawn && S.shiftSel) prompt = "Жми на стопку соперника — переложишь туда свою верхнюю карту";
  else if (draw && !G.drawn)
    prompt =
      hints && G.players.some((p) => p.canShift)
        ? "Твоя верхняя подходит сопернику — нажми на свою стопку и переложи. Или тяни из колоды"
        : "Нажми на колоду — тяни карту (свою верхнюю можно сначала переложить сопернику)";
  else if (draw && hints) {
    const any = G.players.some((p) => p.canPlace);
    prompt = any ? "Подкинь на подсвеченную стопку — или нажми на свою, чтобы оставить себе" : "Подкинуть некуда — нажми на свою стопку";
  } else if (draw) prompt = "Подкинь на любую стопку или нажми на свою. Положишь сопернику неправильно — после раздачи скинутся по хуевой";
  else if (penalty) {
    const debt = G.penalties[0];
    prompt = `Скинь карту по хуевой игроку ${esc(debt?.toName)} — нажми на карту в руке`;
  } else if (!top) prompt = "Твой круг — клади любую карту";
  else if (G.mustBeHonest) prompt = "Тебя поймали — теперь только честно: бей подходящей картой или забирай нижнюю";
  else if (!hints) prompt = "Бей верхнюю карту или забирай нижнюю. Можно схитрить — но заметят, скинутся по хуевой";
  else if (hints && !G.hand.some((c) => c.ok)) prompt = `Бить нечем — забирай нижнюю карту`;
  else prompt = `Бей ${top.s === "S" ? "старшей пикой" : "старшей той же масти или козырем"} — или забери нижнюю карту`;

  let timer = "";
  if (ctx.online && !over && current && !current.bot && current.out == null) {
    const left = G.turnAt + ctx.turnMs - (Date.now() + S.skew);
    if (left > 0) timer = `<div class="timer"><i style="--from:${(left / ctx.turnMs).toFixed(3)};animation-duration:${left}ms"></i></div>`;
  }

  // Центр стола
  const trumpBox = G.trump
    ? `<div class="trump-box ${G.trump === "H" || G.trump === "D" ? "red" : "black"}" title="Козырь">${suitSvg(G.trump, "suit")}<span>Козырь<br><b>${SUIT_NAMES[G.trump]}</b></span></div>`
    : `<div class="trump-box unknown"><b>?</b><span>Козырь —<br>по последней карте</span></div>`;
  let center;
  if (draw) {
    center = `
      <button class="deck pile" data-do="draw" ${myTurn && !G.drawn ? "" : "disabled"} title="Колода">
        ${G.deckCount ? backHtml("lg") : `<div class="card lg empty"></div>`}<span class="cnt">${G.deckCount}</span>
        <span class="pile-label">Колода</span>
      </button>
      <div class="drawn-spot">${G.drawn ? cardHtml(G.drawn, { cls: "lg drawn" }) : `<div class="card lg empty"><span>вытянутая<br>карта</span></div>`}
        <span class="pile-label">${G.drawn ? `Тянул ${esc(current?.name)}` : "&nbsp;"}</span></div>
      ${trumpBox}`;
  } else if (penalty) {
    // Расчёт за косяки: кто кому сколько ещё должен.
    const owed = {};
    for (const d of G.penalties) owed[d.to] = (owed[d.to] || 0) + 1;
    center = `
      ${trumpBox}
      <div class="penalty-box">
        <span class="stamp">По хуевой</span>
        <p>За косяк остальные скидывают по карте на свой выбор (кто с 2 картами и меньше — не скидывает).</p>
        <ul>${Object.entries(owed)
          .map(([id, k]) => `<li><b>${esc(G.players.find((p) => p.id === id)?.name)}</b> получит ещё ${cardsWord(k)}</li>`)
          .join("")}</ul>
      </div>`;
  } else {
    const n = G.table.length;
    const cl = G.closing;
    // Отсчёт «закрывай!» появляется у всех через 15 секунд после конца круга.
    const nowS = Date.now() + S.skew;
    const warn = cl && nowS >= cl.warnAt;
    const leftMs = cl ? Math.max(0, cl.deadline - nowS) : 0;
    const stack = n
      ? G.table
          .map((t, i) => {
            const isTop = i === n - 1;
            // Нажатие на верхнюю карту соперника — «Заметил!». Внешне карта не меняется, чтобы не выдавать, честная ли она.
            const catchIt = isTop && G.catchable;
            return `<div class="tc" style="--i:${i}">${i === 0 && n > 1 && !cl ? `<span class="tc-bottom">нижняя</span>` : ""}${cardHtml(t.card, {
              cls: `lg ${isTop ? "top" : ""} ${catchIt ? "catchable" : ""}`,
              trump: G.trump,
              attrs: catchIt ? `data-do="catch" title="Не бьёт? Нажми — «Заметил!»"` : "",
            })}
              ${isTop ? `<span class="tc-by">положил ${esc(G.players.find((p) => p.id === t.by)?.name || "")}</span>` : ""}</div>`;
          })
          .join("")
      : `<div class="card lg empty"><span>${over ? "" : "стол пуст"}</span></div>`;
    center = `
      ${trumpBox}
      <div class="stack-wrap">
        ${
          cl
            ? `<div role="button" tabindex="0" class="table-cards closing ${cl.mine ? "mine" : ""} ${warn ? "warn" : ""}" data-do="close" style="--n:${n}" title="Закрыть круг — карты уйдут в биту">${stack}</div>
               <span class="close-label">${warn ? `Закрывай! <b class="countdown" style="--s:${Math.ceil(leftMs / 1000)}">${Math.ceil(leftMs / 1000)}</b>` : cl.mine ? "Ты сходил последним — нажми на стопку, закрой круг" : "Круг окончен — кто сходил последним, закрывает стопку"}</span>`
            : `<div class="table-cards" style="--n:${n}">${stack}</div>
               ${!hints && n && fight ? `<span class="close-label muted-label">Не бьёт? Нажми на верхнюю карту — «Заметил!»</span>` : ""}`
        }
      </div>
      <div class="bita" title="Бита — карты, ушедшие из игры">${G.discard ? backHtml("lg") : `<div class="card lg empty"></div>`}<span class="cnt">${G.discard}</span><span class="pile-label">Бита</span></div>`;
  }

  // Моя часть стола
  let mine = "";
  if (me) {
    const actions = [];
    if (myTurn && fight && top) actions.push(`<button class="btn ${hints && !G.hand.some((c) => c.ok) ? "primary nudge" : ""}" data-do="take">Забрать нижнюю</button>`);
    const myPile = G.players.find((p) => p.id === you);
    let cards;
    if (draw) {
      const target = canTarget && myPile.canPlace;
      // До вытягивания своя стопка — «выбрать верхнюю карту, чтобы переложить»; после — «оставить себе».
      const pileAttr = canTarget ? `data-target="${you}"` : canShift ? `data-do="pickPile"` : "";
      const pileLabel = canTarget
        ? target && hints ? " — подходит, тянешь ещё" : " — нажми, чтобы оставить себе"
        : shifting ? " — выбрана: жми на стопку соперника (или сюда — отмена)" : canShift && myPile.pileCount > 1 ? " — можно переложить верхнюю" : "";
      cards = `<div class="my-pile ${target && hints ? "target" : ""} ${canTarget || canShift ? "pickable" : ""} ${shifting ? "selected" : ""}" ${pileAttr}>
          ${myPile.pileTop ? cardHtml(myPile.pileTop, { cls: "md" }) : ""}<span class="cnt">${myPile.pileCount}</span>
          <span class="pile-label">Моя стопка${pileLabel}</span></div>
        <div class="closed big">${Array.from({ length: myPile.closed }, () => backHtml("md")).join("")}<span class="pile-label">Закрытые</span></div>`;
    } else {
      const hand = sortHand(G.hand || [], G.trump);
      cards = `<div class="hand ${myTurn ? "active" : ""} ${hints && fight ? "hints" : ""} ${myTurn && penalty ? "giving" : ""}">${hand
        .map((c) => `<div class="slot">${cardHtml(c, { button: true, ok: hints && c.ok, trump: G.trump, cls: "md" })}</div>`)
        .join("")}</div>
        ${myPile.closed ? `<div class="closed">${Array.from({ length: myPile.closed }, () => backHtml("sm")).join("")}<span class="pile-label">Закрытые</span></div>` : ""}`;
    }
    mine = `<section class="me ${myTurn ? "turn" : ""} ${fx ? "fresh" : ""}" ${fx}>
      <div class="me-bar">
        ${avatarHtml(me.avatar, "big")}
        ${myTurn ? `<span class="your-turn ${fx ? "fresh" : ""}" ${fx}>Твой ход!</span>` : ""}
        <div class="me-text"><b>${esc(me.name)}</b>${tallyLine(ctx.tally, me.id)}<div class="prompt">${prompt}</div>${timer}</div>
        <span class="grow"></span>
        ${actions.join("")}
      </div>
      <div class="me-cards ${draw ? "draw" : "fight"}">${cards}</div>
    </section>`;
  } else mine = `<section class="me"><p class="prompt">Ты смотришь партию. ${prompt}</p></section>`;

  app.innerHTML =
    header(`${ctx.tag}${hints ? "" : " · без подсказок"}`, hbtn("exit", ctx.online ? "Выйти из хаты" : "В меню", ICON.exit), true) +
    `<main class="table phase-${G.phase}">
      <section class="opps">${opps.map(seatHtml).join("")}</section>
      <section class="center">${center}</section>
      ${mine}
    </main>`;

  // Перелёт карты: откуда она была → куда легла (или к месту игрока, если его карты не видны).
  if (moved) animateMove(moved, old, you);
  S.prevKey = ctx.key;
  S.prevAct = G.last?.n ?? null;

  if (dlg.open && dlg.dataset.kind === "history") {
    const list = dlg.querySelector(".history");
    if (list) list.innerHTML = historyItems(G);
  }


  if (over) {
    const key = `${ctx.key}:${G.finished.join(",")}`;
    if (S.resultShown !== key) {
      S.resultShown = key;
      setTimeout(() => showResult(ctx), 600);
    }
  } else closeDialog("result");
}

// ---------- Диалоги ----------
let dialogResolve = null;
function openDialog(kind, html) {
  if (dlg.open) dlg.close();
  dlg.dataset.kind = kind;
  dlg.innerHTML = `<div class="dlg-body">${html}</div>`;
  dlg.showModal();
}
function closeDialog(kind) {
  if (dlg.open && (!kind || dlg.dataset.kind === kind)) dlg.close();
}
dlg.addEventListener("close", () => {
  if (dlg.open) return;
  if (dialogResolve) {
    const r = dialogResolve;
    dialogResolve = null;
    r(null);
  }
});
dlg.addEventListener("click", (e) => {
  if (e.target === dlg && dlg.dataset.kind !== "result") dlg.close();
});

function historyItems(G) {
  return [...G.log]
    .reverse()
    .map((l) => {
      const t = l.text;
      const cls = t.includes("Распиздяй") ? "loser" : t.startsWith("Колода кончилась") || t.startsWith("Раздача") ? "phase" : t.includes("выходит") ? "free" : "";
      return `<li class="${cls}">${esc(t)}</li>`;
    })
    .join("");
}
function showHistory() {
  const ctx = currentView();
  if (!ctx) return;
  openDialog(
    "history",
    `<h2>Ходы</h2>
    <p class="muted">Последние ходы, сверху — самые новые. Окно обновляется само.</p>
    <ol class="history">${historyItems(ctx.G)}</ol>
    <div class="dialog-actions"><button class="btn primary" data-do="closeDialog">Закрыть</button></div>`,
  );
}

function showSettings() {
  openDialog(
    "settings",
    `<h2>Настройки</h2>
    <label class="check"><input type="checkbox" id="setSound" ${settings.sound ? "checked" : ""} />
      <span><b>Звуки</b><br><small class="muted">Сигнал, когда наступает мой ход, звуки в начале и в конце партии и когда кого-то поймали на косяке.</small></span></label>
    <div class="setting">
      <b>Сортировка карт в руке</b>
      <div class="seg" role="group">
        <button class="${settings.sort === "suit" ? "on" : ""}" data-do="setSort" data-v="suit" aria-pressed="${settings.sort === "suit"}">По масти</button>
        <button class="${settings.sort === "rank" ? "on" : ""}" data-do="setSort" data-v="rank" aria-pressed="${settings.sort === "rank"}">По значению</button>
      </div>
    </div>
    <p class="muted">Настройки сохраняются в этом браузере.</p>
    <div class="dialog-actions"><button class="btn primary" data-do="closeDialog">Готово</button></div>`,
  );
}

function showResult(ctx) {
  const { G } = ctx;
  if (G.phase !== "over") return;
  const order = G.finished.map((id) => G.players.find((p) => p.id === id)).filter(Boolean);
  const loser = G.players.find((p) => p.id === G.loser);
  const rows = order
    .map(
      (p) => `<li class="${p.id === G.loser ? "loser" : ""}">${avatarHtml(p.avatar, "sm")}<span class="grow">${esc(p.name)}${p.id === ctx.you ? " (ты)" : ""}</span>
        <b>${p.id === G.loser ? "Распиздяй" : placeWord(p.out)}</b>${ctx.tally[p.id] ? `<small>×${ctx.tally[p.id]}</small>` : ""}</li>`,
    )
    .join("");
  let buttons;
  if (!ctx.online) buttons = `<button class="btn primary" data-do="practiceAgain">Ещё партия</button><button class="btn" data-do="home">В меню</button>`;
  else if (ctx.you === ctx.host)
    buttons = `<button class="btn primary" data-do="again">Ещё партия</button><button class="btn" data-do="toLobby">В хату (сменить состав)</button>`;
  else buttons = `<p class="muted">Ждём, пока смотрящий раздаст заново…</p>`;
  openDialog(
    "result",
    `<div class="verdict"><span class="stamp">Приговор</span>
      <h2>${loser ? `${esc(loser.name)} — <span class="red-ink">Распиздяй</span>` : "Партия окончена"}</h2></div>
    <ol class="finish">${rows}</ol>
    <p class="muted">Цифра справа — сколько раз игрок уже был распиздяем за эту сессию.</p>
    <div class="dialog-actions">${buttons}</div>`,
  );
}

function showRules() {
  openDialog(
    "rules",
    `<h2>Правила игры «Распиздяй»</h2>
    <div class="rules">
      <p><b>Цель.</b> Первым избавиться от всех карт. Кто остался с картами последним — <b>Распиздяй</b>.
      Играют 2–6 человек; до 4 игроков — колода 36 карт (от шестёрки до туза), на 5–6 — 52 карты.</p>
      <h3>Этап 1. Набор</h3>
      <ul>
        <li>Каждому сдают 2 закрытые карты (лежат до самого конца) и 1 открытую — с неё начинается его стопка.</li>
        <li>По очереди тянете карту из колоды. Её можно подкинуть на <b>любую стопку</b> — свою или чужую, — если вытянутая карта
          <b>ровно на одно значение старше</b> верхней карты стопки. Масть неважна: 7 на 6, валет на 10, дама на валета, а после туза идёт снова младшая (6 на туза).</li>
        <li>Пока не вытянул карту, можешь <b>переложить верхнюю карту своей стопки</b> на стопку соперника, если она на одно значение старше его верхней
          (нажми на свою стопку, потом на его). Переложил — новая верхняя тоже подходит? Перекладывай и её, и так хоть все,
          кроме самой первой: одна открытая карта у тебя должна остаться.</li>
        <li>Тянешь — нажимаешь на колоду. Подкинул — тянешь ещё. Подкинуть некуда (или не хочешь) — нажми на свою стопку:
          карта ляжет к тебе, и ход перейдёт дальше (если по счёту она подходит и к тебе — тянешь ещё).</li>
        <li>Подкидывать выгодно соперникам: чем больше у них карт, тем лучше тебе.</li>
        <li>Масть <b>последней вытянутой карты</b> — козырь. Но <b>пики козырем не бывают</b>: если последняя пика, козырем становится масть предыдущей карты.</li>
      </ul>
      <h3>Этап 2. Бой</h3>
      <ul>
        <li>Стопки берутся в руку. Первым ходит тот, у кого младший козырь (обычно козырная шестёрка).</li>
        <li>Следующий по кругу должен <b>побить верхнюю карту на столе</b>: старшей той же масти или козырем.
          <b>Пики бьются только старшими пиками</b> — даже козырем нельзя.</li>
        <li>Не можешь или не хочешь бить — <b>забираешь нижнюю карту</b> со стола, и бить верхнюю будет следующий.</li>
        <li>Когда на столе <b>столько карт, сколько игроков в игре</b> (5 игроков — 5 карт, 3 — 3), круг окончен.
          Если кто-то забрал нижнюю, бьют дальше, пока карт не станет столько же. Если стол опустел, следующий кладёт любую карту.</li>
        <li><b>Стопку закрывает тот, кто положил последнюю карту</b> — нажимает на неё, и карты уходят в биту; он же начинает новый круг.
          Нажать на стопку может любой. Через 15 секунд у всех начинается отсчёт 5 секунд.
          Без подсказок: не закрыл вовремя или за тебя закрыл другой (после 15 секунд) — тебе скидывают по хуевой;
          полез закрывать чужой круг раньше 15 секунд — скидывают тебе. С подсказками стопка подсвечивается тому, кто закрывает, и штрафов нет.</li>
        <li>Кончились карты в руке — берёшь свои 2 закрытые. Кончились и они — ты свободен.</li>
      </ul>
      <h3>Режимы</h3>
      <ul>
        <li><b>С подсказками</b> — подсвечивается, куда можно подкинуть карту и чем можно бить. Положить карту неправильно игра не даст.</li>
        <li><b>Без подсказок</b> — ничего не подсвечивается, и в наборе карту можно положить <b>на любую стопку</b>: игра молчит, ты тянешь дальше.
          Но каждый неправильно положенный раз — это косяк. Когда колода кончится, косяки вскрываются, и <b>за каждый косяк каждый соперник
          скидывает тебе одну карту «по хуевой»</b> — любую, какую сам выберет.</li>
        <li>В бою без подсказок тоже можно схитрить — положить карту, которая не бьёт. Не заметили — игра идёт дальше.
          Заметили (нажали на эту карту на столе, пока следующий не сходил) — карта возвращается тебе, каждый соперник скидывает по хуевой,
          и ты ходишь заново, но уже <b>только честно</b>. Нажал зря, а карта бьёт правильно — за напраслину тебе скинут карту по хуевой.</li>
        <li>У кого на руке <b>2 карты или меньше</b> — тот по хуевой не скидывает.</li>
      </ul>
      <p class="muted">В онлайне на ход даётся 45 секунд, потом ход делается автоматически: в наборе карта уходит тебе, в бою — забираешь нижнюю, по хуевой скидывается самая бесполезная карта.</p>
    </div>
    <div class="dialog-actions"><button class="btn primary" data-do="closeDialog">Ясно</button></div>`,
  );
}

let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3000);
}

// ---------- Игра с ботами ----------
let botTimer;
const savePractice = () => store.set("practice", S.practice);
// again = «Ещё партия» тем же составом: боты те же, счёт «распиздяй ×N» продолжается.
function startPractice(bots, again = false, mode = "hints") {
  const prev = again ? S.practice : null;
  if (prev) mode = prev.mode || "hints";
  let seats;
  if (prev) {
    seats = prev.g.players.map((p) => ({ id: p.id, name: p.name, bot: p.bot, avatar: p.avatar }));
  } else {
    const names = [...PRACTICE_BOTS].sort(() => Math.random() - 0.5).slice(0, bots);
    const taken = [S.avatar];
    seats = [{ id: "me", name: S.name || "Ты", avatar: S.avatar }];
    names.forEach((n, i) => {
      const avatar = freeAvatar(taken);
      taken.push(avatar);
      seats.push({ id: "bot" + i, name: n, bot: true, avatar });
    });
  }
  const dealer = prev ? (prev.dealer || 0) + 1 : 0;
  S.practice = { g: newGame(seats, { dealer, mode }), bots, dealer, mode, tally: prev?.tally || {} };
  S.prevKey = null;
  S.resultShown = null;
  openPractice();
}
function openPractice() {
  S.screen = "practice";
  stopPolling();
  history.replaceState(null, "", location.pathname);
  savePractice();
  render();
  tickBots();
}
function tallyPractice() {
  const g = S.practice.g;
  if (g.phase === "over" && g.loser && !g.tallied) {
    g.tallied = true;
    S.practice.tally[g.loser] = (S.practice.tally[g.loser] || 0) + 1;
  }
}
function tickBots() {
  clearTimeout(botTimer);
  if (S.screen !== "practice") return;
  const g = S.practice.g;
  if (g.phase === "over") return;
  const finish = () => {
    tallyPractice();
    savePractice();
    render();
    tickBots();
  };
  // Круг окончен — ждём, пока стопку закроют (боты закрывают сами, тебе — 15 + 5 секунд).
  if (g.closing && g.phase === "fight") {
    const catcher = g.players.find((q) => q.bot && q.out == null && botAction(g, q.id)?.action === "catch");
    const closer = g.players.find((q) => q.id === g.closing.by);
    const actor = catcher || (closer.bot ? closer : null);
    const wait = actor ? 1600 : Math.max(50, g.closing.at + CLOSE_GRACE + CLOSE_WARN - Date.now());
    botTimer = setTimeout(() => {
      try {
        if (actor) act(g, actor.id, catcher ? "catch" : "close");
        else closeTimeout(g);
      } catch (e) {
        console.error(e);
      }
      finish();
    }, wait);
    // Перерисовать, когда начнётся отсчёт, — чтобы его увидели.
    const warnIn = g.closing.at + CLOSE_GRACE - Date.now();
    if (!actor && warnIn > 0) setTimeout(() => S.screen === "practice" && S.practice.g === g && g.closing && render(), warnIn + 30);
    return;
  }
  const cur = g.players[g.turn];
  if (!cur.bot) return;
  botTimer = setTimeout(
    () => {
      const move = botAction(g, cur.id);
      if (move) {
        try {
          act(g, cur.id, move.action, move.payload);
        } catch (e) {
          console.error(e);
        }
      }
      tallyPractice();
      savePractice();
      render();
      tickBots();
    },
    // Темп ботов — чтобы успевать видеть, что происходит (полёт карты длится ~0,6 с).
    g.phase === "draw" ? (g.drawn ? 1300 : 1100) : g.phase === "penalty" ? 1300 : 1500,
  );
}

// ---------- Онлайн ----------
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
    toast("Тебя нет в этой хате — зайди заново");
    S.screen = "join";
  }
  const mine = d.seats?.find((s) => s.id === d.you);
  if (mine?.avatar) {
    S.avatar = mine.avatar;
    store.set("avatar", S.avatar);
  }
  render();
}

let pollTimer;
let pollFails = 0;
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
      toast("Хата не найдена — возможно, она устарела");
      store.del("key:" + room);
      return goHome();
    }
    if (++pollFails === 3) toast("Нет связи с сервером, пробуем ещё…");
  }
  if (S.screen === "online") pollTimer = setTimeout(poll, document.hidden ? 4000 : 1000);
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
      toast("Хата не найдена — проверь код");
      goHome();
    }
  }
}

function enterRoom(code, key, data) {
  S.room = code;
  S.key = key;
  store.set("key:" + code, key);
  S.screen = "online";
  S.prevKey = null;
  S.resultShown = null;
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
    toast("Назови погоняло");
    input?.focus();
    return false;
  }
  return true;
}

function goHome() {
  stopPolling();
  clearTimeout(botTimer);
  S.screen = "home";
  S.room = null;
  S.key = null;
  S.data = null;
  S.peek = null;
  S.prevKey = null;
  history.replaceState(null, "", location.pathname);
  closeDialog();
  render();
}

async function doAction(action, payload = {}) {
  if (S.busy) return;
  S.busy = true;
  try {
    if (S.screen === "practice") {
      act(S.practice.g, "me", action, payload);
      tallyPractice();
      savePractice();
      render();
      tickBots();
    } else if (S.screen === "online") {
      applyData(await api({ action, ...payload }));
    }
  } catch (e) {
    toast(e.message);
    if (S.screen !== "home") render();
  } finally {
    S.busy = false;
  }
}

function currentView() {
  if (S.screen === "practice") return practiceCtx();
  if (S.screen === "online" && S.data?.game) return onlineCtx(S.data);
  return null;
}

function onHandCard(el) {
  const ctx = currentView();
  if (!ctx) return;
  const { G, you } = ctx;
  const id = Number(el.dataset.cid);
  const c = (G.hand || []).find((x) => x.id === id);
  if (!c) return;
  if (G.phase === "penalty" && G.turn === you) return doAction("give", { card: id });
  if (G.phase !== "fight" || G.turn !== you) return toast("Сейчас не твой ход");
  if (G.closing) return toast("Круг окончен — сначала закройте стопку");
  const top = G.table[G.table.length - 1]?.card;
  // Без подсказок можно положить что угодно (риск, что заметят) — кроме случая, когда тебя уже поймали.
  const strict = G.mode !== "hard" || G.mustBeHonest;
  if (strict && top && !beats(c, top, G.trump))
    return toast(top.s === "S" ? "Пику бьют только старшей пикой" : "Эта карта не бьёт — нужна старшая той же масти или козырь");
  doAction("play", { card: id });
}

function setAvatar(patch) {
  const next = { ...S.avatar, ...patch };
  if (S.screen === "online" && S.data && !S.data.game) {
    doAction("avatar", { avatar: next });
    return;
  }
  readName();
  S.avatar = next;
  store.set("avatar", next);
  render();
}

const handlers = {
  home: () => {
    if (S.screen === "online" && S.data && !confirm("Выйти в меню? Ты останешься в хате и сможешь вернуться по ссылке.")) return;
    goHome();
  },
  rules: showRules,
  settings: showSettings,
  history: showHistory,
  setSort: (b) => {
    settings.sort = b.dataset.v;
    saveSettings();
    showSettings();
    if (currentView()) render();
  },
  closeDialog: () => closeDialog(),
  avChar: (b) => setAvatar({ ch: Number(b.dataset.i) }),
  avColor: (b) => setAvatar({ color: Number(b.dataset.i) }),
  practice: () => {
    if (!readName()) return;
    const mode = $("#modeSel").value;
    store.set("mode", mode);
    startPractice(Number($("#botsSel").value), false, mode);
  },
  resume: () => {
    S.practice = store.get("practice");
    S.prevKey = null;
    S.resultShown = null;
    openPractice();
  },
  practiceAgain: () => {
    closeDialog();
    startPractice(S.practice.bots, true);
  },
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
    if (!/^[A-Z0-9]{6}$/.test(code)) return toast("Код хаты — 6 символов");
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
      toast("Скопируй ссылку вручную");
    }
  },
  addBot: () => doAction("addBot"),
  kick: (b) => doAction("kick", { id: b.dataset.id }),
  start: () => doAction("start"),
  again: () => {
    closeDialog();
    doAction("again");
  },
  toLobby: () => {
    closeDialog();
    doAction("lobby");
  },
  leave: async () => {
    if (!confirm("Выйти из хаты?")) return;
    try {
      await api({ action: "leave" });
    } catch {}
    store.del("key:" + S.room);
    goHome();
  },
  exit: () => {
    if (S.screen === "online") return handlers.leave();
    goHome();
  },
  draw: () => doAction("draw"),
  keep: () => doAction("keep"),
  take: () => doAction("take"),
  pickPile: () => {
    const ctx = currentView();
    const mine = ctx?.G.players.find((p) => p.id === ctx.you);
    if (!S.shiftSel && mine && mine.pileCount < 2) return toast("Одна открытая карта в стопке должна остаться");
    S.shiftSel = !S.shiftSel;
    render();
  },
  catch: () => doAction("catch"),
  close: () => doAction("close"),
};

document.addEventListener("click", (e) => {
  const handCard = e.target.closest("#app .hand [data-cid]");
  if (handCard) return onHandCard(handCard);
  const target = e.target.closest("#app [data-target]");
  if (target) {
    // Стопка остаётся выбранной — можно перекладывать карту за картой, пока не останется одна.
    if (S.shiftSel) return doAction("shift", { target: target.dataset.target });
    return doAction("place", { target: target.dataset.target });
  }
  const b = e.target.closest("[data-do]");
  if (!b || b.disabled) return;
  handlers[b.dataset.do]?.(b, e);
});
document.addEventListener("change", (e) => {
  if (e.target.id === "roomMode") doAction("mode", { value: e.target.value });
  if (e.target.id === "setSound") {
    settings.sound = e.target.checked;
    saveSettings();
    if (settings.sound) chime();
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "nameInput") store.set("name", (S.name = e.target.value.trim().slice(0, 20)));
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  if (e.target.id === "codeInput") handlers.joinCode();
  else if (e.target.id === "nameInput" && S.screen === "join") handlers.joinRoom();
});

// ---------- Старт ----------
const code = new URLSearchParams(location.search).get("room")?.toUpperCase();
if (code && /^[A-Z0-9]{6}$/.test(code)) {
  const key = store.get("key:" + code);
  if (key) enterRoom(code, key, null);
  else openJoin(code);
} else render();
