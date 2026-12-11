// Логика профилей: аватарка, значки, достижения, друзья и приглашения.
// Без зависимостей от Node — хранилище передаётся снаружи (см. profile-api.mjs), поэтому
// модуль легко проверять в тестах с хранилищем в памяти.
//
// store:
//   get(accountId) -> profile | null          put(accountId, profile)
//   byPub(pub) -> accountId | null            account(handle) -> { id, login } | null
//   loginOf(accountId) -> string | null
// Аккаунты (логин/пароль) — общие с «Слопопопией», сервис их только читает.

import { ACH_BY_ID, ACHIEVEMENTS, GAMES, MAX_BADGES, PLAY_GAMES, STATS, unlockedBy, withDerived } from "../platform/achievements.mjs";

export const LIMITS = {
  avatarBytes: 64 * 1024,
  friends: 200,
  requests: 50,
  invites: 20,
  inviteTtl: 2 * 3600 * 1000,
  onlineMs: 3 * 60 * 1000,
  addPerCall: 500,
  maxValue: 10_000_000,
};

export class UserError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const randomHex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => v.toString(16).padStart(2, "0")).join("");
export const handleOf = (login) => String(login ?? "").trim().normalize("NFKC").toLowerCase();

// Значки на показ: только полученные и не больше MAX_BADGES (лимит мог уменьшиться).
const shownBadges = (p) => (p.badges || []).filter((b) => p.unlocked[b]).slice(0, MAX_BADGES);

function blank(now) {
  return { v: 1, pub: randomHex(9), created: now, seen: now, avatar: null, avatarRev: 0, badges: [], stats: {}, unlocked: {}, friends: [], incoming: [], outgoing: [], invites: [] };
}

const SPECIAL_UNLOCKS = { greenlight: ["all.dev"] };

