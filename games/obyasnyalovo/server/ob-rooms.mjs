// Комнаты онлайн-игры «Объяснялово». Чистая логика без node:http —
// game.mjs только переводит HTTP-запросы в вызовы rooms.handle().
import { newGame, act, view, tick, dropPlayer, MAX_PLAYERS, MIN_PLAYERS, MAX_SIDES, TIMES } from "../public/ob-game.mjs";

export const RESULT_MS = 20_000; // экран итогов хода: потом ход переходит сам
export const ROOM_TTL_MS = 12 * 60 * 60 * 1000;
export const MAX_ROOMS = 1000;
export const AVATAR_COUNT = 16;
export const COLOR_COUNT = 12;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const bad = (msg, status = 400) => new HttpError(status, msg);
function randomString(length, alphabet) {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}
const newKey = () => randomString(32, "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789");
const newId = () => randomString(10, "abcdefghijklmnopqrstuvwxyz0123456789");
function cleanName(name) {
  return String(name ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 20) || "Игрок";
}
const validAvatar = (a) => a && Number.isInteger(a.ch) && a.ch >= 0 && a.ch < AVATAR_COUNT && Number.isInteger(a.color) && a.color >= 0 && a.color < COLOR_COUNT;
function freeAvatar(taken, wanted) {
  const usedCh = new Set(taken.map((a) => a?.ch));
  const usedCol = new Set(taken.map((a) => a?.color));
  if (validAvatar(wanted) && !usedCh.has(wanted.ch) && !usedCol.has(wanted.color)) return { ch: wanted.ch, color: wanted.color };
  const pick = (n, used, pref) => (pref != null && !used.has(pref) ? pref : [...Array(n).keys()].find((i) => !used.has(i)) ?? 0);
  return { ch: pick(AVATAR_COUNT, usedCh, wanted?.ch), color: pick(COLOR_COUNT, usedCol, wanted?.color) };
}

export class Rooms {
  constructor({ onChange = () => {} } = {}) {
    this.map = new Map();
    this.timers = new Map();
    this.onChange = onChange;
    this.lastSweep = 0;
  }
  load(list = []) {
    for (const room of list) {
      this.map.set(room.code, room);
      this.schedule(room);
    }
  }
  dump() {
    return [...this.map.values()];
  }

