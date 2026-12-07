// Клиент «МАФИЯ: НУАР 3D» — 3D-стол, быстрая игра с ботами и онлайн-комнаты.

import {
  AVATARS,
  BOT_NAMES,
  ROLES,
  MIN_PLAYERS,
  MAX_PLAYERS,
  newMatch,
  act,
  stepBots,
  viewFor,
} from "./mafia-game.mjs";
import { createMafiaScene } from "./mafia-scene.mjs";
import { playSound, toggleSound, isSoundOn } from "./mafia-audio.mjs";

const API = "/api/mafia";
const app = document.getElementById("app");
const rulesDlg = document.getElementById("rulesDlg");
const toastEl = document.getElementById("toast");

let toastTimer = null;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
}

function esc(s) {
  return String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}

function readLS(k, fallback = "") {
  try {
    return localStorage.getItem("mafia:" + k) ?? fallback;
  } catch {
    return fallback;
  }
}
function saveLS(k, v) {
  try {
    localStorage.setItem("mafia:" + k, String(v));
  } catch {}
}

// Состояние приложения
const S = {
  mode: "home", // "home" | "join" | "solo" | "online"
  name: readLS("name", ""),
  avatar: Number(readLS("avatar", "0")) || 0,
  soloBots: 5,
  optBeauty: true,
  optManiac: false,
  tab: "chat", // "chat" | "roster" | "notes"
  roleHidden: false,
  // Solo state
  soloGame: null,
  soloYouId: "you",
  soloTimer: null,
  // Online state
  room: new URLSearchParams(location.search).get("room")?.toUpperCase() || "",
  key: "",
  onlineData: null,
  pollTimer: null,
  lastPhaseKey: "",
};

let scene3d = null;
let sceneMountEl = null;

// Превью-состав 3D-персонажей для главного экрана (чтобы сразу был живой 3D-стол с красотками!)
function previewState() {
  const players = [0, 1, 2, 3, 4, 5].map((avIdx, i) => ({
    id: "preview-" + i,
    name: i === 0 ? S.name || AVATARS[S.avatar].name : BOT_NAMES[i],
    avatar: i === 0 ? S.avatar : avIdx === S.avatar ? 6 : avIdx,
    alive: true,
    role: null,
  }));
  return {
    phase: "day",
    day: 1,
    players,
    you: { id: "preview-0" },
    votes: {},
    mafiaNightPicks: {},
    chat: [],
  };
}

function currentGameView() {
  if (S.mode === "solo" && S.soloGame) {
    return viewFor(S.soloGame, S.soloYouId);
  }
  if (S.mode === "online" && S.onlineData?.game) {
    return S.onlineData.game;
  }
  if (S.mode === "online" && S.onlineData && !S.onlineData.game) {
    return {
      phase: "day",
      day: 1,
      players: S.onlineData.seats.map((s) => ({ ...s, alive: true, role: null })),
      you: { id: S.onlineData.you },
      votes: {},
      mafiaNightPicks: {},
      chat: [],
    };
  }
  return previewState();
}

function ensureShell() {
  if (sceneMountEl && document.body.contains(sceneMountEl)) return;
  app.innerHTML = `
    <header class="m-bar">
      <div class="m-bar-in">
        <span data-platform-nav="mafia"></span>
        <button class="m-brand" id="brandHome" title="В главное меню">
          <span class="m-mark">💋</span>
          <span><strong>Мафия: Нуар 3D</strong><small>Закрытый клуб</small></span>
        </button>
        <span id="roomPill" class="m-room-pill" hidden></span>
        <span class="grow"></span>
        <button class="btn" id="rulesBtn">📖 Правила</button>
        <button class="btn icon-only" id="soundBtn" title="Звук">${isSoundOn() ? "🔊" : "🔇"}</button>
        <button class="btn icon-only" id="themeToggle" title="Сменить тему">🌓</button>
      </div>
    </header>
    <div class="m-stage-layout">
      <section class="scene-shell" id="sceneMount">
        <div id="hudLayer"></div>
        <div id="overlayLayer"></div>
      </section>
      <aside class="side-panel" id="sidePanel"></aside>
    </div>
  `;

  sceneMountEl = document.getElementById("sceneMount");
  scene3d = createMafiaScene(sceneMountEl, {
    onSelect: (pid) => handleSelectTarget(pid),
  });

  document.getElementById("brandHome").addEventListener("click", goHome);
  document.getElementById("rulesBtn").addEventListener("click", openRules);
  document.getElementById("soundBtn").addEventListener("click", () => {
    const on = toggleSound();
    document.getElementById("soundBtn").textContent = on ? "🔊" : "🔇";
    if (on) playSound("click");
  });
}

