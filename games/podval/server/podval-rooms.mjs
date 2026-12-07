// Комнаты онлайн-игры «ПОДВАЛ». Чистая логика без node:http —
// HTTP-обработчик только переводит запросы в вызовы rooms.handle().
import {
  newGame, act, tick, nextWake, view, freeColor, validColor, MAX_PLAYERS, MIN_PLAYERS, TALK_OPTIONS, DEFAULT_TALK,
} from "../public/podval-game.mjs";

export const ROOM_TTL_MS = 12 * 60 * 60 * 1000;
export const MAX_ROOMS = 1000;
const CHAT_KEEP = 100;
const CHAT_SEND = 60;
const CHAT_GAP_MS = 600;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const BOT_NAMES = ["Бот Тушёнка", "Бот Фонарик", "Бот Противогаз", "Бот Сухарик", "Бот Батарейка", "Бот Ведро", "Бот Раскладушка", "Бот Консерва", "Бот Свечка", "Бот Спичка", "Бот Компот"];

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
function cleanText(text, max) {
  return String(text ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
const cleanName = (name) => cleanText(String(name ?? "").replace(/[<>]/g, ""), 20) || "Игрок";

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
      console.error("[podval]", e);
      return { status: 500, body: { error: "Ошибка сервера" } };
    }
  }

  #handle({ method, code, since, key, body, now }) {
    this.sweep(now);
    body = body && typeof body === "object" ? body : {};
    if (method === "GET") {
      const room = this.#room(code);
      // Таймер мог не успеть сработать — догоняем при опросе.
      if (room.game && tick(room.game, now)) this.changed(room, now);
      const seat = this.#seat(room, key);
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
      const seat = { id: newId(), name: cleanName(body.name), key: newKey(), bot: false, color: freeColor([], body.color) };
      const room = { code: roomCode, rev: 0, created: now, touched: now, host: seat.id, seats: [seat], game: null, wins: {}, talkMs: DEFAULT_TALK, chat: [], chatN: 0 };
      this.map.set(roomCode, room);
      this.changed(room, now);
      return { ...this.state(room, seat, now), key: seat.key };
    }
    const room = this.#room(code);
    if (room.game && tick(room.game, now)) this.changed(room, now);
    let seat = this.#seat(room, key);
    if (action === "join") {
      if (seat) return { ...this.state(room, seat, now), key: seat.key };
      if (room.game) throw bad("Игра уже идёт — дождитесь, пока хозяин вернётся в комнату", 409);
      if (room.seats.length >= MAX_PLAYERS) throw bad("Комната заполнена", 409);
      seat = { id: newId(), name: this.#uniqueName(room, cleanName(body.name)), key: newKey(), bot: false };
      seat.color = freeColor(room.seats.map((s) => s.color), body.color);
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
      if (room.game) throw bad("Игра уже идёт", 409);
    };
    const startGame = () => {
      if (room.seats.length < MIN_PLAYERS) throw bad(`Нужно хотя бы ${MIN_PLAYERS} игрока — позовите друзей или добавьте ботов`, 409);
      room.recent ||= { cats: [], feats: [] };
      room.game = newGame(room.seats, { talkMs: room.talkMs, now, recent: room.recent });
      room.game.tallied = false;
      // Запоминаем, что выпало, чтобы следующие партии были с другими катастрофами и находками.
      room.recent.cats = [...room.recent.cats, room.game.cat.t].slice(-60);
      room.recent.feats = [...room.recent.feats, ...room.game.features.map((f) => f.t)].slice(-150);
    };
    switch (action) {
      case "addBot": {
        needHost();
        needLobby();
        if (room.seats.length >= MAX_PLAYERS) throw bad("Мест больше нет", 409);
        const name = BOT_NAMES.find((n) => !room.seats.some((s) => s.name === n)) || "Бот";
        room.seats.push({ id: newId(), name: this.#uniqueName(room, name), key: null, bot: true, color: freeColor(room.seats.map((s) => s.color)) });
        break;
      }
      case "color": {
        needLobby();
        if (!validColor(body.color)) throw bad("Неизвестный цвет");
        if (room.seats.some((s) => s !== seat && s.color === body.color)) throw bad("Этот цвет уже занят", 409);
        seat.color = body.color;
        break;
      }
      case "settings": {
        needHost();
        needLobby();
        if (!TALK_OPTIONS.includes(body.talkMs)) throw bad("Неверное время обсуждения");
        room.talkMs = body.talkMs;
        break;
      }
      case "kick": {
        needHost();
        needLobby();
        if (body.id === room.host) throw bad("Нельзя выгнать хозяина");
        room.seats = room.seats.filter((s) => s.id !== body.id);
        break;
      }
      case "chat": {
        const t = cleanText(body.text, 300);
        if (!t) throw bad("Пустое сообщение");
        if (now - (seat.lastChat || 0) < CHAT_GAP_MS) throw bad("Не так быстро", 429);
        seat.lastChat = now;
        room.chat.push({ i: ++room.chatN, id: seat.id, name: seat.name, color: seat.color, t, at: now });
        if (room.chat.length > CHAT_KEEP) room.chat.splice(0, room.chat.length - CHAT_KEEP);
        break;
      }
      case "start":
        needHost();
        needLobby();
        startGame();
        break;
      case "again":
        needHost();
        if (!room.game || room.game.phase !== "over") throw bad("Игра ещё не закончена", 409);
        room.seats = room.seats.filter((s) => s.bot || s.key);
        startGame();
        break;
      case "lobby":
        needHost();
        if (!room.game || room.game.phase !== "over") throw bad("Игра ещё не закончена", 409);
        room.game = null;
        room.seats = room.seats.filter((s) => s.bot || s.key);
        break;
      case "hostNext":
        needHost();
        if (!room.game) throw bad("Игра ещё не началась", 409);
        act(room.game, seat.id, "hostNext", body, now);
        break;
      case "leave":
        this.#leave(room, seat, now);
        return { left: true };
      default:
        if (!room.game) throw bad("Игра ещё не началась", 409);
        if (!["reveal", "ready", "pass", "vote", "special"].includes(action)) throw bad("Неизвестное действие");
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
    if (room.game && room.game.phase !== "over") {
      seat.key = null;
      seat.bot = true;
      const p = room.game.players.find((q) => q.id === seat.id);
      if (p) p.bot = true;
    } else room.seats = room.seats.filter((s) => s !== seat);
    const humans = room.seats.filter((s) => !s.bot);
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
      talkMs: room.talkMs,
      seats: room.seats.map((s) => ({ id: s.id, name: s.name, bot: s.bot, color: s.color })),
      chat: (room.chat || []).slice(-CHAT_SEND),
      game: room.game ? view(room.game, seat?.id) : null,
    };
  }

  changed(room, now = Date.now()) {
    const g = room.game;
    if (g && g.phase === "over" && !g.tallied) {
      g.tallied = true;
      room.wins ||= {};
      for (const id of g.winners || []) room.wins[id] = (room.wins[id] || 0) + 1;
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

  // Один таймер на комнату: ближайший дедлайн фазы или ход ботов.
  schedule(room) {
    clearTimeout(this.timers.get(room.code));
    this.timers.delete(room.code);
    const g = room.game;
    if (!g) return;
    const at = nextWake(g);
    if (at == null) return;
    const timer = setTimeout(() => {
      this.timers.delete(room.code);
      if (this.map.get(room.code) !== room) return;
      let changed = false;
      try {
        changed = tick(g, Date.now());
      } catch (e) {
        console.error("[podval] таймер не сработал", room.code, e);
        return;
      }
      if (changed) this.changed(room);
      else this.schedule(room);
    }, Math.max(at - Date.now(), 50));
    timer.unref?.();
    this.timers.set(room.code, timer);
  }

  sweep(now) {
    if (now - this.lastSweep < 60_000) return;
    this.lastSweep = now;
    for (const room of this.map.values()) if (now - room.touched > ROOM_TTL_MS) this.remove(room.code);
  }
}
