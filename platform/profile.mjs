// Профиль игрока на всей платформе Los Cerezos Games.
// (Личная аватарка за игровым столом — см. «Личные аватарки за столом» ниже.)
//  • В шапке каждой игры рядом с кнопкой «Игры» — аватарка и выбранные значки (клик — окно профиля).
//  • Вход и регистрация — общие со «Слопопопией» (/api/account). Без входа достижения копятся
//    на этом устройстве и переносятся в профиль после входа.
//  • Достижения считаются по событиям игр: игра шлёт window "lc:game" (см. ach-rules.mjs).
//  • Друзья по нику, их профили, приглашения в свою комнату.
// Подключается из /platform/nav.mjs; на витрине — слотом <span data-platform-profile></span>.

import { ACHIEVEMENTS, ACH_BY_ID, GAMES, MAX_BADGES, STATS, TIERS, unlockedBy, withDerived } from "./achievements.mjs";
import { medalSvg } from "./medals.mjs";

const API = "/api/profile";
const KEY = { mem: "msc:ach-mem", guest: "msc:ach-guest", pending: "msc:ach-pending", seenInv: "msc:ach-seen-invites", chipCache: "msc:chip-cache" };
const POLL_MS = 30_000;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const read = (k, fallback) => {
  try {
    const v = JSON.parse(localStorage.getItem(k));
    return v ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c);
const fmtDate = (t) => (t ? new Date(t).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) : "—");

// ---------- Состояние ----------
const S = {
  ready: false, // узнали, вошёл ли игрок
  data: null, // ответ GET /api/profile для вошедшего
  tab: "profile",
  other: null, // открытый чужой профиль
  otherLogin: null,
  authMode: "login",
  error: "",
  busy: false,
  confirmRemove: null,
};
const signedIn = () => !!S.data?.user;

// Гость: счётчики и открытые достижения на этом устройстве.
function guest() {
  const g = read(KEY.guest, null);
  return g && typeof g === "object" ? { stats: g.stats || {}, unlocked: g.unlocked || {} } : { stats: {}, unlocked: {} };
}
function guestStats(g = guest()) {
  const s = withDerived(g.stats, 0);
  s["all.days"] = -1; // медали за стаж — только с профилем
  return s;
}
const myStats = () => (signedIn() ? S.data.profile.stats : guestStats());
const myUnlocked = () => (signedIn() ? S.data.profile.unlocked : guest().unlocked);
const myBadges = () => (signedIn() ? S.data.profile.badges : []);

