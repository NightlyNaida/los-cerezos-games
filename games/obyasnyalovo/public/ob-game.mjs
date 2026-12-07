// «Объяснялово» — правила. Чистая логика без DOM и сети: её крутит сервер (server/ob-rooms.mjs).
//
// Поле — дорожка из клеток. Клетка, на которой стоит команда (или игрок), задаёт способ объяснения
// на её ход: словами, жестами, рисунком, эмодзи, подсказками в чат или всего тремя словами.
// Ход — минута: объясняющий объясняет слово за словом. Угадали — +1 клетка, пропуск — −1.
// Кто первым дошёл до финиша — победил.
import { wordPool } from "./ob-words.mjs";

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 12;
export const MAX_SIDES = 4;
export const FINISH = 39; // клетки 0…39: ровно 40 — поле ложится в 2×20 или 4×10
export const TIMES = [45, 60, 90];

export const METHODS = {
  talk: { name: "Словами", icon: "🗣️", call: true, text: "Объясняй голосом в звонке. Само слово и однокоренные называть нельзя." },
  gest: { name: "Жестами", icon: "🤸", call: true, text: "Ни звука! Только жесты и мимика — на видео в звонке." },
  draw: { name: "Рисунком", icon: "✏️", text: "Рисуй на экране. Буквы и цифры рисовать нельзя." },
  emoji: { name: "Эмодзи", icon: "😜", text: "Объясняй только эмодзи — выбирай их внизу." },
  hints: { name: "Подсказками", icon: "💬", text: "Пиши подсказки в чат. Само слово и однокоренные нельзя." },
  three: { name: "Три слова", icon: "3️⃣", text: "На каждое слово — не больше трёх слов-подсказок в чат." },
};

// Узор поля. Без звонка «Словами» и «Жестами» заменяются на то, что можно сделать на экране.
const PATTERN = ["talk", "draw", "emoji", "gest", "hints", "talk", "three", "draw", "gest", "emoji"];
const NO_CALL = { talk: "hints", gest: "emoji" };
export function boardCells(call) {
  return Array.from({ length: FINISH + 1 }, (_, i) => {
    if (i === 0) return "start";
    if (i === FINISH) return "finish";
    const m = PATTERN[(i - 1) % PATTERN.length];
    return call ? m : NO_CALL[m] || m;
  });
}
export const methodAt = (g, pos) => {
  const cells = boardCells(g.call);
  const m = cells[Math.max(0, Math.min(pos, FINISH))];
  return m === "start" ? (g.call ? "talk" : "hints") : m === "finish" ? "draw" : m;
};

export const SIDE_NAMES = ["Котлеты", "Пельмени", "Вареники", "Сырники"];
export const SIDE_COLORS = ["#e0476a", "#3f8fbf", "#4f9a5a", "#e8933f", "#8e5bd6", "#2f9c9c", "#c9a24a", "#d65fa8", "#6b7a92", "#a8743a", "#5f6fd6", "#9aa83a"];

