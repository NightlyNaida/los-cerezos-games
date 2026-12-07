// Комнаты онлайн-игры «Носок судьбы» (бывший «БАБАХ!»). Чистая логика без node:http —
// server.mjs только переводит HTTP-запросы в вызовы rooms.handle().
import {
  newGame, act, botAction, botWantsNope, resolvePending, view, note, freeAvatar, validAvatar,
  MAX_PLAYERS, MIN_PLAYERS, NOPE_MS,
} from "../public/babah-game.mjs";

export const TURN_MS = 45_000; // ход человека: потом карту сыграют за него
export const CHOICE_MS = 25_000; // выбор карты для «Дай-ка» и место для Петарды
export const BOT_MS = 1_400; // пауза перед ходом бота
export const ROOM_TTL_MS = 12 * 60 * 60 * 1000;
export const MAX_ROOMS = 1000;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const BOT_NAMES = ["Бот Сёма", "Бот Лёха", "Бот Варя", "Бот Тоха", "Бот Зина", "Бот Колян"];

function seatAvatar(room, wanted, except) {
  const taken = room.seats.filter((s) => s !== except).map((s) => s.avatar);
  return freeAvatar(taken, validAvatar(wanted) ? wanted : null);
}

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
      console.error("[babah]", e);
      return { status: 500, body: { error: "Ошибка сервера" } };
    }
  }

  #handle({ method, code, since, key, body, now }) {
    this.sweep(now);
    body = body && typeof body === "object" ? body : {};
    if (method === "GET") {
      const room = this.#room(code);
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
      const seat = { id: newId(), name: cleanName(body.name), key: newKey(), bot: false };
      const room = { code: roomCode, rev: 0, created: now, touched: now, host: seat.id, seats: [seat], game: null, wins: {}, dealer: 0 };
      seat.avatar = seatAvatar(room, body.avatar, seat);
      this.map.set(roomCode, room);
      this.changed(room, now);
      return { ...this.state(room, seat, now), key: seat.key };
    }
    const room = this.#room(code);
    let seat = this.#seat(room, key);
    if (action === "join") {
      if (seat) return { ...this.state(room, seat, now), key: seat.key };
      if (room.game) throw bad("Партия уже идёт — дождитесь, пока хозяин вернётся в комнату", 409);
      if (room.seats.length >= MAX_PLAYERS) throw bad("Комната заполнена", 409);
      seat = { id: newId(), name: this.#uniqueName(room, cleanName(body.name)), key: newKey(), bot: false };
      seat.avatar = seatAvatar(room, body.avatar, seat);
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
      if (room.game) throw bad("Партия уже идёт", 409);
    };
    const startGame = () => {
      if (room.seats.length < MIN_PLAYERS) throw bad("Нужно хотя бы двое — позовите друга или добавьте бота", 409);
      room.game = newGame(room.seats, { dealer: room.dealer++, loser: room.game?.loser });
      room.game.tallied = false;
    };
    switch (action) {
      case "addBot": {
        needHost();
        needLobby();
        if (room.seats.length >= MAX_PLAYERS) throw bad("Мест больше нет", 409);
        const name = BOT_NAMES.find((n) => !room.seats.some((s) => s.name === n)) || "Бот";
        room.seats.push({ id: newId(), name: this.#uniqueName(room, name), key: null, bot: true, avatar: seatAvatar(room) });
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
        room.seats = room.seats.filter((s) => s.bot || s.key);
        startGame();
        break;
      case "lobby":
        needHost();
        if (!room.game || room.game.phase !== "over") throw bad("Партия ещё не закончена", 409);
        room.game = null;
        room.seats = room.seats.filter((s) => s.bot || s.key);
        break;
      case "leave":
        this.#leave(room, seat, now);
        return { left: true };
      default:
        if (!room.game) throw bad("Партия ещё не началась", 409);
        act(room.game, seat.id, action, body);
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
      seats: room.seats.map((s) => ({ id: s.id, name: s.name, bot: s.bot, avatar: s.avatar })),
      game: room.game ? view(room.game, seat?.id) : null,
      turnMs: TURN_MS,
      choiceMs: CHOICE_MS,
    };
  }

  changed(room, now = Date.now()) {
    const g = room.game;
    if (g && g.phase === "over" && !g.tallied && g.winner) {
      g.tallied = true;
      room.wins ||= {};
      room.wins[g.winner] = (room.wins[g.winner] || 0) + 1;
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

  // Таймеры: «Ни фига!» ботов и окончание окна, ходы ботов, «уснувшие» игроки.
  schedule(room) {
    clearTimeout(this.timers.get(room.code));
    this.timers.delete(room.code);
    const g = room.game;
    if (!g || g.phase === "over") return;
    const now = Date.now();
    let wait;
    let run;
    if (g.pending) {
      const noper = g.players.find((q) => q.bot && !q.out && botWantsNope(g, q.id));
      if (noper) {
        wait = 1100;
        run = () => act(g, noper.id, "nope");
      } else {
        wait = g.pending.at + NOPE_MS - now;
        run = () => resolvePending(g, Date.now() + 100);
      }
    } else {
      const actor = g.phase === "favor" ? g.players.find((q) => q.id === g.favor.from) : g.players[g.turn];
      if (actor.bot) {
        wait = BOT_MS;
        run = () => {
          const mv = botAction(g, actor.id);
          if (!mv) throw Error("бот не нашёл ход");
          act(g, actor.id, mv.action, mv.payload);
        };
      } else {
        const limit = g.phase === "play" ? TURN_MS : CHOICE_MS;
        const since = g.phase === "favor" ? g.favorAt || g.turnAt : g.turnAt;
        wait = since + limit - now;
        run = () => {
          note(g, `${actor.name}: время вышло, ход сделан автоматически`);
          if (g.phase === "favor") {
            const c = actor.hand[Math.floor(Math.random() * actor.hand.length)];
            act(g, actor.id, "give", { card: c.id });
          } else if (g.phase === "defuse") act(g, actor.id, "insert", { pos: -1 });
          else act(g, actor.id, "draw");
        };
      }
    }
    const timer = setTimeout(() => {
      this.timers.delete(room.code);
      if (this.map.get(room.code) !== room) return;
      try {
        run();
      } catch (e) {
        console.error("[babah] автоход не удался", room.code, e);
        return;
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