  handle(req) {
    try {
      return { status: 200, body: this.#handle({ ...req, now: Date.now() }) };
    } catch (e) {
      if (e instanceof HttpError) return { status: e.status, body: { error: e.message } };
      if (e.user) return { status: 409, body: { error: e.message } };
      console.error("[obyasnyalovo]", e);
      return { status: 500, body: { error: "Ошибка сервера" } };
    }
  }

  #handle({ method, code, since, key, body, now }) {
    this.sweep(now);
    body = body && typeof body === "object" ? body : {};
    if (method === "GET") {
      const room = this.#room(code);
      const seat = this.#seat(room, key);
      if (room.game && tick(room.game, now)) this.changed(room, now);
      if (since && Number(since) === room.rev) return { same: true, rev: room.rev, now };
      return this.state(room, seat, now);
    }
    if (method !== "POST") throw bad("Метод не поддерживается", 405);
    const action = String(body.action || "");
    if (action === "create") {
      if (this.map.size >= MAX_ROOMS) throw bad("Сервер переполнен, попробуйте позже", 503);
      let roomCode;
      do roomCode = randomString(6, ALPHABET);
      while (this.map.has(roomCode));
      const seat = { id: newId(), name: cleanName(body.name), key: newKey(), side: 0, avatar: freeAvatar([], body.avatar) };
      const room = { code: roomCode, rev: 0, created: now, touched: now, host: seat.id, seats: [seat], game: null, wins: {}, opts: { mode: "solo", call: true, level: 1, seconds: 60 } };
      this.map.set(roomCode, room);
      this.changed(room, now);
      return { ...this.state(room, seat, now), key: seat.key };
    }
    const room = this.#room(code);
    let seat = this.#seat(room, key);
    if (action === "join") {
      if (seat) return { ...this.state(room, seat, now), key: seat.key };
      if (room.game && room.game.phase !== "over") throw bad("Партия уже идёт — дождитесь, пока она закончится", 409);
      if (room.seats.length >= MAX_PLAYERS) throw bad("Комната заполнена", 409);
      const counts = Array.from({ length: 2 }, (_, i) => room.seats.filter((s) => s.side === i).length);
      seat = { id: newId(), name: this.#uniqueName(room, cleanName(body.name)), key: newKey(), side: counts[1] < counts[0] ? 1 : 0 };
      seat.avatar = freeAvatar(room.seats.map((s) => s.avatar), body.avatar);
      room.seats.push(seat);
      this.changed(room, now);
      return { ...this.state(room, seat, now), key: seat.key };
    }
    if (!seat) throw bad("Вы не в этой комнате", 403);
    const isHost = seat.id === room.host;
    const needHost = () => {
      if (!isHost) throw bad("Это может сделать только хозяин комнаты", 403);
    };
    const needLobby = () => {
      if (room.game && room.game.phase !== "over") throw bad("Партия уже идёт", 409);
    };
    const startGame = () => {
      if (room.seats.length < MIN_PLAYERS) throw bad("Нужно хотя бы двое — позовите друзей по ссылке", 409);
      room.game = newGame(room.seats, room.opts);
      room.game.tallied = false;
    };
    switch (action) {
      case "opts": {
        needHost();
        needLobby();
        const o = body.opts || {};
        if (o.mode === "teams" || o.mode === "solo") room.opts.mode = o.mode;
        if (typeof o.call === "boolean") room.opts.call = o.call;
        if ([0, 1, 2, 3].includes(o.level)) room.opts.level = o.level;
        if (TIMES.includes(o.seconds)) room.opts.seconds = o.seconds;
        break;
      }
      case "side": {
        needLobby();
        const side = Number(body.side);
        if (!Number.isInteger(side) || side < 0 || side >= MAX_SIDES) throw bad("Нет такой команды");
        const target = body.id && isHost ? room.seats.find((s) => s.id === body.id) : seat;
        if (!target) throw bad("Нет такого игрока");
        target.side = side;
        break;
      }
      case "avatar": {
        needLobby();
        const a = body.avatar;
        if (!validAvatar(a)) throw bad("Неизвестный персонаж");
        const others = room.seats.filter((s) => s !== seat);
        if (others.some((s) => s.avatar?.ch === a.ch)) throw bad("Этого персонажа уже выбрал другой игрок", 409);
        if (others.some((s) => s.avatar?.color === a.color)) throw bad("Этот цвет уже занят", 409);
        seat.avatar = { ch: a.ch, color: a.color };
        break;
      }
      case "kick": {
        needHost();
        needLobby();
        if (body.id === room.host) throw bad("Нельзя выгнать хозяина");
        room.seats = room.seats.filter((s) => s.id !== body.id);
        break;
      }
      case "start":
        needHost();
        needLobby();
        startGame();
        break;
      case "again":
        needHost();
        if (!room.game || room.game.phase !== "over") throw bad("Партия ещё не закончена", 409);
        room.seats = room.seats.filter((s) => s.key);
        startGame();
        break;
      case "lobby":
        needHost();
        if (!room.game || room.game.phase !== "over") throw bad("Партия ещё не закончена", 409);
        room.game = null;
        room.seats = room.seats.filter((s) => s.key);
        break;
      case "leave":
        this.#leave(room, seat, now);
        return { left: true };
      default:
        if (!room.game) throw bad("Партия ещё не началась", 409);
        act(room.game, seat.id, action, body, now);
    }
    this.changed(room, now);
    return this.state(room, seat, now);
  }

  #room(code) {
    const room = this.map.get(String(code || "").toUpperCase());
    if (!room) throw bad("Комната не найдена — возможно, она устарела", 404);
    return room;
  }
  #seat(room, key) {
    return (key && room.seats.find((s) => s.key && s.key === key)) || null;
  }
  #uniqueName(room, name) {
    let result = name;
    for (let i = 2; room.seats.some((s) => s.name === result); i++) result = `${name} ${i}`;
    return result;
  }
  #leave(room, seat, now) {
    const g = room.game;
    if (g && g.phase !== "over") {
      // Ушёл посреди партии: место остаётся (его команда играет дальше), но ключ гаснет.
      seat.key = null;
      dropPlayer(g, seat.id, now);
    } else room.seats = room.seats.filter((s) => s !== seat);
    const humans = room.seats.filter((s) => s.key);
    if (!humans.length) return this.remove(room.code);
    if (room.host === seat.id) room.host = humans[0].id;
    this.changed(room, now);
  }

  state(room, seat, now) {
    return {
      room: room.code,
      rev: room.rev,
      now,
      you: seat?.id || null,
      host: room.host,
      wins: room.wins || {},
      opts: room.opts,
      seats: room.seats.map((s) => ({ id: s.id, name: s.name, avatar: s.avatar, side: s.side, away: !s.key })),
      game: room.game ? view(room.game, seat?.id, now) : null,
    };
  }

  changed(room, now = Date.now()) {
    const g = room.game;
    if (g && g.phase === "over" && !g.tallied && g.winner != null) {
      g.tallied = true;
      room.wins ||= {};
      for (const id of g.sides[g.winner].members) room.wins[id] = (room.wins[id] || 0) + 1;
    }
    room.rev++;
    room.touched = now;
    this.schedule(room);
    this.onChange(room);
  }

  remove(code) {
    clearTimeout(this.timers.get(code));
    this.timers.delete(code);
    this.map.delete(code);
    this.onChange(null);
  }

  // Таймеры: конец минуты объяснения и переход хода после итогов.
  schedule(room) {
    clearTimeout(this.timers.get(room.code));
    this.timers.delete(room.code);
    const g = room.game;
    if (!g) return;
    let wait, run;
    if (g.phase === "explain") {
      wait = g.turnEnd - Date.now();
      run = () => tick(g, Date.now() + 50);
    } else if (g.phase === "result") {
      wait = g.resultAt + RESULT_MS - Date.now();
      run = () => {
        const nextSide = g.sides[(g.turn + 1) % g.sides.length];
        act(g, nextSide.members[0], "next", {}, Date.now() + 10_000);
      };
    } else return;
    const timer = setTimeout(() => {
      this.timers.delete(room.code);
      if (this.map.get(room.code) !== room) return;
      try {
        run();
      } catch (e) {
        console.error("[obyasnyalovo] автоход не удался", room.code, e.message);
      }
      this.changed(room);
    }, Math.max(wait, 50));
    timer.unref?.();
    this.timers.set(room.code, timer);
  }

  sweep(now) {
    if (now - this.lastSweep < 60_000) return;
    this.lastSweep = now;
    for (const room of this.map.values()) if (now - room.touched > ROOM_TTL_MS) this.remove(room.code);
  }
}