// ---------- Сеть ----------
async function api(body, query = "") {
  const res = await fetch(API + query, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try {
    data = await res.json();
  } catch {}
  if (!res.ok) throw Object.assign(new Error(data.error || "Сервер не отвечает"), { status: res.status });
  return data;
}

async function refresh({ quiet = false } = {}) {
  try {
    const d = await api(null, quiet ? "?quiet=1" : "");
    const before = S.data;
    S.data = d.user ? d : null;
    S.ready = true;
    if (S.data) {
      const fresh = [...(S.data.profile.fresh || []), ...(await mergeGuest())];
      notifyFresh([...new Set(fresh)]);
      notifyInvites(S.data.invites || []);
      if (before && S.data.incoming.length > before.incoming.length) {
        const fresh = S.data.incoming.filter((x) => !before.incoming.some((y) => y.login === x.login));
        for (const f of fresh) toast(`<div><small>Заявка в друзья</small><b>${esc(f.login)}</b></div><button class="lc-pd-btn" data-pd-open="friends">Открыть</button>`);
      }
    }
    flush();
  } catch {
    // Сервер профилей недоступен (например, игра открыта отдельно от платформы) — работаем как гость.
    S.ready = true;
    S.data = null;
    flush();
  }
  paint();
}

// ---------- Учёт достижений ----------
let rulesP = null;
addEventListener("lc:game", (e) => onGame(e.detail));

// ---------- Личные аватарки за столом ----------
// Игры берут фото из window.lcFaces[id места] (если есть) вместо своего персонажа.
// Своё фото на этом устройстве — в localStorage "msc:profile-avatar" (игры смотрят туда,
// чтобы не предлагать выбирать персонажа).
window.lcFaces ||= {};
const FACE_KEY = "msc:profile-avatar";
const myFace = () => (signedIn() ? S.data.profile.avatar : null);
function rememberFace() {
  try {
    const f = myFace();
    if (f) localStorage.setItem(FACE_KEY, f);
    else localStorage.removeItem(FACE_KEY);
  } catch {}
}
const seated = new Map(); // "game:room:seat" -> когда сообщили серверу
let facesTable = null; // { game, room, at }
let facesById = {};
let medalsById = {}; // id места -> id значков на показ
let lastPlayers = [];
let lcMedalIds = {};
// Ключи: id места, а ещё «av:персонаж:цвет» и «col:цвет» — в наших играх это сочетание
// у каждого за столом своё, и игре хватает одной правки в функции аватарки.
function aliased(byId) {
  const next = { ...byId };
  for (const p of lastPlayers) {
    const f = byId[p?.id];
    if (!f) continue;
    if (p.avatar && typeof p.avatar === "object") next[`av:${p.avatar.ch}:${p.avatar.color}`] = f;
    if (Number.isInteger(p.color)) next["col:" + p.color] = f;
  }
  return next;
}
function publishFaces() {
  const faces = aliased(facesById);
  const medals = aliased(medalsById);
  if (JSON.stringify(faces) === JSON.stringify(window.lcFaces) && JSON.stringify(medals) === JSON.stringify(lcMedalIds)) return;
  window.lcFaces = faces;
  lcMedalIds = medals;
  // Асинхронно: игры перерисовываются по этому событию, а мы можем быть внутри их отрисовки.
  setTimeout(() => dispatchEvent(new CustomEvent("lc:faces", { detail: faces })), 0);
}
// Значки на показ у аватарки игрока за столом: игра отдаёт HTML своей аватарки и ключ места,
// мы дописываем внутрь рядок значков (их видят все). Клики проходят сквозь — ходы не ломаются.
window.lcMedals = (key, html) => {
  const ids = lcMedalIds[key];
  const list = Array.isArray(ids) ? ids.map((id) => ACH_BY_ID[id]).filter(Boolean).slice(0, MAX_BADGES) : [];
  if (!list.length || typeof html !== "string" || !/<\/span>\s*$/.test(html)) return html;
  const row = `<span class="lc-seat-medals" aria-hidden="true">${list.map((a) => medalSvg(a, { size: 20, title: false })).join("")}</span>`;
  return html.replace('class="', 'class="lc-has-medals ').replace(/<\/span>\s*$/, row + "</span>");
};
// В Слопопопии у игроков фигурки — фото туда не подставляем, но соседей по столу всё равно знаем.
let noFaces = false;
function setFaces(byId, medals = {}) {
  facesById = noFaces ? {} : byId;
  medalsById = noFaces ? {} : medals;
  publishFaces();
}
const mine = (you) => {
  const f = noFaces ? null : myFace();
  const b = signedIn() ? myBadges() : [];
  return [f ? { [you]: f } : {}, b.length ? { [you]: b } : {}];
};
// Кто из игроков за этим столом с профилем: [{ seat, login, name }] — для раздела «За этим столом».
let tablePlayers = [];
let tableYou = null;
function setTablePlayers(bySeat) {
  const names = new Map(lastPlayers.map((p) => [String(p?.id), p?.name]));
  const next = Object.entries(bySeat || {})
    .filter(([seat]) => seat !== String(tableYou))
    .map(([seat, login]) => ({ seat, login, name: names.get(seat) || "" }));
  if (JSON.stringify(next) === JSON.stringify(tablePlayers)) return;
  tablePlayers = next;
  if (dlg?.open && !S.other) paint();
}
async function pullFaces(game, room) {
  try {
    const r = await api(null, `/faces?game=${encodeURIComponent(game)}&room=${encodeURIComponent(room)}`);
    if (facesTable?.game === game && facesTable.room === room) {
      setFaces(r.faces || {}, r.badges || {});
      setTablePlayers(r.players);
    }
  } catch {}
}
function onSeat(d) {
  noFaces = d.game === "monopoly";
  tableYou = d.you;
  const players = Array.isArray(d.view.players) ? d.view.players : [];
  if (players !== lastPlayers) {
    lastPlayers = players;
    publishFaces();
  }
  const roomParam = new URLSearchParams(location.search).get("room");
  const online = !!roomParam && String(d.key).toUpperCase() === roomParam.toUpperCase();
  if (!online) {
    // Игра с ботами: в комнату никто не смотрит — своё фото знаем сами.
    if (facesTable) {
      facesTable = null;
      setFaces({});
      setTablePlayers({});
    }
    if (d.you != null) {
      const [f, m] = mine(d.you);
      if (JSON.stringify([f, m]) !== JSON.stringify([facesById, medalsById])) setFaces(f, m);
    }
    return;
  }
  const room = roomParam.toUpperCase();
  const tableChanged = facesTable?.game !== d.game || facesTable.room !== room;
  if (tableChanged || Date.now() - facesTable.at > 15_000) {
    if (tableChanged) {
      setFaces(...(d.you != null ? mine(d.you) : [{}, {}]));
      setTablePlayers({});
    }
    facesTable = { game: d.game, room, at: Date.now() };
    pullFaces(d.game, room);
  }
  // Место заявляют все вошедшие (не только с фото) — чтобы соседи могли открыть их профиль.
  if (signedIn() && d.you != null) {
    const k = d.game + ":" + room + ":" + d.you;
    if (Date.now() - (seated.get(k) || 0) > 5 * 60_000) {
      seated.set(k, Date.now());
      api({ action: "sit", game: d.game, room, seat: String(d.you) })
        .then(() => pullFaces(d.game, room))
        .catch(() => {});
    }
  }
}

async function onGame(d) {
  if (!d || !d.game || !d.view || d.key == null) return;
  try {
    onSeat(d); // синхронно — чтобы игра сразу нарисовала фото
  } catch {}
  rulesP ||= import("./ach-rules.mjs");
  let RULES;
  try {
    ({ RULES } = await rulesP);
  } catch {
    return;
  }
  const rule = RULES[d.game];
  if (!rule) return;
  const all = read(KEY.mem, {});
  const k = d.game + ":" + d.key;
  const mem = all[k] && typeof all[k] === "object" ? all[k] : {};
  const delta = { add: {}, max: {} };
  const out = {
    add(stat, n = 1) {
      delta.add[stat] = (delta.add[stat] || 0) + n;
    },
    max(stat, v) {
      if (Number.isFinite(v) && v > (delta.max[stat] ?? -1)) delta.max[stat] = v;
    },
  };
  let done;
  try {
    done = rule(d.view, d.you, mem, out);
  } catch (err) {
    console.warn("[достижения]", err);
    return;
  }
  // Память сохраняем сразу (до await), чтобы следующая перерисовка не посчитала то же самое ещё раз.
  mem.t = Date.now();
  all[k] = mem;
  const keys = Object.keys(all);
  if (keys.length > 40) keys.sort((a, b) => (all[a].t || 0) - (all[b].t || 0)).slice(0, keys.length - 40).forEach((x) => delete all[x]);
  write(KEY.mem, all);
  try {
    await done;
  } catch {}
  queue(d.game, delta);
}

// Изменения копятся в localStorage и уходят на сервер пачкой (или в гостевой прогресс).
function queue(game, delta) {
  const known = myStats();
  const add = Object.fromEntries(Object.entries(delta.add).filter(([, n]) => n > 0));
  const max = Object.fromEntries(Object.entries(delta.max).filter(([s, v]) => v > (Number(known[game + "." + s]) || 0)));
  if (!Object.keys(add).length && !Object.keys(max).length) return;
  const pending = read(KEY.pending, {});
  const p = (pending[game] ||= { add: {}, max: {} });
  for (const [s, n] of Object.entries(add)) p.add[s] = (p.add[s] || 0) + n;
  for (const [s, v] of Object.entries(max)) p.max[s] = Math.max(p.max[s] || 0, v);
  write(KEY.pending, pending);
  clearTimeout(flushTimer);
  flushTimer = setTimeout(flush, 1200);
}

let flushTimer = null;
let flushing = false;
async function flush() {
  if (!S.ready || flushing) return;
  const pending = read(KEY.pending, {});
  const games = Object.keys(pending);
  if (!games.length) return;
  write(KEY.pending, {});
  if (!signedIn()) {
    const g = guest();
    for (const game of games) {
      for (const [s, n] of Object.entries(pending[game].add || {})) {
        const key = game + "." + s;
        if (STATS[key] === "add") g.stats[key] = (Number(g.stats[key]) || 0) + n;
      }
      for (const [s, v] of Object.entries(pending[game].max || {})) {
        const key = game + "." + s;
        if (STATS[key] === "max") g.stats[key] = Math.max(Number(g.stats[key]) || 0, v);
      }
    }
    const fresh = unlockedBy(guestStats(g)).filter((id) => !g.unlocked[id]);
    for (const id of fresh) g.unlocked[id] = Date.now();
    write(KEY.guest, g);
    notifyFresh(fresh, true);
    paint();
    return;
  }
  flushing = true;
  const fresh = [];
  try {
    for (const game of games) {
      try {
        const r = await api({ action: "track", game, add: pending[game].add, max: pending[game].max });
        Object.assign(S.data.profile, { stats: r.stats, unlocked: r.unlocked });
        fresh.push(...(r.fresh || []));
      } catch (e) {
        if (e.status >= 500 || !e.status) {
          // Сеть или сервер — вернём в очередь и попробуем позже.
          const again = read(KEY.pending, {});
          again[game] ||= { add: {}, max: {} };
          for (const [s, n] of Object.entries(pending[game].add || {})) again[game].add[s] = (again[game].add[s] || 0) + n;
          for (const [s, v] of Object.entries(pending[game].max || {})) again[game].max[s] = Math.max(again[game].max[s] || 0, v);
          write(KEY.pending, again);
        }
      }
    }
  } finally {
    flushing = false;
  }
  notifyFresh(fresh);
  paint();
}

// После входа переносим гостевой прогресс в профиль.
async function mergeGuest() {
  const g = guest();
  const byGame = {};
  for (const [key, v] of Object.entries(g.stats)) {
    const [game, stat] = key.split(".");
    if (!GAMES[game] || game === "all" || !(Number(v) > 0)) continue;
    const kind = STATS[key];
    if (kind !== "add" && kind !== "max") continue;
    (byGame[game] ||= { add: {}, max: {} })[kind][stat] = v;
  }
  if (!Object.keys(byGame).length) return [];
  write(KEY.guest, { stats: {}, unlocked: {} });
  const fresh = [];
  for (const [game, d] of Object.entries(byGame)) {
    try {
      const r = await api({ action: "track", game, ...d });
      Object.assign(S.data.profile, { stats: r.stats, unlocked: r.unlocked });
      fresh.push(...(r.fresh || []));
    } catch {}
  }
  return fresh;
}

// ---------- Всплывашки ----------
let toastBox = null;
function toast(html, ms = 6000) {
  if (!toastBox) {
    toastBox = document.createElement("div");
    toastBox.className = "lc-toasts";
    toastBox.setAttribute("popover", "manual"); // верхний слой — видно даже поверх открытого окна профиля
    document.body.appendChild(toastBox);
  }
  try {
    toastBox.hidePopover();
    toastBox.showPopover();
  } catch {}
  const el = document.createElement("div");
  el.className = "lc-toast";
  el.innerHTML = html + `<button class="lc-toast-x" aria-label="Закрыть">×</button>`;
  el.addEventListener("click", (e) => {
    const open = e.target.closest("[data-pd-open]");
    if (open) {
      S.tab = open.dataset.pdOpen;
      openDialog();
    }
    if (e.target.closest("button, a")) el.remove();
  });
  toastBox.appendChild(el);
  if (ms) setTimeout(() => el.remove(), ms);
  while (toastBox.children.length > 4) toastBox.firstChild.remove();
}

// Звук достижения: свой, синтезированный (без чужих файлов) — короткий «дзынь» с переливом.
let audio = null;
function chime() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    const t0 = audio.currentTime + 0.02;
    const out = audio.createGain();
    out.gain.value = 0.22;
    out.connect(audio.destination);
    // Два быстрых тона вверх + звонкий «хвост» из обертонов.
    const notes = [
      [659.25, 0, 0.16],
      [987.77, 0.09, 0.55],
      [1318.5, 0.09, 0.45],
      [1975.5, 0.11, 0.3],
    ];
    for (const [f, at, len] of notes) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = f > 1500 ? "sine" : "triangle";
      o.frequency.setValueAtTime(f, t0 + at);
      g.gain.setValueAtTime(0, t0 + at);
      g.gain.linearRampToValueAtTime(f > 1500 ? 0.35 : 1, t0 + at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + at + len);
      o.connect(g).connect(out);
      o.start(t0 + at);
      o.stop(t0 + at + len + 0.05);
    }
  } catch {}
}