export function createProfileService(store, { now = () => Date.now() } = {}) {
  async function load(id) {
    let p = await store.get(id);
    if (!p) {
      p = blank(now());
      refreshUnlocks(p);
      await store.put(id, p);
    }
    return p;
  }

  // Открыть достижения, которые положены по счётчикам (в том числе за стаж) и персональные награды. Возвращает id новых.
  function refreshUnlocks(p, login = "") {
    const stats = withDerived(p.stats, p.created, now());
    const fresh = [];
    for (const id of unlockedBy(stats)) {
      if (!p.unlocked[id]) {
        p.unlocked[id] = now();
        fresh.push(id);
      }
    }
    const special = SPECIAL_UNLOCKS[String(login || "").trim().toLowerCase()];
    if (special) {
      for (const id of special) {
        if (!p.unlocked[id]) {
          p.unlocked[id] = now();
          fresh.push(id);
        }
      }
    }
    return fresh;
  }

  const avatarUrl = (p) => (p.avatar ? `/api/profile/avatar/${p.pub}?v=${p.avatarRev}` : null);

  async function card(id, p = null) {
    p ||= await store.get(id);
    const login = await store.loginOf(id);
    if (!login) return null;
    return {
      login,
      avatar: p ? avatarUrl(p) : null,
      badges: p ? shownBadges(p) : [],
      online: !!p && now() - (p.seen || 0) < LIMITS.onlineMs,
    };
  }

  async function cards(ids) {
    const out = [];
    for (const id of ids) {
      const c = await card(id);
      if (c) out.push(c);
    }
    return out.sort((a, b) => Number(b.online) - Number(a.online) || a.login.localeCompare(b.login, "ru"));
  }

  async function other(login) {
    const acc = await store.account(handleOf(login));
    if (!acc) throw new UserError("Игрока с таким ником нет", 404);
    return acc;
  }

  // ---------- Чтение ----------

  // Свой профиль целиком. touch — отметить «был в сети».
  async function me(user, { touch = true } = {}) {
    const p = await load(user.id);
    const fresh = refreshUnlocks(p, user.login);
    p.invites = p.invites.filter((x) => now() - x.at < LIMITS.inviteTtl);
    if (touch) p.seen = now();
    await store.put(user.id, p);
    const invites = [];
    for (const x of p.invites) {
      const from = await card(x.from);
      if (from) invites.push({ id: x.id, from, url: x.url, game: x.game, at: x.at });
    }
    return {
      user: { login: user.login },
      profile: {
        login: user.login,
        since: p.created,
        avatar: avatarUrl(p),
        badges: shownBadges(p),
        stats: withDerived(p.stats, p.created, now()),
        unlocked: p.unlocked,
        fresh,
      },
      friends: await cards(p.friends),
      incoming: await cards(p.incoming),
      outgoing: await cards(p.outgoing),
      invites,
    };
  }

  // Чужой профиль по нику (виден всем).
  async function show(login, viewer = null) {
    const acc = await other(login);
    const p = await store.get(acc.id);
    if (p && refreshUnlocks(p, acc.login).length) await store.put(acc.id, p); // медаль за стаж могла «дозреть»
    const stats = p ? withDerived(p.stats, p.created, now()) : withDerived({}, 0, now());
    const games = {};
    for (const g of PLAY_GAMES) games[g] = { played: stats[g + ".played"] || 0, won: stats[g + ".won"] || 0 };
    let relation = "none";
    if (viewer) {
      if (viewer.id === acc.id) relation = "self";
      else {
        const v = await store.get(viewer.id);
        if (v?.friends.includes(acc.id)) relation = "friend";
        else if (v?.outgoing.includes(acc.id)) relation = "outgoing";
        else if (v?.incoming.includes(acc.id)) relation = "incoming";
      }
    }
    return {
      profile: {
        login: acc.login,
        since: p?.created || null,
        avatar: p ? avatarUrl(p) : null,
        badges: p ? shownBadges(p) : [],
        unlocked: p?.unlocked || {},
        online: !!p && now() - (p.seen || 0) < LIMITS.onlineMs,
        total: { played: stats["all.played"], won: stats["all.won"] },
        games,
        relation,
      },
    };
  }

  async function avatar(pub) {
    const id = await store.byPub(String(pub));
    const p = id && (await store.get(id));
    return p?.avatar || null;
  }

  // ---------- Изменения ----------

  async function track(user, input) {
    const game = String(input?.game || "");
    if (!GAMES[game] || game === "all") throw new UserError("Неизвестная игра");
    const p = await load(user.id);
    for (const [kind, values] of [["add", input.add], ["max", input.max]]) {
      if (values == null) continue;
      if (typeof values !== "object" || Array.isArray(values)) throw new UserError("Некорректные счётчики");
      for (const [name, raw] of Object.entries(values)) {
        const key = game + "." + name;
        if (STATS[key] !== kind) throw new UserError("Неизвестный счётчик: " + name);
        const n = Math.floor(Number(raw));
        if (!Number.isFinite(n) || n < 0) throw new UserError("Некорректное значение счётчика");
        const old = Number(p.stats[key]) || 0;
        if (kind === "add") p.stats[key] = Math.min(LIMITS.maxValue, old + Math.min(n, LIMITS.addPerCall));
        else p.stats[key] = Math.max(old, Math.min(n, LIMITS.maxValue));
      }
    }
    const fresh = refreshUnlocks(p, user.login);
    await store.put(user.id, p);
    return { fresh, stats: withDerived(p.stats, p.created, now()), unlocked: p.unlocked };
  }

  async function setAvatar(user, dataUrl) {
    const p = await load(user.id);
    if (dataUrl == null || dataUrl === "") p.avatar = null;
    else {
      const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(dataUrl));
      if (!m) throw new UserError("Аватарка должна быть картинкой PNG, JPEG или WebP");
      const bytes = Math.floor((m[2].length * 3) / 4);
      if (bytes > LIMITS.avatarBytes) throw new UserError("Аватарка слишком большая");
      const head = atob(m[2].slice(0, 24));
      const ok =
        (m[1] === "png" && head.startsWith("\x89PNG")) ||
        (m[1] === "jpeg" && head.startsWith("\xff\xd8\xff")) ||
        (m[1] === "webp" && head.startsWith("RIFF") && head.slice(8, 12) === "WEBP");
      if (!ok) throw new UserError("Файл не похож на картинку");
      p.avatar = dataUrl;
    }
    p.avatarRev = (p.avatarRev || 0) + 1;
    await store.put(user.id, p);
    return { avatar: avatarUrl(p) };
  }

  async function setBadges(user, list) {
    if (!Array.isArray(list)) throw new UserError("Некорректный список значков");
    const p = await load(user.id);
    const badges = [...new Set(list.map(String))];
    if (badges.length > MAX_BADGES) throw new UserError(MAX_BADGES === 1 ? "Можно выставить только один значок" : `Можно выставить не больше ${MAX_BADGES} значков`);
    for (const b of badges) if (!ACH_BY_ID[b] || !p.unlocked[b]) throw new UserError("Этот значок ещё не получен");
    p.badges = badges;
    await store.put(user.id, p);
    return { badges };
  }

  // Заявка в друзья. Если тот уже звал нас — сразу дружим.
  async function friendAdd(user, login) {
    const acc = await other(login);
    if (acc.id === user.id) throw new UserError("Себя добавить нельзя");
    const me_ = await load(user.id);
    const them = await load(acc.id);
    if (me_.friends.includes(acc.id)) return { status: "friend" };
    if (me_.incoming.includes(acc.id)) return friendAccept(user, login);
    if (me_.friends.length >= LIMITS.friends) throw new UserError("Слишком много друзей");
    if (them.incoming.length >= LIMITS.requests) throw new UserError("У игрока слишком много заявок — попробуйте позже");
    if (!me_.outgoing.includes(acc.id)) me_.outgoing.push(acc.id);
    if (!them.incoming.includes(user.id)) them.incoming.push(user.id);
    await store.put(user.id, me_);
    await store.put(acc.id, them);
    return { status: "outgoing" };
  }

  async function friendAccept(user, login) {
    const acc = await other(login);
    const me_ = await load(user.id);
    const them = await load(acc.id);
    if (!me_.incoming.includes(acc.id)) throw new UserError("Заявки от этого игрока нет");
    if (me_.friends.length >= LIMITS.friends || them.friends.length >= LIMITS.friends) throw new UserError("Слишком много друзей");
    me_.incoming = me_.incoming.filter((x) => x !== acc.id);
    them.outgoing = them.outgoing.filter((x) => x !== user.id);
    me_.outgoing = me_.outgoing.filter((x) => x !== acc.id);
    them.incoming = them.incoming.filter((x) => x !== user.id);
    if (!me_.friends.includes(acc.id)) me_.friends.push(acc.id);
    if (!them.friends.includes(user.id)) them.friends.push(user.id);
    await store.put(user.id, me_);
    await store.put(acc.id, them);
    return { status: "friend" };
  }

  // Удалить из друзей / отклонить заявку / отозвать свою заявку.
  async function friendRemove(user, login) {
    const acc = await other(login);
    const me_ = await load(user.id);
    const them = await load(acc.id);
    const drop = (list, id) => list.filter((x) => x !== id);
    me_.friends = drop(me_.friends, acc.id);
    me_.incoming = drop(me_.incoming, acc.id);
    me_.outgoing = drop(me_.outgoing, acc.id);
    them.friends = drop(them.friends, user.id);
    them.incoming = drop(them.incoming, user.id);
    them.outgoing = drop(them.outgoing, user.id);
    me_.invites = me_.invites.filter((x) => x.from !== acc.id);
    them.invites = them.invites.filter((x) => x.from !== user.id);
    await store.put(user.id, me_);
    await store.put(acc.id, them);
    return { status: "none" };
  }

  // Позвать друга в игру: url — адрес комнаты на этом же сайте, например /flip/?room=ABCD.
  async function invite(user, login, url) {
    const acc = await other(login);
    const me_ = await load(user.id);
    if (!me_.friends.includes(acc.id)) throw new UserError("Звать в игру можно только друзей");
    const m = /^\/([a-z0-9][a-z0-9-]{0,31})\/(?:\?[A-Za-z0-9=&_%.-]{0,120})?$/.exec(String(url || ""));
    if (!m || !GAMES[m[1]] || m[1] === "all") throw new UserError("Некорректная ссылка на игру");
    const them = await load(acc.id);
    them.invites = them.invites.filter((x) => now() - x.at < LIMITS.inviteTtl && !(x.from === user.id && x.url === url));
    them.invites.push({ id: randomHex(6), from: user.id, url, game: m[1], at: now() });
    if (them.invites.length > LIMITS.invites) them.invites.splice(0, them.invites.length - LIMITS.invites);
    await store.put(acc.id, them);
    return { ok: true };
  }

  async function dismiss(user, inviteId) {
    const p = await load(user.id);
    p.invites = p.invites.filter((x) => x.id !== inviteId);
    await store.put(user.id, p);
    return { ok: true };
  }

  // ---------- Личные аватарки за игровым столом ----------
  // Игрок с профилем сообщает: «в игре game, комнате room я сижу на месте seat».
  // Остальные за столом получают фото по номеру места. Хранится в памяти, живёт 12 часов.
  // Место занимает первый, кто его заявил, — подменить чужое фото нельзя.
  const seats = new Map(); // "game:ROOM" -> { at, seats: Map(seat -> accountId) }
  const SEAT_TTL = 12 * 3600 * 1000;
  const tableKey = (game, room) => {
    if (!GAMES[game] || game === "all") throw new UserError("Неизвестная игра");
    const r = String(room || "").toUpperCase();
    if (!/^[A-Z0-9]{3,16}$/.test(r)) throw new UserError("Некорректная комната");
    return game + ":" + r;
  };
  function sweep() {
    if (seats.size < 2000) return;
    for (const [k, t] of seats) if (now() - t.at > SEAT_TTL) seats.delete(k);
    while (seats.size > 2000) seats.delete(seats.keys().next().value);
  }

  async function sit(user, game, room, seat) {
    const key = tableKey(game, room);
    const s = String(seat || "");
    if (!/^[\w.:-]{1,64}$/.test(s)) throw new UserError("Некорректное место");
    let t = seats.get(key);
    if (!t || now() - t.at > SEAT_TTL) seats.set(key, (t = { at: now(), seats: new Map() }));
    t.at = now();
    const owner = t.seats.get(s);
    if (owner && owner !== user.id) return { ok: false };
    for (const [k, id] of t.seats) if (id === user.id && k !== s) t.seats.delete(k); // пересел — старое место свободно
    t.seats.set(s, user.id);
    sweep();
    return { ok: true };
  }

  async function faces(game, room) {
    const t = seats.get(tableKey(game, room));
    const out = {};
    const players = {}; // место -> ник: чтобы из окна профиля открыть профиль соседа по столу
    const badges = {}; // место -> значки на показ: их видят все за столом
    if (!t || now() - t.at > SEAT_TTL) return { faces: out, players, badges };
    for (const [seat, id] of t.seats) {
      const p = await store.get(id);
      if (p?.avatar) out[seat] = avatarUrl(p);
      if (p && shownBadges(p).length) badges[seat] = shownBadges(p);
      const login = await store.loginOf(id);
      if (login) players[seat] = login;
    }
    return { faces: out, players, badges };
  }

  return { me, show, avatar, track, setAvatar, setBadges, friendAdd, friendAccept, friendRemove, invite, dismiss, sit, faces };
}

// Действия POST /api/profile → методы сервиса.
export async function dispatch(service, user, input) {
  if (!input || typeof input !== "object") throw new UserError("Некорректные данные");
  if (!user) throw new UserError("Войдите в аккаунт", 401);
  switch (input.action) {
    case "track":
      return service.track(user, input);
    case "avatar":
      return service.setAvatar(user, input.avatar);
    case "badges":
      return service.setBadges(user, input.badges);
    case "friend-add":
      return service.friendAdd(user, input.login);
    case "friend-accept":
      return service.friendAccept(user, input.login);
    case "friend-remove":
      return service.friendRemove(user, input.login);
    case "invite":
      return service.invite(user, input.login, input.url);
    case "dismiss":
      return service.dismiss(user, String(input.id || ""));
    case "sit":
      return service.sit(user, input.game, input.room, input.seat);
    default:
      throw new UserError("Неизвестное действие");
  }
}

export const CATALOG = { games: GAMES, achievements: ACHIEVEMENTS };