function openRules() {
  rulesDlg.innerHTML = `
    <h2 style="margin:0;font-family:var(--serif)">Правила «Мафии: Нуар 3D»</h2>
    <p style="margin:6px 0 0;font-size:13px;color:var(--muted)">
      Ночью город засыпает и действуют особые роли. Днём выжившие обсуждают улики и голосованием изгоняют подозреваемого.
    </p>
    <div class="rules-list">
      ${Object.values(ROLES)
        .map(
          (r) =>
            `<div class="rule-item"><span style="font-size:20px">${r.icon}</span><div><strong style="color:${r.color}">${r.name}</strong><br>${r.desc}</div></div>`,
        )
        .join("")}
    </div>
    <button class="btn primary" id="closeRules" style="width:100%">Понятно</button>
  `;
  rulesDlg.querySelector("#closeRules").addEventListener("click", () => rulesDlg.close());
  rulesDlg.showModal();
}

function stopLoops() {
  clearInterval(S.soloTimer);
  S.soloTimer = null;
  clearInterval(S.pollTimer);
  S.pollTimer = null;
}

function goHome() {
  stopLoops();
  S.mode = "home";
  S.soloGame = null;
  S.onlineData = null;
  S.room = "";
  history.replaceState(null, "", location.pathname);
  render();
}

// ---------- Соло-игра с ботами ----------
function startSolo() {
  playSound("click");
  stopLoops();
  const myName = (S.name || "Босс").trim().slice(0, 18);
  S.name = myName;
  saveLS("name", myName);
  saveLS("avatar", S.avatar);

  const seats = [{ id: S.soloYouId, name: myName, bot: false, avatar: S.avatar }];
  const usedAv = [S.avatar];
  const botCount = Math.max(MIN_PLAYERS - 1, Math.min(MAX_PLAYERS - 1, S.soloBots));
  const usedNames = new Set([myName]);

  for (let i = 0; i < botCount; i++) {
    let av = i;
    while (usedAv.includes(av)) av = (av + 1) % AVATARS.length;
    usedAv.push(av);
    const bn = BOT_NAMES.find((n) => !usedNames.has(n)) || `Игрок ${i + 2}`;
    usedNames.add(bn);
    seats.push({ id: "bot-" + i, name: bn, bot: true, avatar: av });
  }

  S.mode = "solo";
  S.roleHidden = false;
  S.lastPhaseKey = "";
  S.soloGame = newMatch(seats, { beauty: S.optBeauty, maniac: S.optManiac });
  S.soloTimer = setInterval(() => {
    if (!S.soloGame) return;
    if (stepBots(S.soloGame, Date.now())) {
      render();
    } else {
      updateCountdownOnly();
    }
  }, 1100);
  render();
}