function notifyFresh(ids, isGuest = false) {
  const list = ids.map((id) => ACH_BY_ID[id]).filter(Boolean);
  if (list.length) chime();
  list.slice(0, 3).forEach((a, i) =>
    setTimeout(
      () =>
        toast(
          `${medalSvg(a, { size: 48, title: false })}<div><small>Новое достижение · ${TIERS[a.tier].short}</small><b>${esc(a.name)}</b>${esc(a.desc)}${isGuest ? `<br><small>Войдите, чтобы сохранить значок в профиль</small>` : ""}</div>`,
          7000,
        ),
      i * 900,
    ),
  );
  if (list.length > 3) setTimeout(() => toast(`<div><b>И ещё ${list.length - 3} ${plural(list.length - 3, "достижение", "достижения", "достижений")}!</b></div><button class="lc-pd-btn" data-pd-open="ach">Смотреть</button>`), 2800);
}

function notifyInvites(invites) {
  let seen = read(KEY.seenInv, []);
  for (const inv of invites) {
    if (seen.includes(inv.id)) continue;
    seen.push(inv.id);
    const here = location.pathname + location.search === inv.url;
    if (!here) showInvite(inv);
  }
  write(KEY.seenInv, seen.slice(-50));
}

// Приглашение — крупной карточкой по центру экрана, чтобы сразу заметить.
let inviteBox = null;
function showInvite(inv) {
  if (!inviteBox) {
    inviteBox = document.createElement("div");
    inviteBox.className = "lc-invite";
    inviteBox.setAttribute("popover", "manual");
    inviteBox.addEventListener("click", (e) => {
      const card = e.target.closest(".lc-invite-card");
      if (e.target.closest("[data-inv-later]") && card) card.remove();
      if (!inviteBox.children.length) {
        try {
          inviteBox.hidePopover();
        } catch {}
        inviteBox.hidden = true;
      }
    });
    document.body.appendChild(inviteBox);
  }
  const game = GAMES[inv.game];
  const card = document.createElement("div");
  card.className = "lc-invite-card";
  card.innerHTML = `
    <div class="lc-invite-ava">${avaHtml(inv.from.avatar, inv.from.login)}</div>
    <small>Приглашение в игру</small>
    <b>${esc(inv.from.login)}</b>
    <span>зовёт в ${esc(game?.icon || "")} ${esc(game?.name || inv.game)}</span>
    <div class="lc-pd-row"><a class="lc-pd-btn primary" href="${esc(inv.url)}">Играть</a><button class="lc-pd-btn" data-inv-later>Не сейчас</button></div>`;
  inviteBox.replaceChildren(card); // показываем самое свежее приглашение
  inviteBox.hidden = false;
  try {
    inviteBox.hidePopover();
    inviteBox.showPopover();
  } catch {}
  chime();
}

