// Комнаты онлайн-игры «Испорченный телефон».
import {
  AVATARS, COLORS, MAX_PLAYERS, MIN_PLAYERS, TIME_OPTIONS,
  newGame, act, tick, view,
} from "../public/gartic-game.mjs";

export const ROOM_TTL_MS = 12 * 60 * 60 * 1000;
export const MAX_ROOMS = 1000;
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

const validAvatar = (a) =>
  a && Number.isInteger(a.ch) && a.ch >= 0 && a.ch < AVATARS.length && Number.isInteger(a.color) && a.color >= 0 && a.color < COLORS.length;

function freeAvatar(taken, wanted) {
  const usedCh = new Set(taken.map((a) => a?.ch));
  const usedCol = new Set(taken.map((a) => a?.color));
  if (validAvatar(wanted) && !usedCh.has(wanted.ch) && !usedCol.has(wanted.color)) return { ch: wanted.ch, color: wanted.color };
  const pick = (n, used, pref) => (pref != null && !used.has(pref) ? pref : [...Array(n).keys()].find((i) => !used.has(i)) ?? 0);
  return { ch: pick(AVATARS.length, usedCh, wanted?.ch), color: pick(COLORS.length, usedCol, wanted?.color) };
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
      console.error("[gartic]", e);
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
      const seat = { id: newId(), name: cleanName(body.name), key: newKey(), avatar: freeAvatar([], body.avatar) };
      const room = { code: roomCode, rev: 0, created: now, touched: now, host: seat.id, seats: [seat], game: null, opts: { drawSec: 60 } };
      this.map.set(roomCode, room);
      this.changed(room, now);
      return { ...this.state(room, seat, now), key: seat.key };
    }

    const room = this.#room(code);
    let seat = this.#seat(room, key);
    if (room.game && tick(room.game, now)) this.changed(room, now);

    if (action === "join") {
      if (seat) {
        seat.name = cleanName(body.name || seat.name);
        this.changed(room, now);
        return { ...this.state(room, seat, now), key: seat.key };
      }
      if (room.game) throw bad("Игра уже идёт", 409);
      if (room.seats.length >= MAX_PLAYERS) throw bad("Комната заполнена", 409);
      const avatar = freeAvatar(room.seats.map((s) => s.avatar), body.avatar);
      seat = { id: newId(), name: cleanName(body.name), key: newKey(), avatar };
      room.seats.push(seat);
      this.changed(room, now);
      return { ...this.state(room, seat, now), key: seat.key };
    }

    if (!seat) throw bad("Войдите в комнату", 401);

    if (action === "avatar") {
      if (room.game) throw bad("Игра уже идёт");
      const taken = room.seats.filter((s) => s.id !== seat.id).map((s) => s.avatar);
      seat.avatar = freeAvatar(taken, body.avatar);
      this.changed(room, now);
      return this.state(room, seat, now);
    }

    if (action === "settings") {
      if (seat.id !== room.host) throw bad("Настройки меняет только хозяин", 403);
      if (room.game) throw bad("Игра уже идёт");
      const sec = Number(body.drawSec);
      if (TIME_OPTIONS.some((t) => t.s === sec)) room.opts.drawSec = sec;
      this.changed(room, now);
      return this.state(room, seat, now);
    }

    if (action === "kick") {
      if (seat.id !== room.host) throw bad("Исключать может только хозяин", 403);
      if (room.game) throw bad("Игра уже идёт");
      const targetId = String(body.id || "");
      if (targetId === seat.id) throw bad("Нельзя выгнать себя");
      const i = room.seats.findIndex((s) => s.id === targetId);
      if (i < 0) throw bad("Игрок не найден", 404);
      room.seats.splice(i, 1);
      this.changed(room, now);
      return this.state(room, seat, now);
    }

    if (action === "leave") {
      if (room.game) throw bad("Нельзя выйти во время партии", 409);
      const i = room.seats.findIndex((s) => s.id === seat.id);
      if (i >= 0) room.seats.splice(i, 1);
      if (room.seats.length === 0) {
        this.drop(room.code);
        return { left: true };
      }
      if (room.host === seat.id) room.host = room.seats[0].id;
      this.changed(room, now);
      return { left: true };
    }

    if (action === "start") {
      if (seat.id !== room.host) throw bad("Начинает только хозяин", 403);
      if (room.game && room.game.phase !== "over") throw bad("Игра уже идёт");
      if (room.seats.length < MIN_PLAYERS) throw bad(`Нужно минимум ${MIN_PLAYERS} игрока`);
      room.game = newGame(room.seats, room.opts, now);
      this.changed(room, now);
      return this.state(room, seat, now);
    }

    if (action === "lobby") {
      if (seat.id !== room.host) throw bad("Возвращает в лобби только хозяин", 403);
      room.game = null;
      this.changed(room, now);
      return this.state(room, seat, now);
    }

    if (room.game && act(room.game, seat.id, action, body, room.host, now)) {
      this.changed(room, now);
      return this.state(room, seat, now);
    }

    throw bad("Неизвестное действие");
  }

  #room(code) {
    const c = String(code || "").trim().toUpperCase();
    const r = this.map.get(c);
    if (!r) throw bad("Комната не найдена", 404);
    return r;
  }
  #seat(room, key) {
    return key ? room.seats.find((s) => s.key === key) || null : null;
  }
  state(room, seat, now) {
    return {
      code: room.code,
      rev: room.rev,
      now,
      you: seat?.id || null,
      host: room.host,
      opts: room.opts,
      seats: room.seats.map((s) => ({ id: s.id, name: s.name, avatar: s.avatar })),
      game: view(room.game, seat?.id || null),
    };
  }
  changed(room, now) {
    room.rev += 1;
    room.touched = now;
    this.schedule(room);
    this.onChange();
  }
  schedule(room) {
    clearTimeout(this.timers.get(room.code));
    if (!room.game || room.game.phase !== "play" || !room.game.deadline) return;
    const ms = Math.max(50, room.game.deadline - Date.now() + 20);
    this.timers.set(
      room.code,
      setTimeout(() => {
        if (room.game && tick(room.game, Date.now())) this.changed(room, Date.now());
      }, ms),
    );
  }
  sweep(now) {
    if (now - this.lastSweep < 60_000) return;
    this.lastSweep = now;
    for (const [c, r] of this.map) {
      if (now - r.touched > ROOM_TTL_MS) this.drop(c);
    }
  }
  drop(code) {
    clearTimeout(this.timers.get(code));
    this.timers.delete(code);
    this.map.delete(code);
    this.onChange();
  }
  close() {
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
  }
}
