// «ПОДВАЛ» — интерфейс. Вся игра идёт на сервере (/api/podval), браузер только показывает и отправляет ходы.
import { AVATAR_COLORS, MAX_PLAYERS, MIN_PLAYERS, TALK_OPTIONS, plural } from "./podval-game.mjs";
import { CATS, CAT_NAMES, SPECIALS, SPECIAL_NEEDS, TAGS } from "./podval-data.mjs";

const API = "/api/podval";
const TITLE = "ПОДВАЛ";

const $ = (sel, root = document) => root.querySelector(sel);
const app = $("#app");
const dlg = $("#dlg");

const store = {
  get(k) {
    try { return JSON.parse(localStorage.getItem("podval:" + k)); } catch { return null; }
  },
  set(k, v) {
    try { localStorage.setItem("podval:" + k, JSON.stringify(v)); } catch {}
  },
  del(k) {
    try { localStorage.removeItem("podval:" + k); } catch {}
  },
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const yearsWord = (n) => `${n} ${plural(n, "год", "года", "лет")}`;
const placesWord = (n) => `${n} ${plural(n, "место", "места", "мест")}`;
const minutes = (ms) => (ms % 60000 ? `${ms / 1000} сек` : `${ms / 60000} мин`);

// ---------- Звуки (синтезируются в браузере) ----------
const settings = { sound: true, ...(store.get("settings") || {}) };
let audioCtx = null;
function tone(freqs, type = "triangle", len = 0.16, vol = 0.08) {
  if (!settings.sound) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const c = audioCtx;
    const t0 = c.currentTime;
    freqs.forEach((f, i) => {
      const o = c.createOscillator();
      const gn = c.createGain();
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
const sfx = {
  phase: () => tone([523, 784]),
  vote: () => tone([392, 523, 659], "square", 0.12, 0.05),
  out: () => tone([330, 247, 165], "sawtooth", 0.22, 0.06),
  win: () => tone([523, 659, 784, 1047], "triangle", 0.18, 0.08),
};

const S = {
  screen: "home",
  name: store.get("name") || "",
  color: Number.isInteger(store.get("color")) ? store.get("color") : Math.floor(Math.random() * AVATAR_COLORS.length),
  room: null,
  key: null,
  data: null,
  peek: null,
  skew: 0,
  busy: false,
  sideOpen: false,
  sideTab: "chat",
  draft: "",
  chatSeen: 0,
  lastN: null,
  lastPhase: null,
  hideOut: false,
};

// Иллюстрированные иконки из ./art/ (нарезаны из общего 4×4 спрайта).
const artUrl = (name) => new URL(`./art/${name}.png`, import.meta.url).href;
const artImg = (name, cls = "art-ic", alt = "") => `<img class="${cls}" src="${artUrl(name)}" alt="${esc(alt)}" decoding="async" />`;

// ---------- Значки ----------
const svg = (body, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ${extra}>${body}</svg>`;
const ICON = {
  prof: svg('<rect x="3" y="7.5" width="18" height="12.5" rx="2"/><path d="M9 7.5V5.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5.5v2M3 12.5h18M11 12.5v2h2v-2"/>'),
  bio: svg('<circle cx="12" cy="7" r="3.6"/><path d="M4.5 21c0-4.3 3.3-7.5 7.5-7.5s7.5 3.2 7.5 7.5"/>'),
  health: svg('<path d="M12 20.5s-7.5-4.7-7.5-10.4A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.8c0 5.7-7.5 10.4-7.5 10.4z"/><path d="M7.5 12h2.3l1.2-2.3 2 4.6 1.2-2.3h2.3"/>'),
  hobby: svg('<path d="M12 3.2a8.8 8.8 0 1 0 0 17.6c1.4 0 2-1 2-1.9s-1-1.4-1-2.4 1-1.6 2-1.6h2.2a3.8 3.8 0 0 0 3.8-3.8c0-4.4-4-7.9-9-7.9z"/><circle cx="7.4" cy="11" r="1.1" fill="currentColor"/><circle cx="10" cy="7.1" r="1.1" fill="currentColor"/><circle cx="14.8" cy="7.4" r="1.1" fill="currentColor"/>'),
  phobia: svg('<path d="M5 20.5V11a7 7 0 0 1 14 0v9.5l-2.4-1.8-2.3 1.8-2.3-1.8-2.3 1.8-2.3-1.8z"/><circle cx="9.5" cy="11" r="1.1" fill="currentColor"/><circle cx="14.5" cy="11" r="1.1" fill="currentColor"/>'),
  bag: svg('<rect x="3.5" y="8" width="17" height="12.5" rx="2"/><path d="M9 8V5.5a3 3 0 0 1 6 0V8M7.5 8v12.5M16.5 8v12.5"/>'),
  fact: svg('<rect x="4.5" y="10" width="15" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="14.6" r="1.3"/><path d="M12 15.9v2"/>'),
  star: svg('<path d="M12 3.2l2.6 5.5 6 .7-4.4 4.1 1.2 6-5.4-3-5.4 3 1.2-6-4.4-4.1 6-.7z"/>'),
  valve: svg('<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="2.6"/><path d="M12 3.8v5.6M12 14.6v5.6M3.8 12h5.6M14.6 12h5.6"/>'),
  hazard: svg('<path d="M12 3 2.5 19.5h19z"/><path d="M12 9.5v4.5"/><circle cx="12" cy="16.8" r="0.6" fill="currentColor"/>'),
  eye: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),
  shield: svg('<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8 7.5 9.5 4.3-1.5 7.5-4.9 7.5-9.5V6z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>'),
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  lock: svg('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
  chat: svg('<path d="M4 5.5h16v10.5H9.5L5 20v-4H4z"/>'),
  send: svg('<path d="M4 12 20 4l-4 16-4-7z"/><path d="m12 13 8-9"/>'),
  theme: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M10.3 3h3.4l.5 2.4 1.9.8 2-1.4 2.4 2.4-1.4 2 .8 1.9 2.4.5v3.4l-2.4.5-.8 1.9 1.4 2-2.4 2.4-2-1.4-1.9.8-.5 2.4h-3.4l-.5-2.4-1.9-.8-2 1.4-2.4-2.4 1.4-2-.8-1.9L3 13.7v-3.4l2.4-.5.8-1.9-1.4-2 2.4-2.4 2 1.4 1.9-.8z"/>'),
  book: svg('<path d="M3 5.5q4.5-2 9 1 4.5-3 9-1v13q-4.5-2-9 1-4.5-3-9-1z"/><path d="M12 6.5v13"/>'),
  exit: svg('<path d="M14 4H5v16h9M10 12h10M16.5 8.5 20 12l-3.5 3.5"/>'),
  next: svg('<path d="m6 5 7 7-7 7M13 5l7 7-7 7"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
};

function hbtn(action, label, icon, extra = "") {
  return `<button class="quiet hb" data-do="${action}" title="${label}" aria-label="${label}">${icon}<span class="lbl">${label}</span>${extra}</button>`;
}
function header(tag = "", { exit = false, side = false } = {}) {
  const unread = side ? unreadCount() : 0;
  return `<header class="bar"><div class="bar-in">
    <span data-platform-nav="podval"></span>
    <button class="brand" data-do="home" title="Главное меню"><span class="mark">${ICON.valve}</span><span class="brand-text">${TITLE}</span></button>
    ${tag ? `<span class="tag">${tag}</span>` : ""}
    <span class="grow"></span>
    ${side ? `<button class="quiet hb side-toggle" data-do="side" title="Чат" aria-label="Чат">${ICON.chat}<span class="lbl">Чат</span>${unread ? `<i class="badge">${unread}</i>` : ""}</button>` : ""}
    ${exit ? hbtn("leave", "Выйти", ICON.exit) : ""}
    ${hbtn("settings", "Настройки", ICON.gear)}
    ${hbtn("rules", "Правила", ICON.book)}
    <button class="quiet icon" id="themeToggle" title="Сменить тему" aria-label="Сменить тему">${ICON.theme}</button>
  </div></header>`;
}
// Личная аватарка и значки игрока из профиля платформы (если есть) — см. /platform/profile.mjs.
const badgeHtml = (name, color, cls = "") => {
  const key = "col:" + color;
  const face = window.lcFaces?.[key];
  const html = face ? `<span class="tok ${cls}"><img src="${esc(face)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block"></span>` : gameBadgeHtml(name, color, cls);
  return window.lcMedals ? window.lcMedals(key, html) : html;
};
const gameBadgeHtml = (name, color, cls = "") =>
  `<span class="tok ${cls}" style="--pc:${(AVATAR_COLORS[color] || AVATAR_COLORS[0]).hex}">${esc((name || "?").replace(/^Бот\s+/, "").slice(0, 1).toUpperCase())}</span>`;
function colorPicker(sel, taken = []) {
  const used = new Set(taken);
  return `<div class="pick-label">Цвет фишки</div><div class="pick-colors">${AVATAR_COLORS.map(
    (c, i) => `<button class="pick-col ${sel === i ? "on" : ""}" style="--pc:${c.hex}" data-do="color" data-i="${i}" ${used.has(i) ? "disabled" : ""} title="${c.name}" aria-label="${c.name}"></button>`,
  ).join("")}</div>`;
}

// ---------- Отрисовка ----------
function render() {
  // Сохраняем то, что человек набирает и где был курсор: экран перерисовывается целиком.
  const ae = document.activeElement;
  const focus = ae?.id && ae.tagName === "INPUT" ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd } : null;
  const list = $(".msgs");
  const atBottom = !list || list.scrollTop + list.clientHeight >= list.scrollHeight - 30;
  const listTop = list?.scrollTop;

  if (S.screen === "home") renderHome();
  else if (S.screen === "join") renderJoin();
  else if (S.screen === "online") {
    const d = S.data;
    if (!d) app.innerHTML = header(`Комната ${esc(S.room)}`) + `<main class="center-msg"><p>Подключаемся…</p></main>`;
    else if (!d.game) renderLobby(d);
    else renderGame(d);
  }

  const chat = $("#chatInput");
  if (chat) chat.value = S.draft;
  if (focus) {
    const el = document.getElementById(focus.id);
    if (el) {
      el.focus({ preventScroll: true });
      try { el.setSelectionRange(focus.s, focus.e); } catch {}
    }
  }
  const nl = $(".msgs");
  if (nl) nl.scrollTop = atBottom ? nl.scrollHeight : listTop;
  updateTimers();
}

function renderHome() {
  closeDialog();
  document.title = TITLE;
  app.innerHTML =
    header() +
    `<main class="home">
      <section class="hero">
        <div class="hero-mark">${ICON.valve}</div>
        <h1>ПОДВАЛ</h1>
        <p class="slogan">Мест на всех не хватит</p>
        <p>Наверху катастрофа, внизу — подвал, а мест в нём вдвое меньше, чем вас. У каждого тайные карты: профессия, здоровье, хобби, фобия, багаж и факт о себе.
        Раунд за раундом открывайте карты, доказывайте, что вы нужнее всех, и голосуйте, кто останется снаружи. В конце игра посчитает, выжил ли ваш подвал.</p>
        <ul class="steps">
          <li><b>4–12 игроков</b> — каждый со своего телефона</li>
          <li><b>Говорите голосом</b> вживую или в Discord — или пишите в чат игры</li>
          <li><b>Не хватает людей?</b> Добавьте ботов</li>
        </ul>
      </section>
      <section class="panel setup">
        <label class="field">Ваше имя
          <input id="nameInput" maxlength="20" autocomplete="nickname" placeholder="Как вас называть?" value="${esc(S.name)}" />
        </label>
        ${colorPicker(S.color)}
        <button class="btn primary big" data-do="create">Создать комнату</button>
        <div class="or">или войдите по коду</div>
        <div class="join-row">
          <input id="codeInput" maxlength="6" placeholder="Код комнаты" autocapitalize="characters" spellcheck="false" />
          <button class="btn" data-do="joinCode">Войти</button>
        </div>
      </section>
    </main>`;
}

function renderJoin() {
  const taken = (S.peek?.seats || []).map((s) => s.color);
  if (taken.includes(S.color)) S.color = AVATAR_COLORS.map((_, i) => i).find((i) => !taken.includes(i)) ?? 0;
  app.innerHTML =
    header(`Комната ${esc(S.room)}`) +
    `<main class="home narrow">
      <section class="panel setup">
        <h2>Вход в комнату <code>${esc(S.room)}</code></h2>
        ${S.peek?.game ? `<p class="warn">Там уже идёт игра — войти можно, когда хозяин вернётся в комнату.</p>` : ""}
        <label class="field">Ваше имя
          <input id="nameInput" maxlength="20" autocomplete="nickname" placeholder="Как вас называть?" value="${esc(S.name)}" />
        </label>
        ${colorPicker(S.color, taken)}
        <button class="btn primary big" data-do="joinRoom">Войти</button>
        <button class="btn" data-do="home">В главное меню</button>
      </section>
    </main>`;
}

const winsLine = (wins, id) => (wins?.[id] ? ` <em class="wins" title="Побед">★${wins[id]}</em>` : "");

function renderLobby(d) {
  closeDialog("result");
  document.title = TITLE;
  const isHost = d.you === d.host;
  const link = `${location.origin}${location.pathname}?room=${d.room}`;
  const mine = d.seats.find((s) => s.id === d.you);
  const taken = d.seats.filter((s) => s.id !== d.you).map((s) => s.color);
  const n = d.seats.length;
  markSeen(d, false);
  app.innerHTML =
    header(`Комната ${esc(d.room)}`, { exit: true, side: true }) +
    `<main class="with-side">
      <div class="lobby">
        <section class="panel">
          <h2>Комната <code class="code">${esc(d.room)}</code></h2>
          <p class="muted">Отправьте друзьям ссылку — они войдут, указав имя.</p>
          <div class="join-row"><input readonly id="linkInput" value="${esc(link)}" /><button class="btn" data-do="copy">Копировать</button></div>
          <h3>Игроки ${n}/${MAX_PLAYERS} <small class="muted">· в подвале будет ${placesWord(Math.floor(Math.max(n, MIN_PLAYERS) / 2))}</small></h3>
          <ul class="seats">${d.seats
            .map(
              (s) => `<li>${badgeHtml(s.name, s.color)}<span class="grow">${esc(s.name)}${s.bot ? " <em>· бот</em>" : ""}${s.id === d.you ? " <em>(вы)</em>" : ""}${s.id === d.host ? " <em>· хозяин</em>" : ""}${winsLine(d.wins, s.id)}</span>
                ${isHost && s.id !== d.host ? `<button class="quiet" data-do="kick" data-id="${s.id}">Убрать</button>` : ""}</li>`,
            )
            .join("")}</ul>
          ${
            isHost
              ? `<label class="field inline">Время на речь каждого
                  <select id="talkSel">${TALK_OPTIONS.map((ms) => `<option value="${ms}" ${ms === d.talkMs ? "selected" : ""}>${minutes(ms)}</option>`).join("")}</select>
                </label>
                <div class="row">
                  <button class="btn" data-do="addBot" ${n >= MAX_PLAYERS ? "disabled" : ""}>+ Бот</button>
                  <button class="btn primary" data-do="start" ${n < MIN_PLAYERS ? "disabled" : ""}>Начать игру</button>
                </div>
                ${n < MIN_PLAYERS ? `<p class="muted small">Нужно минимум ${MIN_PLAYERS} игрока. Не хватает — добавьте ботов: они открывают карты и голосуют, но не спорят.</p>` : ""}`
              : `<p class="muted">Обсуждение по очереди, на речь каждого: ${minutes(d.talkMs)}.</p><p class="wait">Ждём, пока хозяин начнёт игру…</p>`
          }
        </section>
        ${mine ? `<section class="panel">${colorPicker(mine.color, taken)}</section>` : ""}
      </div>
      ${sideHtml(d, null)}
    </main>`;
}

// ---------- Боковая панель: чат и события ----------
function unreadCount() {
  const chat = S.data?.chat || [];
  return chat.filter((m) => m.i > S.chatSeen && m.id !== S.data?.you).length;
}
const sideVisible = () => S.sideOpen || matchMedia("(min-width: 960px)").matches;
// Вызывается до отрисовки шапки, чтобы значок непрочитанного сразу гас.
function markSeen(d, inGame) {
  const chat = d.chat || [];
  if (sideVisible() && (!inGame || S.sideTab === "chat")) S.chatSeen = Math.max(S.chatSeen, chat[chat.length - 1]?.i || 0);
}
function sideHtml(d, G) {
  const tab = G ? S.sideTab : "chat";
  const chat = d.chat || [];
  const msgs =
    tab === "chat"
      ? chat.length
        ? chat.map((m) => `<li class="${m.id === d.you ? "mine" : ""}"><b style="--pc:${(AVATAR_COLORS[m.color] || AVATAR_COLORS[0]).hex}">${esc(m.name)}</b> ${esc(m.t)}</li>`).join("")
        : `<li class="empty">Здесь можно переговариваться. Голосом, конечно, веселее.</li>`
      : G.log.map((l) => `<li class="ev ${/покидает|Жребий/.test(l.t) ? "out" : /Раунд/.test(l.t) ? "round" : ""}">${esc(l.t)}</li>`).join("");
  return `<aside class="side ${S.sideOpen ? "open" : ""}">
    <div class="side-head">
      ${G ? `<div class="tabs"><button class="${tab === "chat" ? "on" : ""}" data-do="tab" data-tab="chat">Чат</button><button class="${tab === "log" ? "on" : ""}" data-do="tab" data-tab="log">События</button></div>` : `<b>Чат</b>`}
      <button class="quiet icon side-close" data-do="side" aria-label="Закрыть">${ICON.close}</button>
    </div>
    <ol class="msgs">${msgs}</ol>
    ${tab === "chat" ? `<form class="chat-form" id="chatForm"><input id="chatInput" maxlength="300" autocomplete="off" placeholder="Написать в чат…" /><button class="btn primary" aria-label="Отправить">${ICON.send}</button></form>` : ""}
  </aside>`;
}

// ---------- Игра ----------
const PHASE_TITLE = { reveal: "Открытие карт", talk: "Обсуждение", vote: "Голосование", result: "Итог голосования", over: "Конец игры" };

function voteable(G, you, p) {
  if (G.phase !== "vote" || p.out || p.id === you || p.immune) return false;
  const me = G.players.find((q) => q.id === you);
  if (!me || me.out) return false;
  return !G.only || G.only.includes(p.id);
}
function cardRows(p, G, you) {
  const mine = p.id === you;
  const canReveal = mine && G.phase === "reveal" && !p.out && !p.revealed;
  return CATS.map((c) => {
    const card = p.cards[c];
    let body;
    if (card.open) body = `<span class="cv">${esc(card.t)}</span>`;
    else if (card.t && card.peek) body = `<span class="cv peeked" title="Ты подсмотрел это в досье">${ICON.eye}${esc(card.t)}</span>`;
    else if (card.t) body = `<span class="cv hidden-mine" title="Видишь только ты">${esc(card.t)}</span>`;
    else body = `<span class="cv closed">${ICON.lock}закрыто</span>`;
    const btn = canReveal && !card.open ? `<button class="btn tiny primary" data-do="reveal" data-cat="${c}">Открыть</button>` : "";
    const mineShut = mine && !card.open;
    const rowCls = [
      "crow",
      card.open ? "open" : "shut",
      canReveal && !card.open ? "pickable" : "",
      "c-" + c,
    ].filter(Boolean).join(" ");
    return `<li class="${rowCls}"><span class="ci" title="${CAT_NAMES[c]}">${artImg("cat-" + c, "cat-art", CAT_NAMES[c])}</span><span class="cb"><span class="cl">${CAT_NAMES[c]}${mineShut ? `<i>· видишь только ты</i>` : ""}</span>${body}</span>${btn}</li>`;
  }).join("");
}
function specialHtml(p, G, you) {
  if (!p.special) return "";
  const s = SPECIALS[p.special.k];
  // Чужая карта видна, если её сыграли, украли или узнал «Шпион».
  if (p.id !== you)
    return `<div class="spec used">${ICON.star}<span>${p.special.stolen ? `Украдена «${esc(s.t)}»` : p.special.used ? `Сыграна «${esc(s.t)}»` : `Особая карта: «${esc(s.t)}» <small>${esc(s.d)}</small>`}</span></div>`;
  const need = SPECIAL_NEEDS[p.special.k] || {};
  const voteRound = G.per[G.round] - G.votesDone > 0;
  const waits = (need.vote || ["immune", "double"].includes(p.special.k)) && !voteRound;
  const wrongPhase = !!need.phase && G.phase !== need.phase;
  const selfSpeaking = p.special.k === "floor" && G.speaker === you; // «Слово вне очереди», когда и так говоришь
  const usable = !p.out && !p.special.used && ["reveal", "talk", "vote"].includes(G.phase) && !waits && !wrongPhase && !selfSpeaking;
  return `<div class="spec ${p.special.used ? "used" : ""}">
    ${ICON.star}
    <span><b>${esc(s.t)}</b><small>${esc(s.d)}</small></span>
    ${p.special.used ? `<em>сыграна</em>` : usable ? `<button class="btn tiny" data-do="special">Сыграть</button>` : waits && !p.out && G.phase !== "over" ? `<em>в раунде с голосованием</em>` : wrongPhase && !p.out && G.phase !== "over" ? `<em>${need.phase === "talk" ? "во время обсуждения" : "во время голосования"}</em>` : selfSpeaking ? `<em>ты и так говоришь</em>` : ""}
  </div>`;
}
function statusChips(p, G, you) {
  const chips = [];
  if (p.out) chips.push(`<span class="chip out">снаружи${p.outRound ? ` · раунд ${p.outRound}` : ""}</span>`);
  else if (G.phase === "reveal") chips.push(p.revealed ? `<span class="chip ok">${ICON.check}открыто</span>` : `<span class="chip wait">выбирает…</span>`);
  else if (G.phase === "talk" && G.speaker === p.id) chips.push(`<span class="chip wait">говорит</span>`);
  else if (G.phase === "talk" && (p.ready || p.bot)) chips.push(`<span class="chip ok">${ICON.check}готово</span>`);
  else if (G.phase === "vote" && p.voted) chips.push(`<span class="chip ok">${ICON.check}голос</span>`);
  if (p.immune && !p.out) chips.push(`<span class="chip shield">${ICON.shield}под защитой</span>`);
  if (p.double && !p.out) chips.push(`<span class="chip">голос ×2</span>`);
  if (p.muted && !p.out) chips.push(`<span class="chip">без голоса</span>`);
  if (G.phase === "result" && G.result?.tally?.[p.id]) chips.push(`<span class="chip votes">${G.result.tally[p.id]} ${plural(G.result.tally[p.id], "голос", "голоса", "голосов")}</span>`);
  if (G.phase === "over" && G.winners?.includes(p.id)) chips.push(`<span class="chip win">★ победа</span>`);
  if (p.bot) chips.push(`<span class="chip">бот</span>`);
  return chips.join("");
}
function tileHtml(p, G, ctx) {
  const mine = p.id === ctx.you;
  const can = voteable(G, ctx.you, p);
  const myVote = G.myVote === p.id;
  const cls = ["tile", mine ? "me" : "", p.out ? "out" : "", can ? "aim" : "", myVote ? "voted-for" : "", G.result?.out === p.id && G.phase === "result" ? "leaving" : ""].join(" ");
  return `<article class="${cls}" style="--pc:${(AVATAR_COLORS[p.color] || AVATAR_COLORS[0]).hex}" ${can ? `data-do="vote" data-id="${p.id}" role="button" tabindex="0"` : ""}>
    <header class="t-head">${badgeHtml(p.name, p.color)}<div class="t-name"><b>${esc(p.name)}</b>${mine ? "<small>это вы</small>" : ""}${winsLine(ctx.wins, p.id)}</div><div class="chips">${statusChips(p, G, ctx.you)}</div></header>
    <ul class="cards">${cardRows(p, G, ctx.you)}</ul>
    ${specialHtml(p, G, ctx.you)}
    ${can || myVote ? `<div class="vote-bar">${myVote ? "✓ Твой голос (нажми ещё раз, чтобы сменить)" : `Нажми, чтобы голосовать против ${esc(p.name)}`}</div>` : ""}
    ${p.out ? `<div class="stamp">СНАРУЖИ</div>` : ""}
  </article>`;
}

function worldHtml(G) {
  const needsPills = (G.cat.needs || []).map((t) => `<span class="need-pill">${artImg("tag-" + t, "need-art")}${esc(TAGS[t])}</span>`).join("");
  const catArtName = G.cat.needs?.[0] ? `tag-${G.cat.needs[0]}` : "tag-med";
  const shown = G.features;
  const feats = [];
  for (let i = 0; i < 5; i++) {
    const f = shown[i];
    if (f) feats.push(`<li class="${f.good ? "good" : "bad"}"><i>${f.good ? "+" : "!"}</i><span>${esc(f.t)}${f.need ? `<small>нужен тот, кто умеет ${TAGS[f.need]}</small>` : ""}</span></li>`);
    else feats.push(`<li class="unk"><i>?</i><span>откроется в раунде ${i + 1}</span></li>`);
  }
  return `<section class="world">
    <div class="wcard cat">
      <div class="stripes"></div>
      <div class="w-split">
        <div class="w-main">
          <div class="w-kicker">${ICON.hazard}Катастрофа</div>
          <h2>${esc(G.cat.t)}</h2>
          <p>${esc(G.cat.d)}</p>
        </div>
        <div class="w-art">${artImg(catArtName, "world-art", G.cat.t)}</div>
      </div>
      <div class="needs-row"><span class="needs-lbl">Важно уметь:</span>${needsPills}</div>
    </div>
    <div class="wcard shelter">
      <div class="w-split">
        <div class="w-main">
          <div class="w-kicker">${ICON.valve}Подвал</div>
          <div class="facts"><span><b>${G.places}</b> ${plural(G.places, "место", "места", "мест")}</span><span>сидеть <b>${yearsWord(G.years)}</b></span></div>
        </div>
        <div class="w-art">${artImg("bunker-scene", "world-art", "Подвал")}</div>
      </div>
      <ul class="feats">${feats.join("")}</ul>
    </div>
  </section>`;
}

function phaseHtml(G, ctx) {
  const me = G.players.find((p) => p.id === ctx.you);
  const alive = G.players.filter((p) => !p.out);
  const isHost = ctx.you === ctx.host;
  const inRound = Math.max(0, G.per[G.round] - G.votesDone);
  let text = "";
  let action = "";
  let next = "";
  if (G.phase === "reveal") {
    const done = alive.filter((p) => p.revealed).length;
    text = me && !me.out && !me.revealed ? "<b>Открой одну свою карту</b> — нажми «Открыть» у нужной строки в своей карточке." : `Ждём остальных: открыли ${done} из ${alive.length}.`;
    next = "Не ждать";
  } else if (G.phase === "talk") {
    const ready = alive.filter((p) => p.ready || p.bot).length;
    const nameOf = (id) => esc(G.players.find((p) => p.id === id)?.name);
    const sp = G.players.find((p) => p.id === G.speaker);
    const mine = !!me && !me.out && G.speaker === me.id;
    const order = (G.queue || []).map(nameOf).filter(Boolean);
    const who = !sp ? "<b>Докажите, что вы нужнее.</b>" : mine ? "<b>Твоя очередь говорить!</b> Докажи, что ты нужнее." : `<b>Говорит ${esc(sp.name)}</b> — остальные слушают.`;
    const queueTxt = sp ? (order.length ? ` Дальше: ${order.join(" → ")}.` : " Это последняя речь в раунде.") : "";
    text = `${who}${queueTxt} ${inRound ? `После обсуждения — голосование: ${inRound === 1 ? "изгоняем одного" : `изгоняем ${inRound} по очереди`}.` : "В этом раунде без голосования."} Готовы: ${ready} из ${alive.length}.`;
    if (mine) action = `<button class="btn primary" data-do="pass">Закончить речь</button>`;
    else if (me && !me.out) action = `<button class="btn ${me.ready ? "" : "primary"}" data-do="ready">${me.ready ? "Ещё поговорим" : inRound ? "Готов голосовать" : "Готов дальше"}</button>`;
    next = sp && order.length ? "Следующий" : inRound ? "К голосованию" : "Следующий раунд";
  } else if (G.phase === "vote") {
    const voted = alive.filter((p) => p.voted).length;
    const only = G.only ? ` Переголосовка между: <b>${G.only.map((id) => esc(G.players.find((p) => p.id === id)?.name)).join(", ")}</b>.` : "";
    const mineTxt = G.myVote ? ` Твой голос: <b>${esc(G.players.find((p) => p.id === G.myVote)?.name)}</b> — можно передумать до конца.` : "";
    text = me && !me.out ? `<b>Кто покинет подвал?</b> Нажми на карточку игрока.${only}${mineTxt} Проголосовали ${voted} из ${alive.length}.` : `Идёт голосование: ${voted} из ${alive.length}.${only}`;
    next = "Подвести итог";
  } else if (G.phase === "result") {
    const r = G.result;
    if (r?.tie) text = `<b>Ничья!</b> Поровну голосов у: ${r.tie.map((id) => esc(G.players.find((p) => p.id === id)?.name)).join(", ")}. Сейчас переголосовка только между ними.`;
    else {
      const p = G.players.find((q) => q.id === r?.out);
      text = `<b>Подвал покидает: ${esc(p?.name)}</b>${r?.how === "lot" ? " — решил жребий" : ""}. Все карты этого игрока теперь открыты.`;
    }
    const votes = Object.entries(r?.votes || {})
      .map(([a, b]) => `${esc(G.players.find((p) => p.id === a)?.name)} → ${esc(G.players.find((p) => p.id === b)?.name)}`)
      .join(" · ");
    if (votes) text += `<div class="who-voted">${votes}</div>`;
    next = "Дальше";
  }
  const info = `Раунд <b>${Math.min(G.round, G.rounds)}</b> из ${G.rounds} · ещё изгнать: <b>${G.left}</b>`;
  return `<section class="phase ph-${G.phase}">
    <div class="ph-top"><span class="ph-title">${PHASE_TITLE[G.phase]}</span><span class="ph-info">${info}</span>${G.deadline ? `<span class="timer" data-deadline="${G.deadline}"></span>` : ""}</div>
    ${G.deadline ? `<div class="tbar"><i data-from="${G.phaseAt}" data-to="${G.deadline}"></i></div>` : ""}
    <div class="ph-body"><div class="ph-text">${text}</div><div class="ph-actions">${action}${isHost && next ? `<button class="btn quiet-btn" data-do="hostNext" title="Только у хозяина">${ICON.next}${next}</button>` : ""}</div></div>
  </section>`;
}

function epilogueHtml(G, ctx) {
  const ep = G.epilogue;
  if (!ep) return "";
  const names = (ids) => ids.map((id) => esc(G.players.find((p) => p.id === id)?.name)).join(", ") || "никто";
  const inside = G.players.filter((p) => !p.out).map((p) => p.id);
  const isHost = ctx.you === ctx.host;
  return `<section class="epilogue ${ep.survived ? "win" : "lose"}">
    <div class="ep-head">
      <div class="ep-verdict">${ep.survived ? `Подвал выжил! Через ${yearsWord(ep.years)} вы вышли на поверхность.` : "Подвал не пережил катастрофу."}</div>
      <div class="ep-chance"><span>Шансы были</span><b>${ep.chance}%</b><div class="meter"><i style="width:${ep.chance}%"></i></div></div>
    </div>
    <p class="ep-who">В подвале: <b>${names(inside)}</b>. ${ep.survived ? `Победили они.` : `Победили изгнанные: <b>${names(G.players.filter((p) => p.out).map((p) => p.id))}</b> — снаружи было не хуже.`}</p>
    <p class="muted">Итого <b>${ep.score}</b> ${plural(Math.abs(ep.score), "очко", "очка", "очков")} — чтобы выжить, нужно хотя бы ${ep.need}.</p>
    <ul class="ep-lines">${ep.lines.map((l) => `<li class="${l.ok ? "ok" : "bad"}"><i>${l.pts > 0 ? `+${l.pts}` : l.pts < 0 ? l.pts : "0"}</i>${esc(l.t)}</li>`).join("")}</ul>
    <div class="row">${isHost ? `<button class="btn primary" data-do="again">Ещё игра</button><button class="btn" data-do="toLobby">В комнату</button>` : `<p class="muted">Ждём, пока хозяин начнёт новую игру…</p>`}</div>
  </section>`;
}

// Пришли личные аватарки игроков из профиля платформы — перерисовать.
addEventListener("lc:faces", () => render());

function renderGame(d) {
  const G = d.game;
  window.dispatchEvent(new CustomEvent("lc:game", { detail: { game: "podval", key: d.room, you: d.you, view: G } })); // достижения и аватарки платформы
  const ctx = { you: d.you, host: d.host, wins: d.wins };
  const me = G.players.find((p) => p.id === d.you);
  // Звуки и заголовок вкладки
  if (S.lastN != null && G.n !== S.lastN) {
    const fresh = G.log.filter((l) => l.n > S.lastN);
    if (fresh.some((l) => /покидает|Жребий/.test(l.t))) sfx.out();
    else if (G.phase !== S.lastPhase && G.phase === "vote") sfx.vote();
    else if (G.phase !== S.lastPhase && G.phase === "over") sfx.win();
    else if (G.phase !== S.lastPhase) sfx.phase();
  }
  S.lastN = G.n;
  S.lastPhase = G.phase;
  const needMe = me && !me.out && ((G.phase === "reveal" && !me.revealed) || (G.phase === "vote" && !G.myVote));
  document.title = needMe ? `${G.phase === "vote" ? "Голосуй!" : "Открой карту!"} · ${TITLE}` : TITLE;

  const others = G.players.filter((p) => p.id !== d.you);
  const aliveOthers = others.filter((p) => !p.out);
  const outOthers = others.filter((p) => p.out);
  const outSection = outOthers.length
    ? `<section class="out-group">
        <div class="out-bar">
          <span>Выбыли из подвала (${outOthers.length})</span>
          <button class="btn tiny quiet-btn" data-do="toggleOut">${S.hideOut ? "Показать" : "Скрыть"}</button>
        </div>
        ${S.hideOut ? "" : `<section class="tiles out-tiles">${outOthers.map((p) => tileHtml(p, G, ctx)).join("")}</section>`}
      </section>`
    : "";
  markSeen(d, true);
  app.innerHTML =
    header(`Комната ${esc(d.room)}`, { exit: true, side: true }) +
    `<main class="with-side">
      <div class="game">
        ${worldHtml(G)}
        ${G.phase === "over" ? epilogueHtml(G, ctx) : phaseHtml(G, ctx)}
        ${me ? `<section class="mine">${tileHtml(me, G, ctx)}</section>` : ""}
        <section class="tiles">${aliveOthers.map((p) => tileHtml(p, G, ctx)).join("")}</section>
        ${outSection}
      </div>
      ${sideHtml(d, G)}
    </main>`;
}

// Таймеры фаз обновляются без перерисовки.
function updateTimers() {
  const now = Date.now() + S.skew;
  // Время этапа вышло — сразу спрашиваем сервер, не дожидаясь очередного опроса.
  const dl = S.data?.game?.deadline;
  if (dl && now > dl + 300 && S.kicked !== dl && S.screen === "online") {
    S.kicked = dl;
    poll();
  }
  for (const el of document.querySelectorAll(".timer[data-deadline]")) {
    const left = Math.max(0, Number(el.dataset.deadline) - now);
    const s = Math.ceil(left / 1000);
    el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    el.classList.toggle("hot", s <= 10);
  }
  for (const el of document.querySelectorAll(".tbar i")) {
    const from = Number(el.dataset.from);
    const to = Number(el.dataset.to);
    el.style.width = `${Math.max(0, Math.min(100, ((to - now) / (to - from)) * 100))}%`;
  }
}
setInterval(updateTimers, 250);

// ---------- Диалоги ----------
function openDialog(kind, html) {
  dlg.dataset.kind = kind;
  dlg.innerHTML = `<div class="dlg-in">${html}</div>`;
  if (!dlg.open) dlg.showModal();
}
function closeDialog(kind) {
  if (!dlg.open || (kind && dlg.dataset.kind !== kind)) return;
  dlg.close();
}
let pickResolve = null;
function pick(title, sub, options) {
  return new Promise((resolve) => {
    pickResolve = resolve;
    openDialog(
      "pick",
      `<h2>${title}</h2>${sub ? `<p class="muted">${sub}</p>` : ""}
      <div class="pick-list">${options.map((o) => `<button class="btn pick-opt" data-pick="${esc(o.v)}" ${o.disabled ? "disabled" : ""}>${o.html}</button>`).join("")}</div>
      <div class="dialog-actions"><button class="btn" data-pick="">Отмена</button></div>`,
    );
  });
}
dlg.addEventListener("click", (e) => {
  const b = e.target.closest("[data-pick]");
  if (b) {
    const r = pickResolve;
    pickResolve = null;
    dlg.close();
    r?.(b.dataset.pick || null);
  } else if (e.target === dlg && dlg.dataset.kind !== "pick") dlg.close();
});
dlg.addEventListener("close", () => {
  if (pickResolve && !dlg.open) {
    const r = pickResolve;
    pickResolve = null;
    r(null);
  }
});

function showRules() {
  const sp = Object.values(SPECIALS).map((s) => `<li><b>${s.t}</b> — ${s.d}</li>`).join("");
  openDialog(
    "rules",
    `<h2>Правила «ПОДВАЛА»</h2>
    <div class="rules">
      <p><b>Суть.</b> Наверху катастрофа. Спасает только подвал, но мест в нём вдвое меньше, чем игроков. Ваша задача — попасть внутрь и сделать так, чтобы подвал выжил.</p>
      <p><b>Карты.</b> У каждого 7 тайных карт: ${CATS.map((c) => CAT_NAMES[c].toLowerCase()).join(", ")} — и одна особая карта. Свои карты видишь только ты, пока не откроешь их.</p>
      <p><b>Раунды.</b> Всего ${5} раундов. В первом все сразу открывают профессию и биологию. Дальше в начале раунда каждый открывает ещё одну карту на выбор, а в подвале находится что-то новое — полезное или проблема.</p>
      <p><b>Обсуждение.</b> Говорят по очереди, у каждого своё время на речь (хозяин выбирает его в комнате). Закончил раньше — нажми «Закончить речь». Когда выступили все или все нажали «Готов» — голосование.</p>
      <p><b>Голосование.</b> Каждый нажимает на того, кто должен уйти. Больше голосов — покидает подвал, его карты открываются. При ничьей — переголосовка между лидерами, если снова ничья — жребий. Изгнания начинаются со второго раунда, ближе к концу их больше.</p>
      <p><b>Особые карты</b> играют один раз, когда угодно до конца голосования:</p>
      <ul>${sp}</ul>
      <p><b>Финал.</b> Когда в подвале осталось столько людей, сколько мест, игра считает шансы: кто умеет то, что нужно против катастрофы, кто решит проблемы подвала, будут ли дети и сколько вреда от плохих карт.
      Нужно набрать хотя бы 3 очка. Подвал выжил — победили те, кто внутри. Не выжил — победили изгнанные.</p>
      <p class="muted">Хозяин комнаты может не ждать таймер и переключать этапы кнопкой «Дальше».</p>
    </div>
    <div class="dialog-actions"><button class="btn primary" data-do="closeDialog">Понятно</button></div>`,
  );
}
function showSettings() {
  openDialog(
    "settings",
    `<h2>Настройки</h2>
    <label class="check"><input type="checkbox" id="setSound" ${settings.sound ? "checked" : ""} /><span><b>Звуки</b><br><small class="muted">Сигналы этапов и изгнаний.</small></span></label>
    <div class="dialog-actions"><button class="btn primary" data-do="closeDialog">Готово</button></div>`,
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

// ---------- Особая карта ----------
async function playSpecial() {
  const G = S.data?.game;
  if (!G) return;
  const me = G.players.find((p) => p.id === S.data.you);
  if (!me?.special || me.special.used) return;
  const k = me.special.k;
  const need = SPECIAL_NEEDS[k] || {};
  const sp = SPECIALS[k];
  const NO_HIDE = ["prof", "bio"];
  let target = null;
  let cat = null;
  if (need.target) {
    const others = G.players.filter((p) => !p.out && p.id !== me.id);
    const allOpen = (p) => CATS.every((c) => p.cards[c].open);
    const noOpen = (p) => !CATS.some((c) => p.cards[c].open && (k !== "eraser" || !NO_HIDE.includes(c)));
    target = await pick(
      `«${esc(sp.t)}»: на кого?`,
      esc(sp.d),
      others.map((p) => ({
        v: p.id,
        html: `${badgeHtml(p.name, p.color, "sm")}<span>${esc(p.name)}</span>`,
        disabled:
          ((need.has === "closed" || need.cat === "closed") && allOpen(p)) ||
          (need.cat === "open" && noOpen(p)) ||
          (k === "pickpocket" && !!p.special?.used),
      })),
    );
    if (!target) return;
  }
  if (need.cat) {
    const tp = target ? G.players.find((p) => p.id === target) : null;
    const cats = CATS.filter((c) =>
      need.cat === "closed" ? !tp.cards[c].open && !tp.cards[c].peek
      : need.cat === "open" ? tp.cards[c].open && (k !== "eraser" || !NO_HIDE.includes(c))
      : need.cat === "mineOpen" ? me.cards[c].open && !NO_HIDE.includes(c)
      : true,
    );
    if (!cats.length) return toast("Подходящих карт нет");
    const hint =
      {
        reroll: "Эта твоя карта заменится новой и сразу откроется.",
        census: "Все в подвале откроют эту карту.",
        recon: "Ты тайком узнаешь эту карту у всех.",
        rotate: "Все передадут эту карту следующему по кругу.",
        reshuffle: "Эти карты перемешаются между всеми в подвале.",
        forget: "Эта твоя карта снова закроется.",
        truth: "Эта карта игрока откроется.",
        hex: "Эта карта игрока заменится новой и откроется.",
        eraser: "Эта карта игрока снова закроется.",
        copy: "Твоя карта этой категории станет такой же.",
      }[k] ||
      (k === "swap" ? `Обменяешься с ${esc(tp.name)} — обе карты откроются.` : k === "blindswap" ? `Втёмную обменяешься с ${esc(tp.name)} — ничего не откроется.` : "");
    const showMine = ["reroll", "swap", "blindswap", "forget", "copy"].includes(k);
    cat = await pick(
      `«${esc(sp.t)}»: какая категория?`,
      hint,
      cats.map((c) => ({
        v: c,
        html: `<span class="ci">${ICON[c]}</span><span>${CAT_NAMES[c]}${showMine ? `<small>у тебя: ${esc(me.cards[c].t)}</small>` : need.cat === "open" ? `<small>${esc(tp.cards[c].t)}</small>` : ""}</span>`,
      })),
    );
    if (!cat) return;
  } else if (!need.target) {
    const ok = await pick(`Сыграть «${esc(sp.t)}»?`, esc(sp.d) + " Карта одноразовая.", [{ v: "yes", html: `<span class="ci">${ICON.star}</span><span>Сыграть</span>` }]);
    if (!ok) return;
  }
  doAction("special", { target, cat });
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
  if (mine && Number.isInteger(mine.color)) {
    S.color = mine.color;
    store.set("color", S.color);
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
  S.lastN = null;
  S.chatSeen = store.get("seen:" + code) || 0;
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
  S.sideOpen = false;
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
    if (S.screen !== "home") render();
  } finally {
    S.busy = false;
  }
}

const handlers = {
  home: () => {
    if (S.screen === "online" && S.data && !confirm("Выйти в меню? Вы останетесь в комнате и сможете вернуться по ссылке.")) return;
    goHome();
  },
  rules: showRules,
  settings: showSettings,
  closeDialog: () => closeDialog(),
  color: (b) => {
    const i = Number(b.dataset.i);
    if (S.screen === "online" && S.data && !S.data.game) return doAction("color", { color: i });
    readName();
    S.color = i;
    store.set("color", i);
    render();
  },
  create: async () => {
    if (!readName()) return;
    try {
      S.room = null;
      S.key = null;
      const d = await api({ action: "create", name: S.name, color: S.color });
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
      const d = await api({ action: "join", name: S.name, color: S.color });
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
  again: () => doAction("again"),
  toLobby: () => doAction("lobby"),
  leave: async () => {
    const inGame = S.data?.game && S.data.game.phase !== "over";
    if (!confirm(inGame ? "Выйти из игры? Ваше место займёт бот." : "Выйти из комнаты?")) return;
    try {
      await api({ action: "leave" });
    } catch {}
    store.del("key:" + S.room);
    goHome();
  },
  side: () => {
    S.sideOpen = !S.sideOpen;
    render();
  },
  tab: (b) => {
    S.sideTab = b.dataset.tab;
    render();
  },
  reveal: (b) => doAction("reveal", { cat: b.dataset.cat }),
  ready: () => doAction("ready"),
  pass: () => doAction("pass"),
  vote: (b) => doAction("vote", { target: b.dataset.id }),
  special: () => playSpecial(),
  hostNext: () => doAction("hostNext"),
  toggleOut: () => {
    S.hideOut = !S.hideOut;
    render();
  },
};

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-do]");
  if (!b || b.disabled) return;
  if (dlg.contains(b) && b.dataset.do !== "closeDialog") return;
  handlers[b.dataset.do]?.(b, e);
});
document.addEventListener("submit", async (e) => {
  if (e.target.id !== "chatForm") return;
  e.preventDefault();
  const text = S.draft.trim();
  if (!text) return;
  S.draft = "";
  const input = $("#chatInput");
  if (input) input.value = "";
  try {
    applyData(await api({ action: "chat", text }));
  } catch (err) {
    S.draft = text;
    if (input) input.value = text;
    toast(err.message);
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "setSound") {
    settings.sound = e.target.checked;
    store.set("settings", settings);
    if (settings.sound) sfx.phase();
  } else if (e.target.id === "talkSel") doAction("settings", { talkMs: Number(e.target.value) });
});
document.addEventListener("input", (e) => {
  if (e.target.id === "nameInput") store.set("name", (S.name = e.target.value.trim().slice(0, 20)));
  else if (e.target.id === "chatInput") S.draft = e.target.value;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    const tile = e.target.closest?.(".tile[data-do]");
    if (tile && e.target === tile) {
      e.preventDefault();
      return handlers.vote(tile);
    }
  }
  if (e.key !== "Enter") return;
  if (e.target.id === "codeInput") handlers.joinCode();
  else if (e.target.id === "nameInput" && S.screen === "join") handlers.joinRoom();
  else if (e.target.id === "nameInput" && S.screen === "home") handlers.create();
});
// Чат сбоку на широком экране и выезжающей панелью на узком — перерисовываем при смене режима.
matchMedia("(min-width: 960px)").addEventListener("change", () => {
  if (S.screen === "online") render();
});
addEventListener("pagehide", () => {
  if (S.room) store.set("seen:" + S.room, S.chatSeen);
});

// ---------- Старт ----------
const code = new URLSearchParams(location.search).get("room")?.toUpperCase();
if (code && /^[A-Z0-9]{6}$/.test(code)) {
  const key = store.get("key:" + code);
  if (key) enterRoom(code, key, null);
  else openJoin(code);
} else render();