// ---------- Кнопка в шапке ----------
const initial = (login) => esc((login || "?").trim().charAt(0).toUpperCase() || "?");
const avaHtml = (url, login) => (url ? `<img src="${esc(url)}" width="26" height="26" style="width:100%;height:100%;object-fit:cover;display:block" alt="">` : initial(login));
const CHIP_AVA_STYLE = 'style="display:inline-grid;place-items:center;width:26px;height:26px;border-radius:8px;overflow:hidden;flex:none"';
const CHIP_BADGES_STYLE = 'style="display:inline-flex;align-items:center;gap:1px;min-width:22px;height:22px"';

function chipHtml() {
  if (!signedIn()) {
    const cached = !S.ready ? read(KEY.chipCache, null) : null;
    if (cached && cached.login) {
      const badges = (cached.badges || []).map((id) => ACH_BY_ID[id]).filter(Boolean);
      return (
        `<span class="lc-prof-ava" ${CHIP_AVA_STYLE}>${avaHtml(cached.avatar, cached.login)}</span>` +
        (badges.length ? `<span class="lc-prof-badges" ${CHIP_BADGES_STYLE}>${badges.map((a) => medalSvg(a, { size: 22 })).join("")}</span>` : `<span class="lc-prof-login">${esc(cached.login)}</span>`)
      );
    }
    const n = Object.keys(guest().unlocked).length;
    return `<span class="lc-prof-ava" ${CHIP_AVA_STYLE}>👤</span><span class="lc-prof-login">${S.ready ? "Войти" : "Профиль"}</span>${n ? `<span class="lc-prof-dot" title="Достижения на этом устройстве">${n}</span>` : ""}`;
  }
  const p = S.data.profile;
  const badges = p.badges.map((id) => ACH_BY_ID[id]).filter(Boolean);
  const alerts = S.data.incoming.length + S.data.invites.length;
  return (
    `<span class="lc-prof-ava" ${CHIP_AVA_STYLE}>${avaHtml(p.avatar, p.login)}</span>` +
    (badges.length ? `<span class="lc-prof-badges" ${CHIP_BADGES_STYLE}>${badges.map((a) => medalSvg(a, { size: 22 })).join("")}</span>` : `<span class="lc-prof-login">${esc(p.login)}</span>`) +
    (alerts ? `<span class="lc-prof-dot">${alerts}</span>` : "")
  );
}

function makeChip() {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "lc-prof";
  b.style.cssText = "display:inline-flex;align-items:center;gap:5px;height:34px;padding:0 8px 0 3px;flex-shrink:0";
  b.title = "Профиль, достижения и друзья";
  b.addEventListener("click", (e) => {
    e.stopPropagation();
    S.other = null;
    openDialog();
  });
  return b;
}

