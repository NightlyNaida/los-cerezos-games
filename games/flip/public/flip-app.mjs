// FLIP'ОПОПИЯ — интерфейс. Игра с ботами считается прямо в браузере,
// онлайн-игра — на сервере (/api/flip), браузер раз в секунду спрашивает новое состояние.
import {
  newMatch, act, botAction, view, other, freeAvatar, validAvatar,
  COLORS, COLOR_NAMES, SIDE_NAMES, KIND_NAMES, WILDS, MAX_PLAYERS, AVATAR_COLORS, TARGETS, DEFAULT_TARGET,
} from "./flip-game.mjs";
import { faceArt, avatarSvg, sideIcon, CHARACTERS } from "./flip-pixels.mjs";

const API = "/api/flip";
const TITLE = "FLIP'ОПОПИЯ";
// Прозвища ботов — блочные и звериные (не пересекаются с ботами «Распиздяя»).
const PRACTICE_BOTS = ["Кубик", "Пиксель", "Булыжник", "Хрюня", "Мурзик", "Бурёнка", "Цыпа", "Рыжик", "Тузик"];

const $ = (sel, root = document) => root.querySelector(sel);
const app = $("#app");
const dlg = $("#dlg");

const store = {
  get(k) {
    try { return JSON.parse(localStorage.getItem("flip:" + k)); } catch { return null; }
  },
  set(k, v) {
    try { localStorage.setItem("flip:" + k, JSON.stringify(v)); } catch {}
  },
  del(k) {
    try { localStorage.removeItem("flip:" + k); } catch {}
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

const S = {
  screen: "home", // home | join | online | practice
  name: store.get("name") || "",
  avatar: validAvatar(store.get("avatar")) ? store.get("avatar") : freeAvatar([]),
  room: null,
  key: null,
  data: null, // последнее состояние комнаты с сервера
  peek: null, // состояние комнаты до входа (чтобы знать занятых персонажей)
  skew: 0,
  practice: null, // { g, bots, target }
  shoutArmed: false,
  sel: [], // выбранные в руке карты (id), первая — «главная»
  busy: false,
  flyFrom: null,
  prev: null,
  resultShown: null,
  colorAsked: null,
};

const ICON = {
  mark: '<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><path fill="#f6f2d9" d="M1 2h5v8H1z"/><path fill="#d64533" d="M2 3h3v6H2z"/><path fill="#1a1424" d="M6 1h5v8H6z"/><path fill="#9358e6" d="M7 2h3v6H7z"/></svg>',
  theme: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M10.3 3h3.4l.5 2.4 1.9.8 2-1.4 2.4 2.4-1.4 2 .8 1.9 2.4.5v3.4l-2.4.5-.8 1.9 1.4 2-2.4 2.4-2-1.4-1.9.8-.5 2.4h-3.4l-.5-2.4-1.9-.8-2 1.4-2.4-2.4 1.4-2-.8-1.9L3 13.7v-3.4l2.4-.5.8-1.9-1.4-2 2.4-2.4 2 1.4 1.9-.8z"/><circle cx="12" cy="12" r="3"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 5.5q4.5-2 9 1 4.5-3 9-1v13q-4.5-2-9 1-4.5-3-9-1z"/><path d="M12 6.5v13"/></svg>',
  exit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4H5v16h9M10 12h10M16.5 8.5 20 12l-3.5 3.5"/></svg>',
};

// ---------- Карты и персонажи ----------
function cardTitle(f) {
  if (f.k === "num") return `${f.n}, ${COLOR_NAMES[f.c]}`;
  return WILDS.has(f.k) ? KIND_NAMES[f.k] : `${KIND_NAMES[f.k]}, ${COLOR_NAMES[f.c]}`;
}

// Картинка карты (пиксель-арт): cards/day-red-5.png, cards/night-wild-wildcolor.png и т. п.
const cardFile = (f, side) => `cards/${side}-${f.c || "wild"}-${f.k === "num" ? f.n : f.k}.png`;
function cardHtml(f, side, { id = null, ok = false, cls = "", button = false, badge = "" } = {}) {
  const tag = button ? "button" : "div";
  const attrs = [
    `class="fc img ${side} c-${f.c || "wild"} k-${f.k} ${ok ? "ok" : ""} ${cls}"`,
    id != null ? `data-card="${id}"` : "",
    `title="${esc(cardTitle(f))}"`,
    button ? `aria-label="${esc(cardTitle(f))}"` : "",
  ].join(" ");
  return `<${tag} ${attrs}><img class="card-img" src="${cardFile(f, side)}" alt="" draggable="false" />${badge}</${tag}>`;
}

// Сортировка руки: по цвету (внутри — по значению) или по значению (внутри — по цвету).
const KIND_ORDER = { num: 0, draw1: 1, draw5: 1, skip: 2, skipall: 3, rev: 4, flip: 5, wild: 7, wild2: 8, wildcolor: 8 };
function sortHand(hand, side, mode) {
  const order = COLORS[side];
  const col = (f) => (f.c ? order.indexOf(f.c) : 9);
  const val = (f) => (f.k === "num" ? f.n : 10 + KIND_ORDER[f.k]);
  return [...hand].sort((a, b) =>
    mode === "value" ? val(a) - val(b) || col(a) - col(b) : col(a) - col(b) || val(a) - val(b),
  );
}

// Настройки игрока (хранятся в браузере).
const settings = { hints: true, sort: "color", sound: true, musicVolume: 0, intercept: false, ...(store.get("settings") || {}) };

// Фоновая музыка (sounds/music.mp3): начинается вместе с партией, играет по кругу, в меню затихает.
let music = null;
function updateMusic() {
  const inGame = S.screen === "practice" || (S.screen === "online" && !!S.data?.game);
  if (!inGame || !(settings.musicVolume > 0)) {
    if (music && !music.paused) music.pause();
    return;
  }
  try {
    if (!music) {
      music = new Audio("sounds/music.mp3");
      music.loop = true;
    }
    music.volume = Math.min(1, settings.musicVolume / 100);
    if (music.paused) music.play().catch(() => {}); // браузер может не дать играть до первого клика — тогда начнётся после него
  } catch {}
}
// Если браузер не дал музыке начаться сам — запускаем при первом же клике.
document.addEventListener("pointerdown", () => updateMusic(), { passive: true });

// Короткий сигнал «ваш ход» (без файлов — синтезируется в браузере).
let audioCtx = null;
function chime() {
  if (!settings.sound) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audioCtx.currentTime;
    [660, 880].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "square";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0 + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.06, t0 + i * 0.12 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.12 + 0.16);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t0 + i * 0.12);
      osc.stop(t0 + i * 0.12 + 0.18);
    });
  } catch {}
}

// Звук кнопки «Последняя!» — слышат все игроки за столом.
function shoutSound() {
  if (!settings.sound) return;
  try {
    const a = new Audio("sounds/shout.mp3");
    a.volume = 0.9;
    a.play().catch(() => {});
  } catch {}
}

// Звук поимки забывчивого игрока («Поймать!») — слышат все за столом.
function catchSound() {
  if (!settings.sound) return;
  try {
    const a = new Audio("sounds/catch.mp3");
    a.volume = 0.9;
    a.play().catch(() => {});
  } catch {}
}

// Отмечаем момент, когда начался мой ход: для звука, вспышки и заголовка вкладки.
function trackMyTurn(ctx, myTurn) {
  const key = myTurn ? `${ctx.key}:${ctx.G.round}:${ctx.G.turnAt}` : null;
  if (key && key !== S.myTurnKey && ctx.G.phase !== "color") {
    S.myTurnStart = Date.now();
    chime();
  }
  S.myTurnKey = key;
  document.title = myTurn ? `🎲 Ваш ход! · ${TITLE}` : TITLE;
  return myTurn ? Date.now() - (S.myTurnStart || 0) : null;
}
function saveSettings() {
  store.set("settings", settings);
}