const userErr = (msg) => Object.assign(new Error(msg), { user: true });
function shuffle(a, rnd = Math.random) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- Сравнение догадок ----------
export function norm(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^a-zа-я0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
// Угадал ли: точно, с одной-двумя опечатками в длинных словах, или с другим окончанием.
export function isMatch(guess, word) {
  const g = norm(guess), w = norm(word);
  if (!g || !w) return false;
  if (g === w) return true;
  const tol = w.length >= 9 ? 2 : w.length >= 5 ? 1 : 0;
  if (tol && lev(g, w) <= tol) return true;
  // Окончания: «кошку» = «кошка», «пельменей» ≈ «пельмени» (только для одиночных слов).
  if (!w.includes(" ") && w.length >= 5 && g.length >= 4) {
    const stem = (s) => s.slice(0, Math.max(4, s.length - 2));
    if (stem(g) === stem(w)) return true;
  }
  return false;
}
// Корень слова — чтобы не дать написать его в подсказке.
function roots(word) {
  return norm(word)
    .split(" ")
    .filter((p) => p.length >= 4)
    .map((p) => p.slice(0, Math.max(4, Math.ceil(p.length * 0.6))));
}
export function leaksWord(text, word) {
  const t = norm(text).replace(/ /g, "");
  return roots(word).some((r) => t.includes(r)) || (norm(word).length < 4 && norm(text).split(" ").includes(norm(word)));
}

// ---------- Новая партия ----------
// seats: [{ id, name, avatar, side }], opts: { mode: "teams"|"solo", call, level, seconds }
export function newGame(seats, opts = {}) {
  const mode = opts.mode === "teams" ? "teams" : "solo";
  const g = {
    v: 1,
    mode,
    call: !!opts.call,
    level: [0, 1, 2, 3].includes(opts.level) ? opts.level : 1,
    seconds: TIMES.includes(opts.seconds) ? opts.seconds : 60,
    players: seats.map((s) => ({ id: s.id, name: s.name, avatar: s.avatar, side: 0 })),
    sides: [],
    turn: 0,
    round: 1,
    phase: "ready",
    explainer: null,
    method: null,
    deck: shuffle([...wordPool(opts.level)]),
    word: null,
    words: [],
    strokes: [],
    emoji: [],
    chat: [],
    hintCount: 0,
    turnEnd: 0,
    resultAt: 0,
    winner: null,
    log: [],
    ev: [],
    evn: 0,
    rev: 0,
    seq: 0,
  };
  if (mode === "teams") {
    const sideOf = (s) => (Number.isInteger(s.side) && s.side >= 0 && s.side < MAX_SIDES ? s.side : 0);
    const used = [...new Set(seats.map(sideOf))].sort((a, b) => a - b);
    if (used.length < 2) throw userErr("Нужно хотя бы две команды");
    for (const orig of used) g.sides.push({ name: SIDE_NAMES[orig], color: SIDE_COLORS[orig], members: [], pos: 0, next: 0 });
    g.players.forEach((p, i) => {
      p.side = used.indexOf(sideOf(seats[i]));
      g.sides[p.side].members.push(p.id);
    });
    if (g.sides.some((s) => s.members.length < 2)) throw userErr("В каждой команде должно быть хотя бы двое");
  } else {
    g.players.forEach((p, i) => {
      p.side = i;
      g.sides.push({ name: p.name, color: SIDE_COLORS[i % SIDE_COLORS.length], members: [p.id], pos: 0, next: 0 });
    });
  }
  if (g.players.length < MIN_PLAYERS) throw userErr("Нужно хотя бы двое");
  g.turn = Math.floor(Math.random() * g.sides.length);
  prepareTurn(g);
  note(g, "Партия началась! Первыми объясняют: " + sideLabel(g, g.turn));
  return g;
}

function sideLabel(g, i) {
  return g.mode === "teams" ? `«${g.sides[i].name}»` : g.sides[i].name;
}
export function note(g, text) {
  g.log.push(text);
  if (g.log.length > 60) g.log.shift();
}
// События для достижений платформы (см. /platform/ach-rules.mjs): номер + что случилось.
//  w — слово угадано (ex объяснял, by угадал, m способ), s — пропуск, t — конец хода (got угадано),
//  o — партия окончена (win — номер победившей стороны).
function event(g, e) {
  g.ev ||= [];
  g.evn = (g.evn || 0) + 1;
  g.ev.push({ n: g.evn, ...e });
  if (g.ev.length > 40) g.ev.shift();
}
const player = (g, id) => g.players.find((p) => p.id === id);

const here = (g, id) => !player(g, id)?.gone;
function prepareTurn(g) {
  // Пропускаем стороны, в которых никого не осталось.
  for (let k = 0; k < g.sides.length && !g.sides[g.turn].members.some((id) => here(g, id)); k++) g.turn = (g.turn + 1) % g.sides.length;
  const side = g.sides[g.turn];
  if (g.mode === "teams") {
    for (let k = 0; k < side.members.length; k++) {
      side.next %= side.members.length;
      g.explainer = side.members[side.next];
      side.next = (side.next + 1) % side.members.length;
      if (here(g, g.explainer)) break;
    }
  } else g.explainer = side.members[0];
  g.method = methodAt(g, side.pos);
  g.phase = "ready";
  g.word = null;
  g.words = [];
  g.strokes = [];
  g.emoji = [];
  g.chat = [];
  g.hintCount = 0;
}

function drawWord(g) {
  if (!g.deck.length) g.deck = shuffle([...wordPool(g.level)]);
  g.word = g.deck.pop();
  g.strokes = [];
  g.emoji = [];
  g.hintCount = 0;
}

// Кто может угадывать: в командах — свои, в одиночку — все, кроме объясняющего.
export function canGuess(g, id) {
  if (id === g.explainer) return false;
  const p = player(g, id);
  if (!p) return false;
  return g.mode === "teams" ? p.side === g.turn : true;
}

// Конец хода: считаем шаги, двигаем фишки.
function endTurn(g, now) {
  if (g.word) g.words.push({ w: g.word, ok: false, timeout: true });
  g.word = null;
  const got = g.words.filter((x) => x.ok).length;
  const skipped = g.words.filter((x) => x.skip).length;
  const moves = {};
  const add = (side, n) => (moves[side] = (moves[side] || 0) + n);
  if (g.mode === "teams") add(g.turn, got - skipped);
  else {
    add(g.turn, got - skipped);
    for (const x of g.words) if (x.ok && x.by) add(player(g, x.by).side, 1);
  }
  g.moves = moves;
  event(g, { k: "t", ex: g.explainer, got });
  for (const [side, n] of Object.entries(moves)) {
    const s = g.sides[side];
    s.pos = Math.max(0, Math.min(FINISH, s.pos + n));
  }
  const parts = Object.entries(moves).map(([side, k]) => `${sideLabel(g, side)} ${k >= 0 ? "+" : ""}${k}`);
  note(g, `Время вышло: угадано ${got}, пропущено ${skipped}. ${parts.join(", ")}`);
  const best = g.sides.map((s, i) => [s.pos, i]).filter(([p]) => p >= FINISH);
  if (best.length) {
    // Дошли одновременно — побеждает тот, кто объяснял (его ход), иначе первый по списку.
    const w = best.find(([, i]) => i === g.turn) || best[0];
    g.winner = w[1];
    g.phase = "over";
    event(g, { k: "o", win: w[1] });
    note(g, `${sideLabel(g, w[1])} ${g.mode === "teams" ? "доходят" : "доходит"} до финиша и ${g.mode === "teams" ? "побеждают" : "побеждает"}!`);
  } else {
    g.phase = "result";
    g.resultAt = now;
  }
}

// Игрок ушёл: если он объяснял — ход заканчивается (или передаётся, если ещё не начал).
export function dropPlayer(g, id, now = Date.now()) {
  const p = player(g, id);
  if (!p || g.phase === "over") return;
  p.gone = true;
  note(g, `${p.name} выходит из игры`);
  if (g.players.filter((q) => !q.gone).length < 2) {
    g.phase = "over";
    g.winner = null;
    note(g, "Играть больше не с кем — партия окончена");
  } else if (g.explainer === id) {
    if (g.phase === "explain") endTurn(g, now);
    else if (g.phase === "ready") {
      g.turn = (g.turn + 1) % g.sides.length;
      prepareTurn(g);
    }
  }
  g.rev++;
}

// Время: вызывать перед каждым действием и по таймеру сервера.
export function tick(g, now = Date.now()) {
  if (g.phase === "explain" && now >= g.turnEnd) {
    endTurn(g, now);
    g.rev++;
    return true;
  }
  return false;
}

const MAX_STROKES = 400;
const MAX_POINTS = 6000;

export function act(g, id, action, body = {}, now = Date.now()) {
  if (tick(g, now)) throw userErr("Время хода вышло");
  const me = player(g, id);
  if (!me) throw userErr("Вы не играете в этой партии");
  const isExpl = id === g.explainer;
  const needExpl = () => {
    if (!isExpl) throw userErr("Сейчас объясняет другой игрок");
  };
  const needPhase = (p) => {
    if (g.phase !== p) throw userErr("Сейчас этого сделать нельзя");
  };
  switch (action) {
    case "go":
      needExpl();
      needPhase("ready");
      g.phase = "explain";
      g.turnEnd = now + g.seconds * 1000;
      drawWord(g);
      break;
    case "got": {
      // Угадали голосом/жестами — засчитывает объясняющий. В одиночной игре — указать, кто угадал.
      needExpl();
      needPhase("explain");
      let by = null;
      if (g.mode === "solo") {
        by = body.by;
        if (!canGuess(g, by)) throw userErr("Выберите, кто угадал");
      }
      g.words.push({ w: g.word, ok: true, by });
      event(g, { k: "w", ex: id, by, m: g.method });
      chat(g, "sys", null, `✅ ${by ? player(g, by).name + " угадывает" : "Угадано"}: ${g.word}`);
      drawWord(g);
      break;
    }
    case "skip":
      needExpl();
      needPhase("explain");
      g.words.push({ w: g.word, ok: false, skip: true });
      event(g, { k: "s", ex: id });
      chat(g, "sys", null, `⏭️ Пропуск: ${g.word}`);
      drawWord(g);
      break;
    case "guess": {
      needPhase("explain");
      const text = String(body.text || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 60);
      if (!text) throw userErr("Пустая догадка");
      if (isExpl) throw userErr("Вы объясняете — угадывают другие");
      if (!canGuess(g, id)) {
        chat(g, "talk", id, text); // соперники могут переговариваться — но не угадывать
        break;
      }
      if (isMatch(text, g.word)) {
        g.words.push({ w: g.word, ok: true, by: id });
        event(g, { k: "w", ex: g.explainer, by: id, m: g.method });
        chat(g, "ok", id, text);
        chat(g, "sys", null, `✅ ${me.name} угадывает: ${g.word}`);
        drawWord(g);
      } else chat(g, "guess", id, text);
      break;
    }
    case "hint": {
      needExpl();
      needPhase("explain");
      if (g.method !== "hints" && g.method !== "three") throw userErr("На этой клетке подсказки в чат не пишут");
      const text = String(body.text || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 80);
      if (!text) throw userErr("Пустая подсказка");
      if (leaksWord(text, g.word)) throw userErr("В подсказке есть само слово или его корень — так нельзя");
      if (g.method === "three") {
        const n = norm(text).split(" ").filter(Boolean).length;
        if (g.hintCount + n > 3) throw userErr(`Осталось слов-подсказок: ${3 - g.hintCount}`);
        g.hintCount += n;
      }
      chat(g, "hint", id, text);
      break;
    }
    case "emoji": {
      needExpl();
      needPhase("explain");
      if (g.method !== "emoji") throw userErr("На этой клетке эмодзи не объясняют");
      const e = String(body.e || "").slice(0, 16);
      if (!e || /[a-zа-яё0-9]/i.test(e)) throw userErr("Только эмодзи");
      if (g.emoji.length >= 24) throw userErr("Хватит эмодзи — уберите лишние");
      g.emoji.push(e);
      break;
    }
    case "emojiBack":
      needExpl();
      needPhase("explain");
      g.emoji.pop();
      break;
    case "stroke": {
      needExpl();
      needPhase("explain");
      if (g.method !== "draw") throw userErr("На этой клетке не рисуют");
      const s = body.s || {};
      const p = Array.isArray(s.p) ? s.p.slice(0, 2000).map((v) => Math.max(0, Math.min(1000, Math.round(Number(v) || 0)))) : [];
      if (p.length < 2) break;
      const total = g.strokes.reduce((a, x) => a + x.p.length, 0);
      if (g.strokes.length >= MAX_STROKES || total + p.length > MAX_POINTS) throw userErr("Рисунок слишком большой — очистите холст");
      const c = /^#[0-9a-f]{6}$/i.test(s.c) ? s.c : "#222222";
      const w = [3, 6, 12, 28].includes(s.w) ? s.w : 6;
      g.strokes.push({ c, w, p });
      break;
    }
    case "undo":
      needExpl();
      g.strokes.pop();
      break;
    case "clear":
      needExpl();
      g.strokes = [];
      break;
    case "next": {
      needPhase("result");
      // Дальше — следующий объясняющий, или кто угодно через 5 секунд.
      const nextSide = (g.turn + 1) % g.sides.length;
      if (now - g.resultAt < 5000 && !g.sides[nextSide].members.includes(id)) throw userErr("Подождите пару секунд");
      g.turn = nextSide;
      if (g.turn === 0) g.round++;
      prepareTurn(g);
      break;
    }
    default:
      throw userErr("Неизвестное действие");
  }
  g.rev++;
}

function chat(g, kind, id, text) {
  g.chat.push({ n: ++g.seq, kind, id, text });
  if (g.chat.length > 80) g.chat.shift();
}

// Что видит игрок. Слово знают объясняющий и соперники (в командах — чтобы следить за честностью).
export function view(g, you, now = Date.now()) {
  tick(g, now);
  const seesWord = you === g.explainer || (g.mode === "teams" && !!player(g, you) && !canGuess(g, you));
  return {
    mode: g.mode,
    call: g.call,
    level: g.level,
    seconds: g.seconds,
    finish: FINISH,
    cells: boardCells(g.call),
    players: g.players.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, side: p.side })),
    sides: g.sides.map((s) => ({ name: s.name, color: s.color, members: s.members, pos: s.pos })),
    turn: g.turn,
    round: g.round,
    phase: g.phase,
    explainer: g.explainer,
    method: g.method,
    word: g.phase === "explain" && seesWord ? g.word : null,
    seesWord,
    canGuess: g.phase === "explain" && canGuess(g, you),
    words: g.words.map((x) => ({ w: x.ok || x.skip || g.phase !== "explain" || seesWord ? x.w : "?", ok: x.ok, skip: !!x.skip, by: x.by || null })),
    strokes: g.strokes,
    emoji: g.emoji,
    chat: g.chat,
    hintsLeft: g.method === "three" ? 3 - g.hintCount : null,
    turnEnd: g.turnEnd,
    resultAt: g.resultAt,
    moves: g.phase === "result" || g.phase === "over" ? g.moves || {} : {},
    winner: g.winner,
    log: g.log.slice(-30),
    ev: g.ev || [],
    you,
  };
}