function paintChips() {
  if (signedIn()) {
    const p = S.data.profile;
    write(KEY.chipCache, { login: p.login, avatar: p.avatar, badges: p.badges });
  } else if (S.ready) {
    write(KEY.chipCache, null);
  }
  const html = chipHtml();
  const isGuest = !signedIn() && (S.ready || !read(KEY.chipCache, null)?.login);
  for (const c of document.querySelectorAll(".lc-prof")) {
    if (c.dataset.html !== html) {
      c.innerHTML = html;
      c.dataset.html = html;
    }
    c.classList.toggle("is-guest", isGuest);
  }
}

function mount() {
  for (const nav of document.querySelectorAll(".lc-nav")) if (!nav.querySelector(":scope > .lc-prof")) nav.appendChild(makeChip());
  for (const slot of document.querySelectorAll("[data-platform-profile]")) if (!slot.querySelector(".lc-prof")) slot.appendChild(makeChip());
  paintChips();
}

// ---------- Окно профиля ----------
let dlg = null;
function openDialog() {
  if (!dlg) {
    dlg = document.createElement("dialog");
    dlg.className = "lc-pd";
    dlg.addEventListener("click", onDialogClick);
    dlg.addEventListener("submit", onSubmit);
    dlg.addEventListener("change", onChange);
    dlg.addEventListener("close", () => {
      S.other = null;
      S.error = "";
    });
    document.body.appendChild(dlg);
  }
  S.error = "";
  renderDialog();
  if (!dlg.open) dlg.showModal();
  if (signedIn()) refresh();
}

function paint() {
  if (S.ready) rememberFace();
  paintChips();
  if (dlg?.open) renderDialog();
}

function renderDialog() {
  if (!dlg) return;
  const scroll = dlg.querySelector(".lc-pd-body")?.scrollTop || 0;
  let head, tabs = "", body;
  if (S.other || S.otherLogin) {
    head = `<button class="lc-pd-back" data-pd="back" aria-label="Назад">←</button><h2>${esc(S.otherLogin)}</h2>`;
    body = S.other ? otherHtml(S.other) : `<p class="lc-pd-muted">Загружаем профиль…</p>`;
  } else if (!signedIn()) {
    head = `<h2>Профиль игрока</h2>`;
    tabs = tabsHtml([["profile", "Вход"], ["ach", "Достижения"]]);
    body = S.tab === "ach" ? achHtml(myStats(), myUnlocked(), false) : authHtml();
  } else {
    const d = S.data;
    head = `<h2>${esc(d.profile.login)}</h2>`;
    const n = d.incoming.length;
    tabs = tabsHtml([["profile", "Профиль"], ["ach", `Достижения · ${Object.keys(d.profile.unlocked).length}/${ACHIEVEMENTS.length}`], ["friends", `Друзья${n ? ` (+${n})` : ""}`]]);
    body = S.tab === "ach" ? achHtml(myStats(), myUnlocked(), true) : S.tab === "friends" ? friendsHtml() : meHtml();
  }
  dlg.innerHTML =
    `<div class="lc-pd-head">${head}<button class="lc-pd-x" data-pd="close" aria-label="Закрыть">×</button></div>` +
    tabs +
    `<div class="lc-pd-body">${body}</div>`;
  const b = dlg.querySelector(".lc-pd-body");
  if (b) b.scrollTop = scroll;
}

function tabsHtml(list) {
  if (!list.some(([id]) => id === S.tab)) S.tab = list[0][0];
  return `<div class="lc-pd-tabs" role="tablist">${list.map(([id, t]) => `<button class="lc-pd-tab${S.tab === id ? " is-on" : ""}" data-pd-tab="${id}" role="tab">${esc(t)}</button>`).join("")}</div>`;
}

function authHtml() {
  const reg = S.authMode === "register";
  const n = Object.keys(guest().unlocked).length;
  return `
    <h3>${reg ? "Регистрация" : "Вход"}</h3>
    <p class="lc-pd-muted">Аккаунт один на весь сайт — тот же, что в «Слопопопии». Регистрация по желанию: без неё всё работает, а достижения копятся на этом устройстве${n ? ` (уже ${n})` : ""} и перенесутся в профиль после входа.</p>
    <form class="lc-pd-form" data-form="auth">
      <input class="lc-pd-input" name="login" maxlength="32" autocomplete="username" placeholder="Ник" required>
      <input class="lc-pd-input" name="password" type="password" maxlength="512" autocomplete="${reg ? "new-password" : "current-password"}" placeholder="Пароль" required>
      <div class="lc-pd-row"><button class="lc-pd-btn primary" ${S.busy ? "disabled" : ""}>${reg ? "Зарегистрироваться" : "Войти"}</button></div>
      <p class="lc-pd-err">${esc(S.error)}</p>
    </form>
    <p class="lc-pd-muted">${reg ? "Уже есть аккаунт?" : "Нет аккаунта?"} <button class="lc-pd-link" data-pd="auth-mode">${reg ? "Войти" : "Зарегистрироваться"}</button></p>
    <h3>Что даёт профиль</h3>
    <p class="lc-pd-muted">Своя аватарка и значки рядом с ней в шапке всех игр, ${ACHIEVEMENTS.length} достижений, друзья и приглашения в игру.</p>`;
}

function statsTable(stats) {
  const rows = Object.entries(GAMES)
    .filter(([g]) => g !== "all")
    .map(([g, info]) => `<div class="lc-pd-stat"><b>${info.icon} ${esc(info.name)}</b><span>Сыграно ${stats[g + ".played"] || 0} · побед ${stats[g + ".won"] || 0}</span></div>`)
    .join("");
  return `<div class="lc-pd-stats">${rows}</div>`;
}