// ---------- Онлайн API ----------
async function api(method, body = null, roomCode = S.room) {
  const qs = roomCode ? "?room=" + encodeURIComponent(roomCode) : "";
  const headers = { "Content-Type": "application/json" };
  if (S.key) headers.Authorization = "Bearer " + S.key;
  const res = await fetch(API + qs, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Ошибка сервера");
  return data;
}

async function createOnlineRoom() {
  playSound("click");
  const myName = (S.name || "Босс").trim().slice(0, 18);
  S.name = myName;
  saveLS("name", myName);
  saveLS("avatar", S.avatar);
  try {
    const data = await api("POST", {
      action: "create",
      name: myName,
      avatar: S.avatar,
      beauty: S.optBeauty,
      maniac: S.optManiac,
    }, "");
    S.room = data.room;
    S.key = data.key;
    saveLS("key:" + S.room, S.key);
    S.onlineData = data;
    S.mode = "online";
    history.replaceState(null, "", "?room=" + encodeURIComponent(S.room));
    startOnlinePolling();
    render();
    toast(`Комната ${S.room} создана!`);
  } catch (e) {
    toast(e.message);
  }
}

async function joinOnlineRoom() {
  playSound("click");
  const myName = (S.name || "Гость").trim().slice(0, 18);
  S.name = myName;
  saveLS("name", myName);
  saveLS("avatar", S.avatar);
  try {
    const data = await api("POST", { action: "join", name: myName, avatar: S.avatar });
    S.key = data.key;
    saveLS("key:" + S.room, S.key);
    S.onlineData = data;
    S.mode = "online";
    startOnlinePolling();
    render();
  } catch (e) {
    toast(e.message);
  }
}

async function sendOnlineAction(payload) {
  try {
    const data = await api("POST", payload);
    if (data.left || data.closed) {
      goHome();
      return;
    }
    S.onlineData = data;
    render();
  } catch (e) {
    toast(e.message);
  }
}

function startOnlinePolling() {
  stopLoops();
  S.pollTimer = setInterval(async () => {
    if (S.mode !== "online" || !S.room) return;
    try {
      const prevRev = S.onlineData?.rev;
      const data = await api("GET");
      S.onlineData = data;
      if (data.rev !== prevRev) {
        render();
      } else {
        updateCountdownOnly();
      }
    } catch {}
  }, 1200);
}

// ---------- Действия игрока в партии ----------
function doGameAction(action, payload = {}) {
  if (S.mode === "solo" && S.soloGame) {
    try {
      act(S.soloGame, S.soloYouId, action, payload, Date.now());
      render();
    } catch (e) {
      toast(e.message);
    }
  } else if (S.mode === "online" && S.onlineData?.game) {
    sendOnlineAction({ action, ...payload });
  }
}

function handleSelectTarget(targetId) {
  const view = currentGameView();
  const you = view?.you;
  if (!you || !you.alive) return;

  if (view.phase === "night") {
    if (!you.validNightTargets?.includes(targetId)) return;
    playSound("click");
    doGameAction("night", { targetId });
    toast("Выбор сделан!");
  } else if (view.phase === "vote") {
    if (targetId === you.id) return;
    const p = view.players.find((x) => x.id === targetId);
    if (!p || !p.alive) return;
    playSound("vote");
    doGameAction("vote", { targetId });
    toast(`Голос против ${p.name}`);
  }
}

// ---------- Звуковые сигналы при смене фазы ----------
function checkPhaseSound(view) {
  if (!view || (S.mode !== "solo" && !(S.mode === "online" && S.onlineData?.game))) return;
  const key = `${view.day}:${view.phase}`;
  if (key === S.lastPhaseKey) return;
  S.lastPhaseKey = key;

  if (view.phase === "night") playSound("night");
  else if (view.phase === "dawn") playSound(view.lastDawn?.killed?.length ? "kill" : "dawn");
  else if (view.phase === "vote") playSound("vote");
  else if (view.phase === "verdict" && view.lastVerdict?.eliminatedId) playSound("kill");
  else if (view.phase === "over") playSound("win");
}

function secondsLeft(endsAt) {
  if (!endsAt) return 0;
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
}

function updateCountdownOnly() {
  const el = document.getElementById("phaseTimer");
  const view = currentGameView();
  if (el && view?.phaseEndsAt) {
    el.textContent = `${secondsLeft(view.phaseEndsAt)}с`;
  }
}

// ---------- Рендер ----------
function avatarPickerHtml(taken = []) {
  return `<div class="avatar-grid">${AVATARS.map((av, idx) => {
    const busy = taken.includes(idx) && idx !== S.avatar;
    const bg = av.style === "diva" ? av.dress : av.suit;
    const ic = av.style === "diva" ? "💋" : "🎩";
    return `<button type="button" class="av-pick ${S.avatar === idx ? "on" : ""}" data-av="${idx}" ${busy ? "disabled" : ""}>
      <span class="av-swatch" style="background:${bg}">${ic}</span>
      <span>${esc(av.name)}</span>
    </button>`;
  }).join("")}</div>`;
}

// Пришли личные аватарки игроков из профиля платформы — перерисовать.
addEventListener("lc:faces", () => render());
// Значки игрока на показ у его аватарки (их видят все).
function withMedals(id, html) {
  return window.lcMedals ? window.lcMedals(id, html) : html;
}

function render() {
  ensureShell();
  const view = currentGameView();
  if (S.mode !== "home" && view?.you) window.dispatchEvent(new CustomEvent("lc:game", { detail: { game: "mafia", key: S.mode === "solo" ? "solo" : S.room, you: view.you.id, view: view } })); // достижения и аватарки платформы
  checkPhaseSound(view);
  scene3d?.update(view);

  const pill = document.getElementById("roomPill");
  if (S.mode === "online" && S.room) {
    pill.hidden = false;
    pill.textContent = `Комната ${S.room}`;
  } else if (S.mode === "solo") {
    pill.hidden = false;
    pill.textContent = "Стол с ботами";
  } else {
    pill.hidden = true;
  }

  const hudLayer = document.getElementById("hudLayer");
  const overlayLayer = document.getElementById("overlayLayer");
  const sidePanel = document.getElementById("sidePanel");

  // 1. Главный экран
  if (S.mode === "home") {
    hudLayer.innerHTML = "";
    overlayLayer.innerHTML = `
      <div class="home-overlay">
        <div class="noir-card">
          <div>
            <h1>Мафия: <span>Нуар 3D</span></h1>
            <p class="noir-sub">Закрытый джаз-клуб, гламурные 3D-персонажи, Красотка, Комиссар, Доктор и ночные интриги. Вращайте камеру мышкой и играйте с ботами или друзьями по ссылке.</p>
          </div>
          <div>
            <label class="field-label" for="nameInput">Ваш псевдоним за столом</label>
            <input class="m-input" id="nameInput" style="width:100%" maxlength="18" placeholder="Например: Дон Корлеоне" value="${esc(S.name)}" />
          </div>
          <div>
            <span class="field-label">Выберите 3D-образ (красотки и нуар-герои)</span>
            ${avatarPickerHtml()}
          </div>
          <div class="toggle-row">
            <label class="toggle-pill"><input type="checkbox" id="optBeauty" ${S.optBeauty ? "checked" : ""}> 💋 Роль Красотки</label>
            <label class="toggle-pill"><input type="checkbox" id="optManiac" ${S.optManiac ? "checked" : ""}> 🔪 Маньяк (6+ игроков)</label>
            <label class="toggle-pill">🤖 Ботов в соло:
              <select id="soloBotsSel" style="background:transparent;color:inherit;border:0;font-weight:700">
                ${[3, 4, 5, 6, 7, 8].map((n) => `<option value="${n}" ${S.soloBots === n ? "selected" : ""} style="color:#111">${n} (всего ${n + 1})</option>`).join("")}
              </select>
            </label>
          </div>
          <div class="btn-row">
            <button class="btn primary lg" id="btnSolo">▶ Играть с ботами</button>
            <button class="btn gold lg" id="btnCreate">🥂 Создать комнату для друзей</button>
          </div>
        </div>
      </div>
    `;
    sidePanel.innerHTML = renderHomeSideInfo();
    bindHomeEvents();
    return;
  }

  // 2. Экран входа по ссылке (?room=CODE)
  if (S.mode === "join") {
    const taken = (S.onlineData?.seats || []).map((s) => s.avatar);
    hudLayer.innerHTML = "";
    overlayLayer.innerHTML = `
      <div class="home-overlay">
        <div class="noir-card">
          <div>
            <h1>Вход в комнату <span>${esc(S.room)}</span></h1>
            <p class="noir-sub">За столом уже ждут: ${(S.onlineData?.seats || []).map((s) => esc(s.name)).join(", ") || "ведущий"}.</p>
          </div>
          <div>
            <label class="field-label" for="nameInput">Ваше имя</label>
            <input class="m-input" id="nameInput" style="width:100%" maxlength="18" placeholder="Введите имя" value="${esc(S.name)}" />
          </div>
          <div>
            <span class="field-label">Выберите свободный 3D-образ</span>
            ${avatarPickerHtml(taken)}
          </div>
          <div class="btn-row">
            <button class="btn primary lg" id="btnJoin">Сесть за 3D-стол</button>
            <button class="btn lg" id="btnBackHome">Назад</button>
          </div>
        </div>
      </div>
    `;
    sidePanel.innerHTML = renderHomeSideInfo();
    document.getElementById("nameInput").addEventListener("input", (e) => { S.name = e.target.value; });
    overlayLayer.querySelectorAll("[data-av]").forEach((b) =>
      b.addEventListener("click", () => {
        S.avatar = Number(b.dataset.av);
        render();
      }),
    );
    document.getElementById("btnJoin").addEventListener("click", joinOnlineRoom);
    document.getElementById("btnBackHome").addEventListener("click", goHome);
    return;
  }

  // 3. Лобби онлайн-комнаты (3D-стол уже виден живьём, игроки рассаживаются!)
  if (S.mode === "online" && S.onlineData && !S.onlineData.game) {
    const d = S.onlineData;
    const isHost = d.you === d.host;
    const taken = d.seats.map((s) => s.avatar);
    const inviteUrl = new URL("?room=" + encodeURIComponent(d.room), location.href).href;

    hudLayer.innerHTML = `
      <div class="hud-top">
        <div class="phase-banner">
          <div class="phase-head">
            <span class="phase-badge">Лобби ${esc(d.room)}</span>
            <span class="phase-timer">${d.seats.length}/${MAX_PLAYERS}</span>
          </div>
          <p class="phase-sub">Игроки занимают места за 3D-столом. Можно вращать камеру мышкой!</p>
        </div>
        <div class="hud-tools">
          <button class="hud-pill" id="copyLinkBtn">🔗 Скопировать ссылку</button>
        </div>
      </div>
    `;
    overlayLayer.innerHTML = "";

    sidePanel.innerHTML = `
      <div class="side-section action-box">
        <div class="action-title">Подготовка к партии</div>
        <div style="font-size:12px;color:var(--muted)">Ссылка-приглашение:</div>
        <div class="chat-row">
          <input class="m-input" readonly value="${esc(inviteUrl)}" id="inviteField" />
          <button class="btn gold" id="copyBtn2">Копировать</button>
        </div>
        ${
          isHost
            ? `<div class="btn-row">
                <button class="btn" id="addBotBtn" ${d.seats.length >= MAX_PLAYERS ? "disabled" : ""}>+ Добавить бота</button>
                <button class="btn" id="remBotBtn" ${!d.seats.some((s) => s.bot) ? "disabled" : ""}>− Убрать бота</button>
              </div>
              <div class="toggle-row">
                <label class="toggle-pill"><input type="checkbox" id="lobBeauty" ${d.opts.beauty ? "checked" : ""}> 💋 Красотка</label>
                <label class="toggle-pill"><input type="checkbox" id="lobManiac" ${d.opts.maniac ? "checked" : ""}> 🔪 Маньяк</label>
              </div>
              <button class="btn primary lg" id="startBtn" ${d.seats.length < MIN_PLAYERS ? "disabled" : ""}>
                ▶ Начать партию (${d.seats.length}/${MIN_PLAYERS}+)
              </button>`
            : `<p style="margin:0;font-size:13px;color:var(--muted)">Ждём, пока ведущий запустит игру…</p>`
        }
      </div>
      <div class="side-body">
        <span class="field-label">Сменить свой 3D-образ</span>
        ${avatarPickerHtml(taken)}
        <span class="field-label" style="margin-top:8px">За столом (${d.seats.length})</span>
        ${d.seats
          .map((s) => {
            const av = AVATARS[s.avatar % AVATARS.length];
            const seatId = s.id;
            const face = window.lcFaces?.[seatId]; // личная аватарка из профиля
            return `<div class="roster-row">
              ${withMedals(seatId, `<span class="av-dot" style="background:${av.style === "diva" ? av.dress : av.suit}">${face ? `<img src="${esc(face)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%">` : av.style === "diva" ? "💋" : "🎩"}</span>`)}
              <div class="roster-meta">
                <strong>${esc(s.name)} ${s.id === d.host ? "👑" : ""} ${s.id === d.you ? "(вы)" : ""}</strong>
                <small>${esc(av.name)}${s.bot ? " · бот" : ""}</small>
              </div>
            </div>`;
          })
          .join("")}
      </div>
      <div class="chat-form">
        <button class="btn" id="leaveBtn">Выйти из комнаты</button>
      </div>
    `;

    const copyLink = () => {
      navigator.clipboard?.writeText(inviteUrl).then(() => toast("Ссылка скопирована!")).catch(() => toast("Скопируйте ссылку из поля"));
    };
    document.getElementById("copyLinkBtn")?.addEventListener("click", copyLink);
    document.getElementById("copyBtn2")?.addEventListener("click", copyLink);
    document.getElementById("addBotBtn")?.addEventListener("click", () => sendOnlineAction({ action: "addBot" }));
    document.getElementById("remBotBtn")?.addEventListener("click", () => sendOnlineAction({ action: "removeBot" }));
    document.getElementById("lobBeauty")?.addEventListener("change", (e) => sendOnlineAction({ action: "opts", beauty: e.target.checked }));
    document.getElementById("lobManiac")?.addEventListener("change", (e) => sendOnlineAction({ action: "opts", maniac: e.target.checked }));
    document.getElementById("startBtn")?.addEventListener("click", () => sendOnlineAction({ action: "start" }));
    document.getElementById("leaveBtn")?.addEventListener("click", () => sendOnlineAction({ action: "leave" }));
    sidePanel.querySelectorAll("[data-av]").forEach((b) =>
      b.addEventListener("click", () => {
        S.avatar = Number(b.dataset.av);
        sendOnlineAction({ action: "avatar", avatar: S.avatar });
      }),
    );
    return;
  }

  // 4. Активная партия (Соло или Онлайн)
  overlayLayer.innerHTML = "";
  renderActiveHud(hudLayer, view);
  renderActiveSide(sidePanel, view);
}

function renderHomeSideInfo() {
  return `
    <div class="side-section">
      <div class="action-title">Роли в клубе</div>
    </div>
    <div class="side-body">
      ${Object.values(ROLES)
        .map(
          (r) => `<div class="roster-row">
            <span class="av-dot" style="border-color:${r.color};background:rgba(255,255,255,0.06)">${r.icon}</span>
            <div class="roster-meta">
              <strong style="color:${r.color}">${r.name}</strong>
              <small>${r.desc}</small>
            </div>
          </div>`,
        )
        .join("")}
    </div>
  `;
}

function bindHomeEvents() {
  document.getElementById("nameInput").addEventListener("input", (e) => {
    S.name = e.target.value;
    scene3d?.update(previewState());
  });
  document.querySelectorAll("[data-av]").forEach((b) =>
    b.addEventListener("click", () => {
      S.avatar = Number(b.dataset.av);
      playSound("click");
      render();
    }),
  );
  document.getElementById("optBeauty").addEventListener("change", (e) => { S.optBeauty = e.target.checked; });
  document.getElementById("optManiac").addEventListener("change", (e) => { S.optManiac = e.target.checked; });
  document.getElementById("soloBotsSel").addEventListener("change", (e) => { S.soloBots = Number(e.target.value); });
  document.getElementById("btnSolo").addEventListener("click", startSolo);
  document.getElementById("btnCreate").addEventListener("click", createOnlineRoom);
}

function phaseMeta(view) {
  const you = view.you;
  const role = you?.role ? ROLES[you.role] : null;
  switch (view.phase) {
    case "reveal":
      return {
        badge: "Раздача карт",
        cls: "",
        sub: role ? `Ваша роль: ${role.icon} ${role.name}. Ознакомьтесь и жмите «Начать ночь».` : "Изучите свою роль.",
      };
    case "night":
      return {
        badge: `🌙 Ночь ${view.day}`,
        cls: "night",
        sub:
          you?.alive && role?.night && you.validNightTargets.length
            ? you.nightTarget
              ? "Выбор принят. Ждём остальных игроков…"
              : `${role.actionLabel}: кликните по 3D-персонажу за столом!`
            : "Город спит… Наблюдайте за ночным столом.",
      };
    case "dawn":
      return {
        badge: `🌅 Рассвет ${view.day}`,
        cls: "",
        sub: view.lastDawn?.headline || "Город просыпается…",
      };
    case "day":
      return {
        badge: `☀️ День ${view.day} · Обсуждение`,
        cls: "",
        sub: "Обсудите улики в чате. Когда будете готовы — жмите «К голосованию».",
      };
    case "vote":
      return {
        badge: `⚖️ Голосование · День ${view.day}`,
        cls: "vote",
        sub: you?.alive
          ? you.vote
            ? "Ваш голос учтён! Ждём остальных."
            : "Нажмите на подозреваемого за 3D-столом, чтобы проголосовать против него."
          : "Выбывшие наблюдают за голосованием.",
      };
    case "verdict":
      return {
        badge: "Приговор города",
        cls: "vote",
        sub: view.lastVerdict?.eliminatedId
          ? "Город вынес свой вердикт…"
          : "Сегодня обошлось без изгнания.",
      };
    case "over":
      return {
        badge: "Финал партии",
        cls: "",
        sub: view.winReason || "Партия завершена!",
      };
    default:
      return { badge: "Мафия", cls: "", sub: "" };
  }
}

function renderActiveHud(hudLayer, view) {
  const pm = phaseMeta(view);
  const you = view.you;
  const role = you?.role ? ROLES[you.role] : null;
  const sec = secondsLeft(view.phaseEndsAt);

  hudLayer.innerHTML = `
    <div class="hud-top">
      <div class="phase-banner">
        <div class="phase-head">
          <span class="phase-badge ${pm.cls}">${pm.badge}</span>
          ${view.phaseEndsAt ? `<span class="phase-timer" id="phaseTimer">${sec}с</span>` : ""}
        </div>
        <p class="phase-sub">${esc(pm.sub)}</p>
      </div>
      <div class="hud-tools">
        <button class="hud-pill" id="resetCamBtn" title="Вернуть камеру">🎥 Сброс камеры</button>
      </div>
    </div>
    <div class="hud-bottom">
      ${
        role
          ? `<div class="role-card" id="roleCard" style="--rc:${role.color}" title="Нажмите, чтобы скрыть/показать роль">
              <span class="role-icon">${S.roleHidden ? "🙈" : role.icon}</span>
              <div class="role-info">
                <small>${you.alive ? "Ваша роль (клик — скрыть)" : "Вы выбыли · ваша роль"}</small>
                <strong>${S.roleHidden ? "Скрыто" : esc(role.name)}</strong>
                <span>${S.roleHidden ? "Нажмите, чтобы подсмотреть" : esc(role.desc)}</span>
              </div>
            </div>`
          : "<span></span>"
      }
      <span class="cam-hint">🖱️ Тяните — вращать 3D-стол · Клик по игроку — выбор</span>
    </div>
  `;

  document.getElementById("resetCamBtn")?.addEventListener("click", () => scene3d?.resetCamera());
  document.getElementById("roleCard")?.addEventListener("click", () => {
    S.roleHidden = !S.roleHidden;
    render();
  });
}

function renderActiveSide(sidePanel, view) {
  const you = view.you;
  const role = you?.role ? ROLES[you.role] : null;

  // Верхний блок контекстных действий
  let actionHtml = "";
  if (view.phase === "over") {
    const winTitle =
      view.winner === "town" ? "🏆 Победа Мирных!" : view.winner === "mafia" ? "🎩 Победа Мафии!" : "🔪 Победа Маньяка!";
    const canRestart = S.mode === "solo" || S.onlineData?.you === S.onlineData?.host;
    actionHtml = `
      <div class="side-section">
        <div class="win-banner">
          <h2>${winTitle}</h2>
          <p>${esc(view.winReason)}</p>
          <div class="btn-row">
            ${canRestart ? `<button class="btn primary" id="rematchBtn">🔄 Сыграть ещё</button>` : ""}
            <button class="btn" id="exitGameBtn">В меню</button>
          </div>
        </div>
      </div>
    `;
  } else if (view.phase === "reveal") {
    actionHtml = `
      <div class="side-section action-box">
        <div class="action-title">Ваша карта открыта</div>
        <button class="btn primary" id="readyBtn" ${you?.ready ? "disabled" : ""}>
          ${you?.ready ? "✓ Ждём остальных…" : "🌙 Понял, наступает ночь"}
        </button>
      </div>
    `;
  } else if (view.phase === "night" && you?.alive && role?.night && you.validNightTargets.length) {
    actionHtml = `
      <div class="side-section action-box">
        <div class="action-title">${role.icon} ${esc(role.actionLabel)}</div>
        <div class="target-chips">
          ${you.validNightTargets
            .map((tid) => {
              const p = view.players.find((x) => x.id === tid);
              if (!p) return "";
              return `<button class="t-chip ${you.nightTarget === tid ? "active" : ""}" data-target="${tid}">${esc(p.name)}</button>`;
            })
            .join("")}
        </div>
      </div>
    `;
  } else if (view.phase === "day" && you?.alive) {
    actionHtml = `
      <div class="side-section action-box">
        <div class="action-title">Дневное обсуждение</div>
        <button class="btn gold" id="readyBtn" ${you.ready ? "disabled" : ""}>
          ${you.ready ? "✓ Ждём перехода…" : "⚖️ Перейти к голосованию"}
        </button>
      </div>
    `;
  } else if (view.phase === "vote" && you?.alive) {
    const candidates = view.players.filter((p) => p.alive && p.id !== you.id);
    actionHtml = `
      <div class="side-section action-box">
        <div class="action-title">⚖️ Проголосуйте за изгнание</div>
        <div class="target-chips">
          ${candidates
            .map(
              (p) =>
                `<button class="t-chip ${you.vote === p.id ? "active" : ""}" data-target="${p.id}">${esc(p.name)}</button>`,
            )
            .join("")}
          <button class="t-chip ${you.vote === "skip" ? "active" : ""}" data-skip="1">Воздержаться</button>
        </div>
      </div>
    `;
  }

  // Содержимое активной вкладки
  let bodyHtml = "";
  if (S.tab === "chat") {
    bodyHtml = view.chat
      .map((m) =>
        m.system
          ? `<div class="msg sys ${esc(m.kind || "")}">${esc(m.text)}</div>`
          : `<div class="msg"><span class="msg-author">${esc(m.name)}:</span>${esc(m.text)}</div>`,
      )
      .join("");
  } else if (S.tab === "roster") {
    bodyHtml = view.players
      .map((p) => {
        const av = AVATARS[p.avatar % AVATARS.length];
        const seatId = p.id;
        const face = window.lcFaces?.[seatId]; // личная аватарка из профиля
        const r = p.role ? ROLES[p.role] : null;
        return `<div class="roster-row ${p.alive ? "" : "dead"}">
          ${withMedals(seatId, `<span class="av-dot" style="background:${av.style === "diva" ? av.dress : av.suit}">${face ? `<img src="${esc(face)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%">` : av.style === "diva" ? "💋" : "🎩"}</span>`)}
          <div class="roster-meta">
            <strong>${esc(p.name)} ${p.id === you?.id ? "(вы)" : ""}</strong>
            <small>${r ? `${r.icon} ${r.name}` : p.alive ? "За столом" : "Выбыл"}</small>
          </div>
          ${p.voted && view.phase === "vote" ? `<span style="font-size:12px;color:var(--gold)">✓</span>` : ""}
        </div>`;
      })
      .join("");
  } else {
    const notes = you?.notes || [];
    bodyHtml = notes.length
      ? notes
          .map((n) => `<div class="msg sys ${esc(n.kind || "")}">Ночь ${n.day}: ${esc(n.text)}</div>`)
          .join("")
      : `<p style="font-size:13px;color:var(--muted);text-align:center;margin-top:20px">Здесь появятся ваши тайные досье и ночные события.</p>`;
  }

  const canChat = you?.alive && (view.phase === "day" || view.phase === "vote" || view.phase === "dawn");

  sidePanel.innerHTML = `
    ${actionHtml}
    <div class="side-tabs">
      <button class="side-tab ${S.tab === "chat" ? "on" : ""}" data-tab="chat">💬 Чат</button>
      <button class="side-tab ${S.tab === "roster" ? "on" : ""}" data-tab="roster">👥 Стол (${view.players.filter((p) => p.alive).length})</button>
      <button class="side-tab ${S.tab === "notes" ? "on" : ""}" data-tab="notes">🕵️ Досье${you?.notes?.length ? ` (${you.notes.length})` : ""}</button>
    </div>
    <div class="side-body" id="sideScroll">${bodyHtml}</div>
    ${
      S.tab === "chat"
        ? `<form class="chat-form" id="chatForm">
            ${
              canChat
                ? `<div class="quick-phrases">
                    <button type="button" class="q-btn" data-q="Я мирный, клянусь!">Я мирный!</button>
                    <button type="button" class="q-btn" data-q="Кто-то за столом явно врёт…">Кто-то врёт…</button>
                    <button type="button" class="q-btn" data-q="Давайте не сливать голоса впустую!">Не сливаем!</button>
                    <button type="button" class="q-btn" data-q="Красотка сегодня спасла вечер 💋">Красотка 💋</button>
                  </div>`
                : ""
            }
            <div class="chat-row">
              <input class="m-input" id="chatInput" maxlength="180" placeholder="${canChat ? "Написать за стол…" : "Ночью тишина…"}" ${canChat ? "" : "disabled"} autocomplete="off" />
              <button class="btn primary" type="submit" ${canChat ? "" : "disabled"}>→</button>
            </div>
          </form>`
        : ""
    }
  `;

  const scroll = document.getElementById("sideScroll");
  if (scroll && S.tab === "chat") scroll.scrollTop = scroll.scrollHeight;

  sidePanel.querySelectorAll("[data-tab]").forEach((b) =>
    b.addEventListener("click", () => {
      S.tab = b.dataset.tab;
      render();
    }),
  );
  sidePanel.querySelectorAll("[data-target]").forEach((b) =>
    b.addEventListener("click", () => handleSelectTarget(b.dataset.target)),
  );
  sidePanel.querySelector("[data-skip]")?.addEventListener("click", () => {
    playSound("click");
    doGameAction("vote", { targetId: "skip" });
    toast("Вы воздержались");
  });
  document.getElementById("readyBtn")?.addEventListener("click", () => {
    playSound("click");
    doGameAction("ready");
  });
  document.getElementById("rematchBtn")?.addEventListener("click", () => {
    if (S.mode === "solo") startSolo();
    else sendOnlineAction({ action: "start" });
  });
  document.getElementById("exitGameBtn")?.addEventListener("click", goHome);
  sidePanel.querySelectorAll("[data-q]").forEach((b) =>
    b.addEventListener("click", () => {
      playSound("click");
      doGameAction("chat", { text: b.dataset.q });
    }),
  );
  document.getElementById("chatForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = document.getElementById("chatInput");
    const txt = inp?.value.trim();
    if (!txt) return;
    inp.value = "";
    doGameAction("chat", { text: txt });
  });
}

// ---------- Старт приложения (подхват ?room=CODE из URL) ----------
async function boot() {
  if (S.room) {
    S.key = readLS("key:" + S.room, "");
    try {
      const data = await api("GET");
      S.onlineData = data;
      if (data.you) {
        S.mode = "online";
        startOnlinePolling();
      } else {
        S.mode = "join";
      }
    } catch {
      toast("Комната не найдена или закрыта");
      S.room = "";
      history.replaceState(null, "", location.pathname);
      S.mode = "home";
    }
  }
  render();
}

boot();