// Своя аватарка из профиля платформы (если есть — выбирать персонажа не нужно).
const profileFace = () => {
  try {
    return localStorage.getItem("msc:profile-avatar");
  } catch {
    return null;
  }
};
function avatarHtml(a, cls = "", forcedFace = null) {
  // Личная аватарка и значки игрока из профиля платформы (если есть) — см. /platform/profile.mjs.
  const key = `av:${a?.ch}:${a?.color}`;
  const face = window.lcFaces?.[key] || forcedFace;
  const html = face ? `<span class="ava ${cls}"><img src="${esc(face)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block"></span>` : gameAvatarHtml(a, cls);
  return window.lcMedals ? window.lcMedals(key, html) : html;
}

function gameAvatarHtml(a, cls = "") {
  const col = AVATAR_COLORS[a?.color] || AVATAR_COLORS[0];
  return `<span class="ava ${cls}" style="--ac:${col.hex}">${avatarSvg(a)}</span>`;
}

function avatarPicker(sel, taken = []) {
  const pf = profileFace();
  const usedCh = new Set(taken.map((a) => a?.ch));
  const usedCol = new Set(taken.map((a) => a?.color));
  if (pf) {
    return `<div class="picker">
      <div class="me-bar" style="gap:12px">${avatarHtml(sel, "big", pf)}<p class="muted" style="margin:0">Вместо персонажа за столом будет ваша аватарка из профиля. Цвет рамки можно сменить, чтобы уступить друзьям:</p></div>
      <div class="pick-label">Цвет рамки</div>
      <div class="pick-colors">${AVATAR_COLORS.map(
        (c, i) => `<button class="pick-col ${sel.color === i ? "on" : ""}" style="--ac:${c.hex}" data-do="avColor" data-i="${i}" ${usedCol.has(i) ? "disabled" : ""}
          title="${c.name}${usedCol.has(i) ? " · занято" : ""}" aria-label="${c.name}" aria-pressed="${sel.color === i}"></button>`,
      ).join("")}</div>
    </div>`;
  }
  return `<div class="picker">
    <div class="pick-label">Персонаж</div>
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

// ---------- Общая шапка ----------
// Кнопка шапки: на компьютере — надпись, на телефоне — значок (иначе шапка не помещается).
function hbtn(action, label, icon, title = label) {
  return `<button class="quiet hb" data-do="${action}" title="${title}" aria-label="${label}">${icon}<span class="lbl">${label}</span></button>`;
}
function header(tag = "", exit = "", inGame = false) {
  return `<header class="bar"><div class="bar-in">
    <span data-platform-nav="flip"></span>
    <button class="brand" data-do="home" title="Главное меню"><span class="mark">${ICON.mark}</span><span>${TITLE}</span></button>
    ${tag ? `<span class="tag">${tag}</span>` : ""}
    <span class="grow"></span>
    ${exit}
    ${hbtn("settings", "Настройки", ICON.gear)}
    ${inGame ? hbtn("history", "Ходы", ICON.list, "Кто как походил") : ""}
    ${hbtn("rules", "Правила", ICON.book)}
    <button class="quiet icon" id="themeToggle" title="Сменить тему" aria-label="Сменить тему">${ICON.theme}</button>
  </div></header>`;
}

// ---------- Экраны ----------
function render() {
  document.title = TITLE;
  updateMusic();
  if (S.screen === "home") return renderHome();
  if (S.screen === "join") return renderJoin();
  if (S.screen === "practice") return renderTable(practiceCtx());
  if (S.screen === "online") {
    const d = S.data;
    if (!d) {
      app.innerHTML = header(`Комната ${esc(S.room)}`) + `<main class="center-msg"><p>Подключаемся к комнате…</p></main>`;
      return;
    }
    if (!d.game) return renderLobby(d);
    return renderTable(onlineCtx(d));
  }
}

function targetOptions(selected) {
  return TARGETS.map((v) => `<option value="${v}" ${v === selected ? "selected" : ""}>${v} очков${v === DEFAULT_TARGET ? " (как в оригинале)" : ""}</option>`).join("");
}

function renderHome() {
  closeDialog("result");
  const saved = store.get("practice");
  const canResume = saved?.g && saved.g.phase !== "matchover";
  const demo = [
    [{ c: "red", k: "num", n: 7 }, "day"],
    [{ c: "blue", k: "flip" }, "day"],
    [{ c: null, k: "wildcolor" }, "night"],
    [{ c: "teal", k: "draw5" }, "night"],
  ];
  app.innerHTML =
    header() +
    `<main class="home">
      <section class="hero">
        <div class="hero-text">
          <h1>${TITLE}</h1>
          <p>Карточная игра для 2–10 человек. У каждой карты две стороны: <b>день</b> — спокойный, <b>ночь</b> — опасная (+5, «тяни до цвета», пропуск всех).
          Карта «Переворот» переворачивает сразу всё: руки, колоду и сброс. Игра идёт до последнего — не останьтесь с картами!</p>
        </div>
        <div class="hero-cards">${demo.map(([f, s], i) => `<div class="hc" style="--i:${i}">${cardHtml(f, s)}</div>`).join("")}</div>
      </section>
      <section class="panel me-setup">
        <label class="field name-field">Ваше имя
          <input id="nameInput" maxlength="20" autocomplete="nickname" placeholder="Как вас называть?" value="${esc(S.name)}" />
        </label>
        ${avatarPicker(S.avatar)}
      </section>
      <div class="modes">
        <section class="panel">
          <h2>С друзьями онлайн</h2>
          <p class="muted">Создайте комнату и отправьте ссылку. Пустые места можно занять ботами.</p>
          <button class="btn primary" data-do="create">Создать комнату</button>
          <div class="join-row">
            <input id="codeInput" maxlength="6" placeholder="Код комнаты" autocapitalize="characters" spellcheck="false" />
            <button class="btn" data-do="joinCode">Войти</button>
          </div>
        </section>
        <section class="panel">
          <h2>Тренировка с ботами</h2>
          <p class="muted">Играется прямо в браузере, без интернета.</p>
          <div class="opts">
            <label class="field">Ботов
              <select id="botsSel">${Array.from({ length: MAX_PLAYERS - 1 }, (_, i) => i + 1).map((n) => `<option ${n === 3 ? "selected" : ""}>${n}</option>`).join("")}</select>
            </label>
            <label class="field">Матч до
              <select id="targetSel">${targetOptions(DEFAULT_TARGET)}</select>
            </label>
          </div>
          <label class="check compact"><input type="checkbox" id="interceptChk" ${settings.intercept ? "checked" : ""} />
            <span><b>С перехватом</b> <small class="muted">(перехват точно такой же картой вне очереди)</small></span></label>
          <button class="btn primary" data-do="practice">Играть с ботами</button>
          ${canResume ? `<button class="btn" data-do="resume">Продолжить партию (раунд ${saved.g.round})</button>` : ""}
        </section>
      </div>
    </main>`;
}

function renderJoin() {
  const taken = (S.peek?.seats || []).map((s) => s.avatar);
  if (taken.some((a) => a?.ch === S.avatar.ch || a?.color === S.avatar.color)) S.avatar = freeAvatar(taken, S.avatar);
  app.innerHTML =
    header(`Комната ${esc(S.room)}`) +
    `<main class="home narrow">
      <section class="panel me-setup">
        <h2>Вход в комнату <code>${esc(S.room)}</code></h2>
        ${S.peek?.game ? `<p class="wait">В этой комнате уже идёт игра — войти можно, когда хозяин вернётся в лобби.</p>` : ""}
        <label class="field">Ваше имя
          <input id="nameInput" maxlength="20" autocomplete="nickname" placeholder="Как вас называть?" value="${esc(S.name)}" />
        </label>
        ${avatarPicker(S.avatar, taken)}
        <button class="btn primary" data-do="joinRoom">Войти в комнату</button>
        <button class="btn" data-do="home">В главное меню</button>
      </section>
    </main>`;
}

function renderLobby(d) {
  closeDialog("result");
  const isHost = d.you === d.host;
  const link = `${location.origin}${location.pathname}?room=${d.room}`;
  const mine = d.seats.find((s) => s.id === d.you);
  const taken = d.seats.filter((s) => s.id !== d.you).map((s) => s.avatar);
  const pf = profileFace();
  app.innerHTML =
    header(`Комната ${esc(d.room)}`) +
    `<main class="home lobby-grid">
      <section class="panel lobby">
        <h2>Комната <code class="code">${esc(d.room)}</code></h2>
        <p class="muted">Отправьте друзьям ссылку — они войдут, указав имя.</p>
        <div class="join-row"><input readonly id="linkInput" value="${esc(link)}" /><button class="btn" data-do="copy">Копировать</button></div>
        <h3>Игроки ${d.seats.length}/${MAX_PLAYERS}</h3>
        <ul class="seats">${d.seats
          .map(
            (s) => `<li>${avatarHtml(s.avatar, "", s.id === d.you ? pf : null)}
              <span class="grow">${esc(s.name)}${s.bot ? " <em>· бот</em>" : ""}${s.id === d.you ? " <em>(вы)</em>" : ""}${s.id === d.host ? " <em>· хозяин</em>" : ""}</span>
              ${isHost && s.id !== d.host ? `<button class="quiet" data-do="kick" data-id="${s.id}">Убрать</button>` : ""}</li>`,
          )
          .join("")}</ul>
        ${
          isHost
            ? `<div class="opts">
                <button class="btn" data-do="addBot" ${d.seats.length >= MAX_PLAYERS ? "disabled" : ""}>+ Добавить бота</button>
                <label class="field inline">Матч до
                  <select id="roomTarget">${targetOptions(d.target)}</select>
                </label>
              </div>
              <label class="check compact"><input type="checkbox" id="roomIntercept" ${d.intercept ? "checked" : ""} />
                <span><b>С перехватом</b></span></label>
              <button class="btn primary" data-do="start" ${d.seats.length < 2 ? "disabled" : ""}>Начать игру</button>
              ${d.seats.length < 2 ? `<p class="muted">Нужно минимум двое: позовите друга или добавьте бота.</p>` : ""}`
            : `<p class="wait">Ждём, пока хозяин комнаты начнёт игру… Матч до ${d.target} очков${d.intercept ? " · режим с перехватом" : ""}.</p>`
        }
        <button class="btn" data-do="leave">Выйти из комнаты</button>
      </section>
      ${mine ? `<section class="panel"><h2>Ваш персонаж</h2><p class="muted">Персонаж и цвет у каждого свои — занятые недоступны.</p>${avatarPicker(mine.avatar || S.avatar, taken)}</section>` : ""}
    </main>`;
}

// Пришли личные аватарки игроков из профиля платформы — перерисовать.
addEventListener("lc:faces", () => render());

function practiceCtx() {
  return { G: view(S.practice.g, "me"), you: "me", host: "me", online: false, key: "practice", tag: "Игра с ботами" };
}
function onlineCtx(d) {
  return { G: d.game, you: d.you, host: d.host, online: true, key: d.room, tag: `Комната ${esc(d.room)}`, turnMs: d.turnMs, pauseMs: d.roundPauseMs };
}

function seatOrder(G, you) {
  const i = G.players.findIndex((p) => p.id === you);
  if (i < 0) return G.players;
  return [...G.players.slice(i + 1), ...G.players.slice(0, i)];
}

// Карты одинаковые, если совпадают вид, цвет и число.
const same = (a, b) => a.k === b.k && a.c === b.c && a.n === b.n;

// Оставить в выборе только карты, которые ещё в руке; вне своего хода выбор пуст.
function cleanSelection(G, canPick) {
  if (!canPick) return (S.sel = []);
  S.sel = S.sel.filter((id) => G.hand.some((c) => c.id === id));
  if (G.phase === "drawn") S.sel = S.sel.filter((id) => id === G.drawnId);
}

function renderTable(ctx) {
  window.dispatchEvent(new CustomEvent("lc:game", { detail: { game: "flip", key: ctx.key, you: ctx.you, view: ctx.G } })); // достижения и аватарки платформы
  const { G, you } = ctx;
  const side = G.side;
  const me = G.players.find((p) => p.id === you);
  const current = G.players.find((p) => p.id === G.turn);
  const myTurn = G.turn === you && !me?.out && (G.phase === "play" || G.phase === "drawn" || G.phase === "color");
  const playing = G.phase === "play" || G.phase === "drawn" || G.phase === "color";
  const canPick = (myTurn && (G.phase === "play" || G.phase === "drawn")) || (!myTurn && !!G.canIntercept);
  cleanSelection(G, canPick && !!me);
  // «Последняя!» нужна, если есть чем ходить и после хода останется одна карта: 2 карты в руке или выбрано на одну меньше, чем есть.
  const hasPlayable = !!G.hand?.some((c) => c.ok);
  const goingToOne = me && hasPlayable && (me.count === 2 || (S.sel.length > 0 && me.count - S.sel.length === 1));
  if (!goingToOne) S.shoutArmed = false;
  const hints = settings.hints;
  // Сколько мс прошло с начала моего хода — чтобы анимация «Ваш ход» не начиналась заново при каждой перерисовке.
  const turnAge = trackMyTurn(ctx, myTurn);
  const fx = turnAge != null && turnAge < 3000 ? `style="animation-delay:-${turnAge}ms"` : "";
  const nothingToPlay = myTurn && hints && G.phase === "play" && !G.hand.some((c) => c.ok);

  const fly = S.prev && G.lastPlay && S.prev.key === ctx.key && S.prev.n !== G.lastPlay.n ? G.lastPlay : null;
  const flyRect = fly ? (fly.by === you ? S.flyFrom : $(`[data-seat="${fly.by}"] .ava`)?.getBoundingClientRect()) : null;
  const flipped = S.prev && S.prev.key === ctx.key && S.prev.side !== side;
  // Для заката/рассвета запоминаем, как стол выглядел до переворота.
  const oldTable = flipped ? $(".table") : null;
  const ghost = oldTable ? { node: oldTable.cloneNode(true), rect: oldTable.getBoundingClientRect() } : null;
  S.flyFrom = null;

  const opps = seatOrder(G, you).filter((p) => p.id !== you);
  const seatHtml = (p) => {
    const vuln = G.vulnerable === p.id;
    const backs = p.backs || [];
    const shown = backs.slice(0, 16);
    if (p.out) {
      return `<div class="seat out" data-seat="${p.id}">
      <div class="seat-head">${avatarHtml(p.avatar)}
        <div class="seat-name"><b>${esc(p.name)}</b><small>вышел #${p.out}</small></div>
        <span class="score" title="Очки">${p.score}</span></div>
      <div class="seat-foot"><span class="last">Вышел ${p.out}-м</span></div>
    </div>`;
    }
    return `<div class="seat ${p.id === G.turn && playing ? "turn" : ""} ${vuln ? "vuln" : ""}" data-seat="${p.id}">
      <div class="seat-head">${avatarHtml(p.avatar)}
        <div class="seat-name"><b>${esc(p.name)}</b><small>${cardsWord(p.count)}</small></div>
        <span class="score" title="Очки">${p.score}</span></div>
      <small class="backs-label">${side === "day" ? "☾ их карты с ночной стороны" : "☀ их карты с дневной стороны"}</small>
      <div class="backs" title="Обратная сторона карт соперника — ими он сейчас не играет">${shown.map((f) => cardHtml(f, other(side), { cls: "mini" })).join("")}${backs.length > shown.length ? `<span class="more">+${backs.length - shown.length}</span>` : ""}</div>
      <div class="seat-foot">${vuln && me ? `<button class="catch" data-do="catch" data-id="${p.id}">Поймать!</button>` : p.count === 1 ? `<span class="last">Последняя!</span>` : ""}</div>
    </div>`;
  };

  let prompt;
  if (G.phase === "roundover" || G.phase === "matchover") prompt = "Раунд окончен";
  else if (!me) prompt = `Ходит ${esc(current?.name)}`;
  else if (me.out) prompt = `Вы вышли из раунда (#${me.out}) — ждём последнего игрока…`;
  else if (myTurn && G.phase === "color") prompt = "Выберите цвет";
  else if (myTurn && G.phase === "drawn") prompt = "Сыграйте взятую карту";
  else if (myTurn && G.pending?.kind === "wildcolor")
    prompt = `Тяните карты из колоды, пока не выпадет цвет «${COLOR_NAMES[G.pending.color]}»${G.pending.left > 1 ? ` (нужно ещё ${G.pending.left})` : ""}`;
  else if (myTurn && G.pending && !S.sel.length)
    prompt = `Вам кидают +${G.pending.amount}! Перекиньте такой же картой (${KIND_NAMES[G.pending.kind]}) — или возьмите ${G.pending.amount}`;
  else if (S.sel.length) prompt = S.sel.length > 1 ? `Выбрано: ${cardsWord(S.sel.length)} — нажмите на любую из них ещё раз, чтобы положить` : myTurn ? "Нажмите на карту ещё раз — и она ляжет в сброс" : "Нажмите на карту ещё раз для перехвата!";
  else if (myTurn && hints && !G.hand.some((c) => c.ok)) prompt = "Подходящих карт нет — нажмите на колоду";
  else if (myTurn) prompt = "Ваш ход — выберите карту";
  else if (G.canIntercept) prompt = "⚡ Можно перехватить ход! Нажмите на подсвеченную карту";
  else prompt = `Ходит ${esc(current?.name)}…`;

  let timer = "";
  if (ctx.online && playing && current && !current.bot) {
    const left = G.turnAt + ctx.turnMs - (Date.now() + S.skew);
    if (left > 0)
      timer = `<div class="timer" title="Время на ход"><i style="--from:${(left / ctx.turnMs).toFixed(3)};animation-duration:${left}ms"></i></div>`;
  }

  let shoutBtn = "";
  if (me && playing) {
    // Нажал «Последняя!» — сразу срабатывают звук, анимация и защита от «Поймать!».
    if (G.vulnerable === you) shoutBtn = `<button class="btn shout hot" data-do="shout">Последняя!</button>`;
    else if (goingToOne && canPick && !me.shout)
      shoutBtn = `<button class="btn shout" data-do="shout" title="Нажмите до того, как останетесь с одной картой">Последняя!</button>`;
  }

  const hand = me ? sortHand(G.hand, side, settings.sort) : [];
  const lastEvent = G.log[G.log.length - 1]?.text || "";

  app.innerHTML =
    header(ctx.tag, hbtn("exit", ctx.online ? "Выйти из комнаты" : "В меню", ICON.exit), true) +
    `<main class="table side-${side}" style="--opps:${opps.length}">
        <section class="opps">${opps.map(seatHtml).join("")}</section>
        <section class="center">
          <button class="pile draw ${myTurn && G.phase === "play" ? "can" : ""} ${nothingToPlay ? "nudge" : ""}" data-do="draw" ${myTurn && G.phase === "play" ? "" : "disabled"} title="Нажмите на колоду, чтобы взять карту">${myTurn && G.phase === "play" ? `<span class="take-tag">${G.pending && G.pending.kind !== "wildcolor" ? `Взять ${G.pending.amount}` : "Взять"}</span>` : ""}
            ${G.drawBack ? cardHtml(G.drawBack, other(side), { cls: "big" }) : `<div class="fc empty big"></div>`}
            <span class="count">${G.drawCount}</span>
            <span class="pile-label">Колода<br><small>видна ${side === "day" ? "ночная" : "дневная"} сторона</small></span>
          </button>
          <div class="info">
            <span class="side-badge">${sideIcon(side)} ${side === "day" ? "День" : "Ночь"}</span>
            <span class="color-chip c-${G.color} ${side}"><i></i>${COLOR_NAMES[G.color]}</span>
            <span class="dir" title="Направление ходов">${G.dir === 1 ? "↻ по часовой" : "↺ против часовой"}</span>
            ${G.pending?.kind === "wildcolor" ? `<span class="pending-badge" title="Игрок тянет карты из колоды, пока не выпадет названный цвет">Тянет до цвета: <b>+${G.pending.amount}</b></span>` : ""}
            ${G.pending && G.pending.kind !== "wildcolor" ? `<span class="pending-badge" title="Следующий перекидывает такой же картой или берёт всё">Штраф копится: <b>+${G.pending.amount}</b></span>` : ""}
            ${G.intercept ? `<span class="mode-badge" title="Режим с перехватом: можно вклиниться точно такой же картой вне очереди">⚡ С перехватом</span>` : ""}
            <span class="round">Раунд ${G.round} · матч до ${G.target}</span>
            <span class="event" aria-live="polite">${esc(lastEvent)}</span>
          </div>
          <div class="pile discard">${cardHtml(G.top, side, { cls: "big top", badge: G.lastPlay?.count > 1 && G.lastPlay.id === G.topId ? `<span class="multi">×${G.lastPlay.count}</span>` : "" })}<span class="count">${G.discardCount}</span><span class="pile-label">Сброс<br><small>сюда кладут карты</small></span></div>
        </section>
        ${
          me && !me.out
            ? `<section class="me ${myTurn ? "turn" : ""} ${fx ? "fresh" : ""}" ${fx}>
          <div class="me-bar">
            ${avatarHtml(me.avatar, "big")}
            ${myTurn ? `<span class="your-turn ${fx ? "fresh" : ""}" ${fx}>Ваш ход!</span>` : ""}
            <div class="me-text"><b>${esc(me.name)}</b> ·${me.score} очк. · ${cardsWord(me.count)}<div class="prompt">${prompt}</div>${timer}</div>
            <span class="grow"></span>
            ${shoutBtn}
            ${G.phase === "color" && myTurn ? `<button class="btn primary" data-do="askColor">Выбрать цвет</button>` : ""}
          </div>
          <div class="hand ${canPick ? "active" : ""} ${hints || G.canIntercept ? "hints" : ""}">${hand
            .map(
              (c) => `<div class="slot">${cardHtml(c, side, {
                id: c.id, ok: hints && c.ok, button: true,
                cls: `${c.id === G.drawnId ? "drawn" : ""} ${S.sel.includes(c.id) ? "sel" : ""}`,
                badge: S.sel.length > 1 && S.sel.includes(c.id) ? `<span class="multi">${S.sel.indexOf(c.id) + 1}</span>` : "",
              })}</div>`,
            )
            .join("")}</div>
        </section>`
            : me?.out
              ? `<section class="me"><div class="me-bar">${avatarHtml(me.avatar, "big")}<div class="me-text"><b>${esc(me.name)}</b> · ${me.score} очк.<div class="prompt">${prompt}</div></div></div></section>`
              : `<section class="me"><p class="prompt">Вы смотрите игру. ${prompt}</p></section>`
        }
    </main>`;

  // Анимации
  // Окно «Ходы» обновляется вживую, пока открыто.
  if (dlg.open && dlg.dataset.kind === "history") {
    const list = dlg.querySelector(".history");
    if (list) list.innerHTML = historyItems(G);
  }
  if (ghost) skyTransition(ghost, side);
  const top = $(".discard .top");
  if (fly && top) {
    const to = top.getBoundingClientRect();
    const from = flyRect || $(".draw")?.getBoundingClientRect();
    if (from) {
      const dx = from.left + from.width / 2 - (to.left + to.width / 2);
      const dy = from.top + from.height / 2 - (to.top + to.height / 2);
      const sc = fly.by === you ? Math.min(1, from.width / to.width) : 0.4;
      top.animate(
        [{ transform: `translate(${dx}px, ${dy}px) scale(${sc}) rotate(-14deg)` }, { transform: "none" }],
        { duration: FLY_MS, easing: "cubic-bezier(.3,.7,.3,1)" },
      );
    }
  }
  // Карты, взятые из колоды, летят из колоды: мне — в руку, соперникам — к их месту за столом.
  if (S.prev && S.prev.key === ctx.key && !ghost && S.prev.counts) animateDraws(G, you, S.prev);
  if (S.prev && S.prev.key === ctx.key && G.lastShout && G.lastShout.n !== S.prev.shoutN) {
    shoutSound();
    shoutFx(G, G.lastShout.by);
  }
  if (S.prev && S.prev.key === ctx.key && G.lastCatch && G.lastCatch.n !== S.prev.catchN) {
    catchSound();
    catchFx(G, G.lastCatch.target);
  }
  S.prev = {
    key: ctx.key,
    side,
    n: G.lastPlay?.n,
    shoutN: G.lastShout?.n || 0,
    catchN: G.lastCatch?.n || 0,
    counts: Object.fromEntries(G.players.map((p) => [p.id, p.count])),
    hand: (G.hand || []).map((c) => c.id),
  };

  afterTable(ctx, myTurn);
}

// Анимация крика «Последняя!» — пиксельный баннер по центру экрана и искры от игрока.
function shoutFx(G, byId) {
  const who = G.players.find((p) => p.id === byId);
  if (!who) return;
  const seat = $(`[data-seat="${byId}"]`) || $(".me");
  if (seat) {
    seat.classList.remove("shout-flash");
    void seat.offsetWidth;
    seat.classList.add("shout-flash");
    setTimeout(() => seat.classList.remove("shout-flash"), 1300);
    const ava = seat.querySelector(".ava") || seat;
    const r = ava.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const colors = ["#ffd54f", "#ff8a6b", "#fff3b0", "#6de38b"];
    for (let i = 0; i < 10; i++) {
      const sp = document.createElement("div");
      sp.className = "shout-spark";
      sp.style.cssText = `left:${cx}px;top:${cy}px;background:${colors[i % colors.length]}`;
      document.body.append(sp);
      const ang = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.3;
      const dist = 36 + Math.random() * 44;
      sp.animate(
        [
          { transform: "translate(-50%, -50%) scale(1.2)", opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px)) scale(0.3)`, opacity: 0 },
        ],
        { duration: 650 + Math.random() * 250, easing: "cubic-bezier(.2,.7,.3,1)", fill: "forwards" },
      ).finished.then(() => sp.remove(), () => sp.remove());
    }
  }
  $(".shout-fx")?.remove();
  const wrap = document.createElement("div");
  wrap.className = "shout-fx";
  wrap.innerHTML = `<div class="shout-banner">${avatarHtml(who.avatar, "sm")}<span><b>${esc(who.name)}</b> — ПОСЛЕДНЯЯ!</span></div>`;
  document.body.append(wrap);
  setTimeout(() => wrap.remove(), 1600);
}

// Анимация поимки забывчивого игрока («Поймать!»).
function catchFx(G, targetId) {
  const victim = G.players.find((p) => p.id === targetId);
  if (!victim) return;
  const seat = $(`[data-seat="${targetId}"]`) || $(".me");
  if (seat) {
    seat.classList.remove("catch-flash");
    void seat.offsetWidth;
    seat.classList.add("catch-flash");
    setTimeout(() => seat.classList.remove("catch-flash"), 1300);
  }
  $(".shout-fx")?.remove();
  const wrap = document.createElement("div");
  wrap.className = "shout-fx";
  wrap.innerHTML = `<div class="catch-banner">${avatarHtml(victim.avatar, "sm")}<span><b>${esc(victim.name)}</b> — ПОЙМАН! +2 карты</span></div>`;
  document.body.append(wrap);
  setTimeout(() => wrap.remove(), 1700);
}

// ---------- Полёт карт из колоды ----------
const FLY_MS = 600;
function flyGhost(html, from, to, delay = 0) {
  if (!from || !to || !html) return;
  const wrap = document.createElement("div");
  wrap.className = "flyer";
  wrap.innerHTML = html;
  const card = wrap.firstElementChild;
  if (!card) return;
  card.style.setProperty("--w", `${from.width}px`);
  card.removeAttribute("data-do");
  wrap.style.cssText = `position:fixed;left:${from.left}px;top:${from.top}px;z-index:35;pointer-events:none`;
  document.body.append(wrap);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const sc = Math.max(0.2, Math.min(1.2, to.width / from.width));
  wrap
    .animate(
      [{ transform: "none", opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(${sc}) rotate(12deg)`, opacity: 0.85 }],
      { duration: FLY_MS, delay, easing: "cubic-bezier(.3,.7,.3,1)", fill: "both" },
    )
    .finished.then(() => wrap.remove(), () => wrap.remove());
}

function animateDraws(G, you, prev) {
  const deckEl = $("#app .draw .fc");
  const deck = deckEl?.getBoundingClientRect();
  if (!deck) return;
  for (const p of G.players) {
    const was = prev.counts[p.id];
    if (was == null || p.count <= was) continue;
    if (p.id === you) {
      // Новые карты в моей руке «прилетают» из колоды по очереди.
      const fresh = (G.hand || []).filter((c) => !prev.hand.includes(c.id));
      fresh.forEach((c, i) => {
        const el = $(`#app .hand [data-card="${c.id}"]`);
        if (!el) return;
        const to = el.getBoundingClientRect();
        const dx = deck.left + deck.width / 2 - (to.left + to.width / 2);
        const dy = deck.top + deck.height / 2 - (to.top + to.height / 2);
        el.animate(
          [{ transform: `translate(${dx}px, ${dy}px) scale(${deck.width / to.width}) rotate(-12deg)`, opacity: 0.9 }, { transform: "none", opacity: 1 }],
          { duration: FLY_MS, delay: i * 110, easing: "cubic-bezier(.3,.7,.3,1)", fill: "backwards" },
        );
      });
    } else {
      // Соперник взял — к нему летят карты из колоды (не больше 10, чтобы не мельтешило).
      const seat = $(`#app [data-seat="${p.id}"] .ava`)?.getBoundingClientRect();
      const n = Math.min(10, p.count - was);
      for (let i = 0; i < n; i++) flyGhost(deckEl.outerHTML, deck, seat, i * 110);
    }
  }
}

// ---------- Закат и рассвет при «Перевороте» ----------
// Поверх нового стола кладётся копия старого: на ней садится солнце (или луна),
// небо темнеет (или светлеет), затем копия растворяется и открывается другая сторона.
const SKY_MS = 2100;
let skyLayer = null;
function skyTransition(ghost, side) {
  skyLayer?.remove();
  const toNight = side === "night";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const { node, rect } = ghost;
  if (!rect.width || !rect.height) return;
  const total = reduced ? 400 : SKY_MS;
  S.fxUntil = Date.now() + total;

  const layer = document.createElement("div");
  layer.className = "sky-fx";
  layer.innerHTML = `<div class="sky-frame" style="left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px">
      <div class="sky-old"></div>
      <div class="sky-tint warm ${toNight ? "dusk" : "dawn"}"></div>
      <div class="sky-tint dark"></div>
      <div class="sky-body out ${toNight ? "sun" : "moon"}">${sideIcon(toNight ? "day" : "night")}</div>
      <div class="sky-body in ${toNight ? "moon" : "sun"}">${sideIcon(toNight ? "night" : "day")}</div>
      <div class="sky-ground"></div>
    </div>`;
  node.removeAttribute("style");
  node.setAttribute("inert", "");
  layer.querySelector(".sky-old").append(node);
  document.body.append(layer);
  skyLayer = layer;

  const $l = (s) => layer.querySelector(s);
  const opts = (delay, duration, easing = "ease-in-out") => ({ delay, duration, easing, fill: "both" });
  if (reduced) {
    $l(".sky-frame").animate([{ opacity: 1 }, { opacity: 0 }], opts(0, total)).finished.then(() => layer.remove());
    return;
  }
  const h = rect.height;
  $l(".sky-ground").animate([{ opacity: 0 }, { opacity: 1 }], opts(0, 350));
  // 1. Уходящее светило опускается за горизонт (низ стола).
  $l(".out").animate(
    [{ transform: `translate(-50%, ${h * 0.08}px)`, opacity: 1 }, { transform: `translate(-50%, ${h * 0.95}px)`, opacity: 1 }],
    opts(0, 1300, "cubic-bezier(.45,0,.75,1)"),
  );
  // 2. Небо окрашивается: закат — оранжево-малиновым, рассвет — розово-золотым.
  $l(".warm").animate([{ opacity: 0 }, { opacity: 0.75, offset: 0.45 }, { opacity: toNight ? 0.25 : 0.6 }], opts(0, 1500));
  // 3. Темнеет (ночью) или светлеет (утром) старый стол.
  $l(".dark").animate(
    toNight ? [{ opacity: 0 }, { opacity: 0.85 }] : [{ opacity: 0.55 }, { opacity: 0 }],
    opts(200, 1300),
  );
  $l(".sky-old").animate(
    toNight
      ? [{ filter: "none" }, { filter: "brightness(.55) saturate(.7) hue-rotate(-15deg)" }]
      : [{ filter: "brightness(.8)" }, { filter: "brightness(1.25) saturate(1.1)" }],
    opts(0, 1400),
  );
  // 4. Восходит новое светило, а старый стол растворяется — под ним уже другая сторона.
  $l(".in").animate(
    [{ transform: `translate(-50%, ${h * 0.9}px)`, opacity: 0 }, { transform: `translate(-50%, ${h * 0.1}px)`, opacity: 1 }],
    opts(1000, 900, "cubic-bezier(.2,.8,.3,1)"),
  );
  $l(".sky-frame").animate([{ opacity: 1 }, { opacity: 1, offset: 0.68 }, { opacity: 0 }], opts(0, total)).finished.then(() => {
    layer.remove();
    if (skyLayer === layer) skyLayer = null;
  });
}

// Диалоги (цвет, итоги раунда) не перекрывают закат — открываются после него.
function afterFx(fn) {
  const wait = (S.fxUntil || 0) - Date.now();
  if (wait > 0) setTimeout(fn, wait);
  else fn();
}

function afterTable(ctx, myTurn) {
  const { G } = ctx;
  const askKey = `${ctx.key}:${G.round}:${G.lastPlay?.n}`;
  if (myTurn && G.phase === "color" && S.colorAsked !== askKey) {
    S.colorAsked = askKey;
    afterFx(() => askColor(G.side));
  }
  if (G.phase === "roundover" || G.phase === "matchover") {
    const key = `${ctx.key}:${G.round}:${G.phase}`;
    if (S.resultShown !== key) {
      S.resultShown = key;
      afterFx(() => showResult(ctx));
    }
  } else closeDialog("result");
}

function askColor(side) {
  pickColor(side, "Сверху оказалась карта «Любой цвет» — выберите цвет").then((color) => {
    if (color) doAction("color", { color });
  });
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
// Диалог-вопрос: кнопки с data-pick возвращают своё значение, закрытие — null.
function ask(kind, html) {
  return new Promise((resolve) => {
    if (dialogResolve) dialogResolve(null);
    openDialog(kind, html);
    dialogResolve = resolve;
  });
}
dlg.addEventListener("close", () => {
  // Событие close приходит с задержкой: если уже открыт следующий диалог — это не его отмена.
  if (dlg.open) return;
  if (dialogResolve) {
    const r = dialogResolve;
    dialogResolve = null;
    r(null);
  }
});
dlg.addEventListener("click", (e) => {
  if (e.target === dlg && dlg.dataset.kind !== "result") return dlg.close();
  const b = e.target.closest("[data-pick]");
  if (!b || !dialogResolve) return;
  const r = dialogResolve;
  dialogResolve = null;
  dlg.close();
  r(b.dataset.pick);
});

function pickColor(side, title = "Какой цвет назовёте?") {
  return ask(
    "color",
    `<h2>${title}</h2>
    <div class="colors">${COLORS[side]
      .map((c) => `<button class="color-btn ${side} c-${c}" data-pick="${c}"><i></i>${COLOR_NAMES[c]}</button>`)
      .join("")}</div>
    <button class="btn small" data-do="closeDialog">Отмена</button>`,
  );
}

// Последние ходы — сверху самые новые. Начало раунда и перевороты выделены.
function historyItems(G) {
  return [...G.log]
    .reverse()
    .map((l) => {
      const cls = l.text.startsWith("Раунд ") ? "round-start" : l.text.startsWith("Всё переворачивается") ? "flip" : "";
      return `<li class="${cls}">${esc(l.text)}</li>`;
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
    <label class="check"><input type="checkbox" id="setHints" ${settings.hints ? "checked" : ""} />
      <span><b>Подсвечивать карты, которые можно положить</b><br><small class="muted">Если выключить, все карты выглядят одинаково — ищите ходы сами.</small></span></label>
    <label class="check"><input type="checkbox" id="setSound" ${settings.sound ? "checked" : ""} />
      <span><b>Звуковой сигнал, когда наступает мой ход</b></span></label>
    <label class="setting" style="display:flex;flex-direction:column;gap:6px"><b>Громкость музыки во время партии</b>
      <span style="display:flex;align-items:center;gap:10px"><input type="range" id="setMusicVol" min="0" max="100" step="5" value="${settings.musicVolume}" style="flex:1" /><output style="min-width:4em">${settings.musicVolume ? settings.musicVolume + "%" : "выкл."}</output></span></label>
    <div class="setting">
      <b>Сортировка карт в руке</b>
      <div class="seg" role="group">
        <button class="${settings.sort === "color" ? "on" : ""}" data-do="setSort" data-v="color" aria-pressed="${settings.sort === "color"}">По цвету</button>
        <button class="${settings.sort === "value" ? "on" : ""}" data-do="setSort" data-v="value" aria-pressed="${settings.sort === "value"}">По значению</button>
      </div>
    </div>
    <p class="muted">Настройки сохраняются в этом браузере.</p>
    <div class="dialog-actions"><button class="btn primary" data-do="closeDialog">Готово</button></div>`,
  );
}

function showResult(ctx) {
  const { G } = ctx;
  const res = G.result;
  if (!res) return;
  const winner = G.players.find((p) => p.id === res.winner);
  const loser = res.loser ? G.players.find((p) => p.id === res.loser) : null;
  const over = G.phase === "matchover";
  const champion = G.players.find((p) => p.id === G.champion);
  const rows = G.players
    .map((p) => {
      const r = res.rows.find((x) => x.id === p.id) || { cards: 0, points: 0 };
      const cls = p.id === res.winner ? "win" : p.id === res.loser ? "lose" : "";
      return `<tr class="${cls}"><td><span class="who">${avatarHtml(p.avatar, "sm")}${esc(p.name)}${p.id === ctx.you ? " (вы)" : ""}</span></td><td>${r.cards}</td><td>${p.id === res.winner ? `+${res.points}` : r.points}</td><td><b>${p.score}</b></td></tr>`;
    })
    .join("");
  let buttons;
  if (!over) {
    buttons = `<button class="btn primary" data-do="nextRound">Следующий раунд</button>`;
    if (ctx.online) buttons += `<p class="muted">Начнётся сам через ${Math.round(ctx.pauseMs / 1000)} секунд.</p>`;
  } else if (!ctx.online) {
    buttons = `<button class="btn primary" data-do="practiceAgain">Сыграть ещё</button><button class="btn" data-do="home">В меню</button>`;
  } else if (ctx.you === ctx.host) {
    buttons = `<button class="btn primary" data-do="toLobby">Новый матч (в лобби)</button>`;
  } else {
    buttons = `<p class="muted">Ждём, пока хозяин комнаты начнёт новый матч…</p>`;
  }
  openDialog(
    "result",
    `<h2>${over ? `🏆 ${esc(champion?.name)} — победа в матче!` : `${esc(winner?.name)} выигрывает раунд ${G.round}`}</h2>
    <p class="muted">${over ? `Набрано ${champion?.score} очков из ${G.target}.` : loser ? `${esc(loser.name)} остаётся последним с картами. Победитель раунда получает ${res.points} очк. (матч до ${G.target}).` : `Победитель раунда получает очки за карты, оставшиеся у соперников. Матч — до ${G.target} очков.`}</p>
    <table class="result"><thead><tr><th>Игрок</th><th>Карт</th><th>За раунд</th><th>Всего</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="dialog-actions">${buttons}</div>`,
  );
}

function showRules() {
  openDialog(
    "rules",
    `<h2>Правила ${TITLE}</h2>
    <div class="rules">
      <p><b>Цель.</b> Сбросить все карты. Кто остался без карт — выходит из раунда, остальные продолжают играть, пока с картами не останется последний игрок. Победитель раунда (вышедший первым) получает очки за карты, оставшиеся на руках. Матч длится до 500 очков (можно выбрать 250 или 1000).</p>
      <p><b>Режим с перехватом.</b> Если перед стартом включён перехват, любой игрок вне очереди может положить карту, полностью совпадающую с верхней картой сброса (и цвет, и значение). Очередь хода продолжается от перехватчика.</p>
      <p><b>Колода</b> — 112 двусторонних карт, каждому раздаётся по 7. Играют от 2 до 10 человек.</p>
      <p><b>Ход.</b> Положите карту того же цвета, того же числа или того же действия, что лежит сверху. Нечем ходить — возьмите карту; если она подходит, её нужно сразу сыграть.</p>
      <p><b>Как ходить.</b> Нажмите на карту — она поднимется. Нажмите на неё ещё раз — и она ляжет в сброс. Чтобы взять карту, нажмите на колоду.</p>
      <p><b>Одинаковые карты.</b> Если у вас несколько карт одного цвета и значения (например, две «7 редстоун»), выберите их все и положите за один ход. Игра не подсказывает, что у вас есть пара, — заметить её ваша задача. Действия срабатывают за каждую карту: два «+1» — это +2, два «Пропуска» пропускают двоих.</p>
      <p><b>Штраф можно перекинуть.</b> Вам кинули +1, +5 или «Любой цвет +2»? Положите такую же карту — и штраф копится дальше:
      на +1 кладут +1, и следующий уже должен взять 2, и так пока у кого-то не найдётся такой карты. Тот берёт всё накопленное и пропускает ход.
      «Тяни до цвета» не копится.</p>
      <p><b>Две стороны.</b> Свою руку вы видите активной стороной, а у соперников и у колоды — обратную. Это подсказка: видно, что у кого окажется после переворота.</p>
      <h3>${sideIcon("day")} День — редстоун, золото, изумруд, лазурит</h3>
      <ul>
        <li><b>+1</b> — следующий берёт 1 карту и пропускает ход.</li>
        <li><b>Пропуск</b> — следующий пропускает ход.</li>
        <li><b>Разворот</b> — меняет направление (вдвоём работает как пропуск).</li>
        <li><b>Любой цвет</b> — вы называете цвет. <b>Любой цвет +2</b> — плюс следующий берёт 2 и пропускает ход.</li>
      </ul>
      <h3>${sideIcon("night")} Ночь — кварц, железо, медь, аметист</h3>
      <ul>
        <li><b>+5</b> — следующий берёт 5 карт и пропускает ход.</li>
        <li><b>Пропуск всех</b> — все пропускают, вы ходите ещё раз.</li>
        <li><b>Разворот</b>, <b>Любой цвет</b> — как днём.</li>
        <li><b>Тяни до цвета</b> — вы называете цвет, следующий тянет карты, пока не вытянет этот цвет, и пропускает ход.</li>
      </ul>
      <p><b>Переворот</b> есть на обеих сторонах: переворачиваются все руки, колода и сброс, и игра продолжается другой стороной.</p>
      <p><b>«Последняя!»</b> Если после хода у вас останется одна карта — в свой ход нажмите «Последняя!», а потом кладите карту. Забыли — любой соперник может нажать «Поймать!», пока следующий игрок не сходил, и вы возьмёте 2 карты.</p>
      <p><b>Очки.</b> Числа — по номиналу; +1 — 10; +5, пропуск, разворот, переворот — 20; пропуск всех — 30; любой цвет — 40; любой цвет +2 — 50; тяни до цвета — 60.</p>
      <p class="muted">В онлайне на ход даётся 45 секунд, потом за игрока берётся карта автоматически.</p>
    </div>
    <div class="dialog-actions"><button class="btn primary" data-do="closeDialog">Понятно</button></div>`,
  );
}

let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
}

// ---------- Тренировка с ботами ----------
let botTimer;
function savePractice() {
  store.set("practice", S.practice);
}
function startPractice(bots, target, intercept = false) {
  const names = [...PRACTICE_BOTS].sort(() => Math.random() - 0.5).slice(0, bots);
  const taken = [S.avatar];
  const seats = [{ id: "me", name: S.name || "Вы", avatar: S.avatar }];
  names.forEach((n, i) => {
    const avatar = freeAvatar(taken);
    taken.push(avatar);
    seats.push({ id: "bot" + i, name: n, bot: true, avatar });
  });
  S.practice = { g: newMatch(seats, { target, intercept }), bots, target, intercept };
  S.prev = null;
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
function tickBots() {
  clearTimeout(botTimer);
  if (S.screen !== "practice") return;
  const g = S.practice.g;
  if (g.phase === "roundover" || g.phase === "matchover") return;
  const cur = g.players[g.turn];
  const jumper =
    g.intercept && g.phase === "play" && !g.pending
      ? g.players.map((q) => (q !== cur && q.bot && !q.out ? [q, botAction(g, q.id, { allowIntercept: true })] : null)).find((x) => x?.[1])
      : null;
  if (!cur.bot) {
    if (!jumper || Math.random() >= 0.55) return;
    const wait = Math.max(400, 2400 + Math.max(0, (S.fxUntil || 0) - Date.now()));
    botTimer = setTimeout(() => {
      if (S.screen !== "practice" || g.players[g.turn].id !== cur.id) return;
      try {
        act(g, jumper[0].id, jumper[1].action, jumper[1].payload);
      } catch {}
      savePractice();
      render();
      tickBots();
    }, wait);
    return;
  }
  // Темп ботов — чтобы успевать видеть, как летят карты.
  const pause = (g.phase === "drawn" ? 900 : 1300) + Math.max(0, (S.fxUntil || 0) - Date.now());
  botTimer = setTimeout(
    () => {
      if (jumper && Math.random() < 0.35) {
        try {
          act(g, jumper[0].id, jumper[1].action, jumper[1].payload);
          savePractice();
          render();
          tickBots();
          return;
        } catch {}
      }
      const move = botAction(g, cur.id);
      if (move) {
        try {
          act(g, cur.id, move.action, move.payload);
        } catch (e) {
          console.error(e);
          act(g, cur.id, g.phase === "drawn" ? "pass" : "draw");
        }
      }
      savePractice();
      render();
      tickBots();
    },
    pause,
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
  if (S.data && S.data.room === d.room && d.rev < S.data.rev) return; // устаревший ответ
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

let pollTimer;
let pollFails = 0;
function stopPolling() {
  clearTimeout(pollTimer);
}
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
  S.prev = null;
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
    toast("Введите имя");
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
  S.prev = null;
  history.replaceState(null, "", location.pathname);
  closeDialog();
  render();
}

// ---------- Действия ----------
async function doAction(action, payload = {}) {
  if (S.busy) return;
  S.busy = true;
  try {
    if (S.screen === "practice") {
      act(S.practice.g, "me", action, payload);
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

// Клик по карте выбирает её. Одинаковые карты (цвет + значение) добавляются к выбору,
// другая карта — заменяет выбор. Повторный клик по выбранной карте кладёт выбранное.
function onCard(el) {
  const ctx = currentView();
  if (!ctx) return;
  const { G, you } = ctx;
  const id = Number(el.dataset.card);
  const c = G.hand.find((x) => x.id === id);
  if (!c) return;
  const me = G.players.find((p) => p.id === you);
  if (me?.out) return toast("Вы уже вышли из этого раунда");
  const myTurn = G.turn === you && (G.phase === "play" || G.phase === "drawn");
  const canJump = !myTurn && G.intercept && G.phase === "play" && !G.pending && c.ok;
  if (!myTurn && !canJump) return toast("Сейчас не ваш ход");
  if (myTurn && G.phase === "drawn" && id !== G.drawnId) return toast("Нужно сыграть взятую карту");
  if (S.sel.includes(id)) return playSelected();
  const first = G.hand.find((x) => x.id === S.sel[0]);
  if (first && G.phase === "play" && same(first, c)) S.sel.push(id);
  else {
    if ((settings.hints || !myTurn) && !c.ok) return toast("Эта карта сюда не подходит");
    S.sel = [id];
  }
  render();
}

async function playSelected() {
  const ctx = currentView();
  if (!ctx || !S.sel.length) return;
  const { G, you } = ctx;
  const first = G.hand.find((x) => x.id === S.sel[0]);
  if (!first) return;
  if (!first.ok) {
    S.sel = [];
    render();
    return toast("Эта карта сюда не подходит");
  }
  let color;
  if (WILDS.has(first.k)) {
    color = await pickColor(G.side);
    if (!color) return;
  }
  S.flyFrom = $(`.hand [data-card="${first.id}"]`)?.getBoundingClientRect() || null;
  const cards = S.sel.slice(1);
  S.sel = [];
  doAction("play", { card: first.id, cards, color });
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
    if (S.screen === "online" && S.data) {
      if (!confirm("Выйти в меню? Вы останетесь в комнате и сможете вернуться по ссылке.")) return;
    }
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
  playSel: () => playSelected(),
  clearSel: () => {
    S.sel = [];
    render();
  },
  closeDialog: () => closeDialog(),
  avChar: (b) => setAvatar({ ch: Number(b.dataset.i) }),
  avColor: (b) => setAvatar({ color: Number(b.dataset.i) }),
  practice: () => {
    if (!readName()) return;
    startPractice(Number($("#botsSel").value), Number($("#targetSel").value), !!$("#interceptChk")?.checked);
  },
  resume: () => {
    S.practice = store.get("practice");
    S.prev = null;
    S.resultShown = null;
    openPractice();
  },
  practiceAgain: () => {
    closeDialog();
    startPractice(S.practice.bots, S.practice.target, !!S.practice.intercept);
  },
  create: async () => {
    if (!readName()) return;
    try {
      S.room = null;
      S.key = null;
      const d = await api({ action: "create", name: S.name, avatar: S.avatar, intercept: !!$("#interceptChk")?.checked });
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
  addBot: () => doAction("addBot"),
  kick: (b) => doAction("kick", { id: b.dataset.id }),
  start: () => doAction("start"),
  toLobby: () => {
    closeDialog();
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
  exit: () => {
    if (S.screen === "online") return handlers.leave();
    goHome();
  },
  draw: () => doAction("draw"),
  pass: () => doAction("pass"),
  arm: () => {
    S.shoutArmed = !S.shoutArmed;
    render();
  },
  shout: () => doAction("shout"),
  askColor: () => {
    const ctx = currentView();
    if (ctx) askColor(ctx.G.side);
  },
  catch: (b) => doAction("catch", { target: b.dataset.id }),
  nextRound: () => {
    closeDialog();
    doAction("next");
  },
};

document.addEventListener("click", (e) => {
  const cardEl = e.target.closest(".hand [data-card]");
  if (cardEl) return onCard(cardEl);
  const b = e.target.closest("[data-do]");
  if (!b || b.disabled) return;
  handlers[b.dataset.do]?.(b, e);
});
// Ползунок громкости музыки: меняется сразу, пока двигаешь.
document.addEventListener("input", (e) => {
  if (e.target.id !== "setMusicVol") return;
  settings.musicVolume = Number(e.target.value) || 0;
  const out = e.target.nextElementSibling;
  if (out) out.textContent = settings.musicVolume ? settings.musicVolume + "%" : "выкл.";
  saveSettings();
  updateMusic();
});
document.addEventListener("change", (e) => {
  if (e.target.id === "roomTarget") doAction("target", { value: Number(e.target.value) });
  if (e.target.id === "roomIntercept") doAction("intercept", { value: e.target.checked });
  if (e.target.id === "interceptChk") {
    settings.intercept = e.target.checked;
    saveSettings();
  }
  if (e.target.id === "setSound") {
    settings.sound = e.target.checked;
    saveSettings();
    if (settings.sound) chime();
  }
  if (e.target.id === "setHints") {
    settings.hints = e.target.checked;
    saveSettings();
    if (currentView()) render();
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "nameInput") store.set("name", (S.name = e.target.value.trim().slice(0, 20)));
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && S.sel.length && !dlg.open) {
    S.sel = [];
    render();
  }
  if (e.key !== "Enter") return;
  if (e.target.id === "codeInput") handlers.joinCode();
  else if (e.target.id === "nameInput" && S.screen === "join") handlers.joinRoom();
});

// ---------- Старт ----------
document.title = TITLE;
const code = new URLSearchParams(location.search).get("room")?.toUpperCase();
if (code && /^[A-Z0-9]{6}$/.test(code)) {
  const key = store.get("key:" + code);
  if (key) enterRoom(code, key, null);
  else openJoin(code);
} else render();