function showcase(badges, editable) {
  const slots = [];
  for (let i = 0; i < MAX_BADGES; i++) {
    const a = ACH_BY_ID[badges[i]];
    slots.push(a ? `<div class="lc-pd-slot full" title="${esc(a.name)}">${medalSvg(a, { size: 50 })}</div>` : `<div class="lc-pd-slot">${editable ? "пусто" : ""}</div>`);
  }
  return `<div class="lc-pd-showcase">${slots.join("")}</div>`;
}

function meHtml() {
  const p = S.data.profile;
  const days = p.stats["all.days"] || 0;
  return `
    <div class="lc-pd-me">
      <div class="lc-pd-bigava">${avaHtml(p.avatar, p.login)}</div>
      <div>
        <div class="lc-pd-muted">С нами с ${fmtDate(p.since)} · ${days} ${plural(days, "день", "дня", "дней")}</div>
        <div class="lc-pd-muted">Всего сыграно ${p.stats["all.played"] || 0} · побед ${p.stats["all.won"] || 0}</div>
        <div class="lc-pd-row" style="margin-top:8px">
          <label class="lc-pd-btn small">Загрузить аватарку<input type="file" accept="image/*" data-pd-file hidden></label>
          ${p.avatar ? `<button class="lc-pd-btn small" data-pd="avatar-clear">Убрать</button>` : ""}
        </div>
        <p class="lc-pd-err">${esc(S.error)}</p>
      </div>
    </div>
    <h3>Значок на показ</h3>
    ${showcase(p.badges, true)}
    <p class="lc-pd-muted">Выбирайте значки во вкладке «Достижения» — нажмите на полученное достижение.</p>
    <h3>По играм</h3>
    ${statsTable(p.stats)}
    <div class="lc-pd-row" style="margin-top:16px">
      <button class="lc-pd-btn danger small" data-pd="logout" style="margin-left:auto">Выйти из аккаунта</button>
    </div>`;
}

function achHtml(stats, unlocked, pickable, badges = myBadges()) {
  let html = pickable ? `<p class="lc-pd-muted">Нажмите на полученный значок, чтобы выставить его на показ: он будет у вашей аватарки в шапке и за игровым столом, его увидят все игроки.</p>` : "";
  if (!signedIn() && !S.other) html += `<p class="lc-pd-muted">Это прогресс на этом устройстве. Войдите, чтобы сохранить его в профиль и выставлять значки.</p>`;
  for (const [g, info] of Object.entries(GAMES)) {
    const list = ACHIEVEMENTS.filter((a) => a.game === g);
    const got = list.filter((a) => unlocked[a.id]).length;
    html += `<h3>${info.icon} ${esc(info.name)} <small>${got}/${list.length}</small></h3><div class="lc-pd-grid">`;
    for (const a of list) {
      const has = !!unlocked[a.id];
      const val = Math.max(0, Number(stats[a.stat]) || 0);
      const pct = a.goal ? Math.min(100, Math.round((val / a.goal) * 100)) : 0;
      const picked = badges.includes(a.id);
      const tag = has && pickable ? "button" : "div";
      html +=
        `<${tag} class="lc-pd-ach${has ? "" : " is-locked"}${picked ? " is-picked" : ""}"${tag === "button" ? ` data-pd-pick="${a.id}" type="button"` : ""} title="${esc(a.desc)}">` +
        medalSvg(a, { size: 46, title: false }) +
        `<div><b>${esc(a.name)}</b><span>${esc(a.desc)}</span>` +
        (has
          ? `<i>${TIERS[a.tier].short} · ${fmtDate(unlocked[a.id])}</i>`
          : a.goal > 1 && !S.other
            ? `<div class="lc-pd-bar"><div style="width:${pct}%"></div></div><i>${Math.min(val, a.goal)} / ${a.goal}</i>`
            : `<i>${TIERS[a.tier].short}</i>`) +
        `</div>${picked ? `<span class="lc-pd-pin">★</span>` : ""}</${tag}>`;
    }
    html += `</div>`;
  }
  return html;
}

function roomUrl() {
  const slug = location.pathname.split("/").filter(Boolean)[0];
  const room = new URLSearchParams(location.search).get("room");
  if (!slug || !room || !GAMES[slug] || slug === "all") return null;
  return `/${slug}/?room=${encodeURIComponent(room)}`;
}

function friendRow(f, buttons) {
  const badges = f.badges.map((id) => ACH_BY_ID[id]).filter(Boolean);
  return `<div class="lc-pd-friend">
    <span class="lc-prof-ava">${avaHtml(f.avatar, f.login)}</span>
    <div class="lc-pd-fname">
      <b><span class="lc-pd-online${f.online ? " on" : ""}" title="${f.online ? "В сети" : "Не в сети"}"></span><button class="lc-pd-link" data-pd-user="${esc(f.login)}">${esc(f.login)}</button>${badges.map((a) => medalSvg(a, { size: 18 })).join("")}</b>
    </div>
    <div class="lc-pd-row">${buttons}</div>
  </div>`;
}

// Соседи по столу с профилем — нажмите на ник, чтобы открыть профиль. В самой игре клики
// не перехватываем: там нажатие на игрока бывает ходом (выбрать цель, проголосовать).
function tableHtml() {
  if (!tablePlayers.length) return "";
  const d = S.data;
  const rel = (login) => {
    const h = login.toLowerCase();
    const has = (list) => list.some((f) => f.login.toLowerCase() === h);
    if (has(d.friends)) return `<span class="lc-pd-muted">друг</span>`;
    if (has(d.outgoing)) return `<span class="lc-pd-muted">заявка отправлена</span>`;
    if (has(d.incoming)) return `<button class="lc-pd-btn small primary" data-pd-accept="${esc(login)}">Принять</button>`;
    return `<button class="lc-pd-btn small" data-pd-add="${esc(login)}">В друзья</button>`;
  };
  return `<h3>За этим столом <small>${tablePlayers.length}</small></h3><div class="lc-pd-list">${tablePlayers
    .map(
      (t) => `<div class="lc-pd-friend">
    <span class="lc-prof-ava">${avaHtml(facesById[t.seat] || null, t.login)}</span>
    <div class="lc-pd-fname"><b><button class="lc-pd-link" data-pd-user="${esc(t.login)}">${esc(t.login)}</button></b>${
      t.name && t.name.toLowerCase() !== t.login.toLowerCase() ? `<span class="lc-pd-muted">в игре: ${esc(t.name)}</span>` : ""
    }</div>
    <div class="lc-pd-row">${rel(t.login)}</div>
  </div>`,
    )
    .join("")}</div>`;
}

function friendsHtml() {
  const d = S.data;
  const room = roomUrl();
  const game = room && GAMES[room.split("/")[1]];
  let html = room
    ? `<div class="lc-pd-room">Вы в комнате ${esc(game.name)} — нажмите «Позвать», и у друга появится приглашение.</div>`
    : `<p class="lc-pd-muted">Чтобы позвать друга в игру, создайте комнату в любой игре и откройте этот список оттуда.</p>`;
  html += tableHtml();
  html += `<form class="lc-pd-row" data-form="friend"><input class="lc-pd-input" name="login" maxlength="32" placeholder="Ник друга" required style="flex:1"><button class="lc-pd-btn primary">Добавить</button></form><p class="lc-pd-err">${esc(S.error)}</p>`;
  if (d.invites.length) {
    html += `<h3>Приглашения</h3><div class="lc-pd-list">${d.invites
      .map((i) => friendRow(i.from, `<a class="lc-pd-btn small primary" href="${esc(i.url)}">${esc(GAMES[i.game]?.name || i.game)} →</a><button class="lc-pd-btn small" data-pd-dismiss="${esc(i.id)}">✕</button>`))
      .join("")}</div>`;
  }
  if (d.incoming.length) {
    html += `<h3>Хотят дружить</h3><div class="lc-pd-list">${d.incoming
      .map((f) => friendRow(f, `<button class="lc-pd-btn small primary" data-pd-accept="${esc(f.login)}">Принять</button><button class="lc-pd-btn small" data-pd-remove="${esc(f.login)}">Отклонить</button>`))
      .join("")}</div>`;
  }
  html += `<h3>Друзья <small>${d.friends.length}</small></h3>`;
  html += d.friends.length
    ? `<div class="lc-pd-list">${d.friends
        .map((f) =>
          friendRow(
            f,
            (room ? `<button class="lc-pd-btn small primary" data-pd-invite="${esc(f.login)}">Позвать</button>` : "") +
              (S.confirmRemove === f.login
                ? `<button class="lc-pd-btn small danger" data-pd-remove="${esc(f.login)}">Точно удалить?</button>`
                : `<button class="lc-pd-btn small" data-pd-ask-remove="${esc(f.login)}" title="Удалить из друзей">✕</button>`),
          ),
        )
        .join("")}</div>`
    : `<p class="lc-pd-muted">Пока никого. Добавьте друга по нику — ему придёт заявка.</p>`;
  if (d.outgoing.length) {
    html += `<h3>Ждём ответа</h3><div class="lc-pd-list">${d.outgoing.map((f) => friendRow(f, `<button class="lc-pd-btn small" data-pd-remove="${esc(f.login)}">Отменить</button>`)).join("")}</div>`;
  }
  return html;
}

function otherHtml(o) {
  const rel = o.relation;
  const action = !signedIn()
    ? ""
    : rel === "friend"
      ? `<span class="lc-pd-muted">В друзьях</span>`
      : rel === "outgoing"
        ? `<span class="lc-pd-muted">Заявка отправлена</span>`
        : rel === "incoming"
          ? `<button class="lc-pd-btn small primary" data-pd-accept="${esc(o.login)}">Принять заявку</button>`
          : rel === "self"
            ? ""
            : `<button class="lc-pd-btn small primary" data-pd-add="${esc(o.login)}">Добавить в друзья</button>`;
  const stats = {};
  for (const [g, v] of Object.entries(o.games)) {
    stats[g + ".played"] = v.played;
    stats[g + ".won"] = v.won;
  }
  const count = Object.keys(o.unlocked).length;
  return `
    <div class="lc-pd-me">
      <div class="lc-pd-bigava">${avaHtml(o.avatar, o.login)}</div>
      <div>
        <div><span class="lc-pd-online${o.online ? " on" : ""}"></span> ${o.online ? "В сети" : "Не в сети"}</div>
        <div class="lc-pd-muted">${o.since ? `С нами с ${fmtDate(o.since)}` : "Ещё не заходил в профиль"}</div>
        <div class="lc-pd-muted">Всего сыграно ${o.total.played} · побед ${o.total.won} · достижений ${count}/${ACHIEVEMENTS.length}</div>
        <div class="lc-pd-row" style="margin-top:8px">${action}</div>
        <p class="lc-pd-err">${esc(S.error)}</p>
      </div>
    </div>
    <h3>Значки</h3>
    ${showcase(o.badges, false)}
    <h3>По играм</h3>
    ${statsTable(stats)}
    ${achHtml({}, o.unlocked, false, o.badges)}`;
}

// ---------- Действия ----------
async function act(body, { reload = true } = {}) {
  S.busy = true;
  S.error = "";
  try {
    const r = await api(body);
    if (reload) await refresh();
    return r;
  } catch (e) {
    S.error = e.message;
    paint();
    return null;
  } finally {
    S.busy = false;
  }
}

async function openOther(login) {
  S.otherLogin = login;
  S.other = null;
  S.error = "";
  renderDialog();
  try {
    const r = await api(null, "?user=" + encodeURIComponent(login));
    if (S.otherLogin === login) S.other = r.profile;
  } catch (e) {
    S.error = e.message;
    S.otherLogin = null;
  }
  renderDialog();
}

async function onDialogClick(e) {
  if (e.target === dlg) return dlg.close(); // клик по затемнению
  const t = e.target.closest("button, [data-pd-tab]");
  if (!t) return;
  const ds = t.dataset;
  if (ds.pd === "close") return dlg.close();
  if (ds.pd === "back") {
    S.other = null;
    S.otherLogin = null;
    S.error = "";
    return renderDialog();
  }
  if (ds.pdTab) {
    S.tab = ds.pdTab;
    S.error = "";
    S.confirmRemove = null;
    return renderDialog();
  }
  if (ds.pd === "auth-mode") {
    S.authMode = S.authMode === "login" ? "register" : "login";
    S.error = "";
    return renderDialog();
  }
  if (ds.pd === "logout") {
    try {
      await fetch("/api/account", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
    } catch {}
    S.data = null;
    S.tab = "profile";
    return paint();
  }
  if (ds.pd === "avatar-clear") return act({ action: "avatar", avatar: null });
  if (ds.pdPick) return pickBadge(ds.pdPick);
  if (ds.pdUser) return openOther(ds.pdUser);
  if (ds.pdAccept) {
    await act({ action: "friend-accept", login: ds.pdAccept });
    if (S.otherLogin) openOther(S.otherLogin);
    return;
  }
  if (ds.pdAdd) {
    await act({ action: "friend-add", login: ds.pdAdd });
    if (S.otherLogin) openOther(S.otherLogin);
    return;
  }
  if (ds.pdAskRemove) {
    S.confirmRemove = ds.pdAskRemove;
    return renderDialog();
  }
  if (ds.pdRemove) {
    S.confirmRemove = null;
    return act({ action: "friend-remove", login: ds.pdRemove });
  }
  if (ds.pdDismiss) return act({ action: "dismiss", id: ds.pdDismiss });
  if (ds.pdInvite) {
    const r = await act({ action: "invite", login: ds.pdInvite, url: roomUrl() }, { reload: false });
    if (r) {
      t.textContent = "Позвали ✓";
      t.disabled = true;
    }
  }
}

async function pickBadge(id) {
  const now = myBadges();
  let next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
  if (next.length > MAX_BADGES) next = next.slice(next.length - MAX_BADGES); // самый старый уступает место
  S.data.profile.badges = next; // сразу показываем, сервер подтвердит
  paint();
  await act({ action: "badges", badges: next });
}

async function onSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const f = new FormData(form);
  if (form.dataset.form === "friend") {
    const login = String(f.get("login") || "").trim();
    if (!login) return;
    const r = await act({ action: "friend-add", login });
    if (r) {
      toast(`<div><b>${esc(login)}</b>${r.status === "friend" ? " теперь в друзьях" : ": заявка отправлена"}</div>`, 4000);
    }
    return;
  }
  if (form.dataset.form === "auth") {
    S.busy = true;
    S.error = "";
    renderDialog();
    try {
      const res = await fetch("/api/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: S.authMode, login: String(f.get("login") || ""), password: String(f.get("password") || "") }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Не получилось войти");
      S.tab = "profile";
      await refresh();
      if (!signedIn()) S.error = "Вход прошёл, но профиль не загрузился — обновите страницу";
    } catch (err) {
      S.error = err.message;
    } finally {
      S.busy = false;
      paint();
    }
  }
}

// Аватарка: обрезаем по центру в квадрат 128×128 и сжимаем в WebP (или JPEG).
async function onChange(e) {
  const input = e.target.closest("[data-pd-file]");
  if (!input?.files?.[0]) return;
  const file = input.files[0];
  S.error = "";
  try {
    if (!file.type.startsWith("image/")) throw new Error("Выберите картинку");
    if (file.size > 15 * 1024 * 1024) throw new Error("Картинка слишком большая (до 15 МБ)");
    const bmp = await createImageBitmap(file);
    const side = Math.min(bmp.width, bmp.height);
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    c.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 128, 128);
    let url = c.toDataURL("image/webp", 0.86);
    if (!url.startsWith("data:image/webp")) url = c.toDataURL("image/jpeg", 0.86);
    await act({ action: "avatar", avatar: url });
  } catch (err) {
    S.error = err.message || "Не удалось открыть картинку";
    paint();
  }
}

// ---------- Запуск ----------
function init() {
  if (!document.querySelector('link[href="/platform/profile.css"]')) {
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "/platform/profile.css";
    document.head.appendChild(l);
  }
  mount();
  // Игры перерисовывают шапку — возвращаем кнопку профиля на место.
  new MutationObserver(() => {
    let missing = true;
    try {
      missing = !!document.querySelector(".lc-nav:not(:has(> .lc-prof)), [data-platform-profile]:not(:has(.lc-prof))");
    } catch {}
    if (missing) mount();
  }).observe(document.body, { childList: true, subtree: true });
  refresh();
  setInterval(() => {
    if (!document.hidden && signedIn()) refresh();
  }, POLL_MS);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && signedIn()) refresh();
  });
  addEventListener("pagehide", () => {
    // Уходим со страницы — отправим накопленное, если успеем.
    const pending = read(KEY.pending, {});
    if (!signedIn() || !Object.keys(pending).length) return;
    write(KEY.pending, {});
    for (const [game, d] of Object.entries(pending)) {
      fetch(API, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "track", game, add: d.add, max: d.max }) }).catch(() => {});
    }
  });
}

if (!window.__lcProfile) {
  window.__lcProfile = true;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
}
