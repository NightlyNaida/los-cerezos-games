// FLIP'ОПОПИЯ — чистая логика игры. Без DOM и без Node API:
// один и тот же файл работает в браузере (игра с ботами) и на сервере (онлайн).

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10; // как в классических правилах: от 2 до 10
export const HAND_SIZE = 7;

export const other = (side) => (side === "day" ? "night" : "day");

export const COLORS = {
  day: ["red", "yellow", "green", "blue"],
  night: ["pink", "teal", "orange", "violet"],
};

// Цвета — как руды и самоцветы.
export const COLOR_NAMES = {
  red: "редстоун",
  yellow: "золото",
  green: "изумруд",
  blue: "лазурит",
  pink: "кварц",
  teal: "железо",
  orange: "медь",
  violet: "аметист",
};

// Персонаж игрока: { ch: номер персонажа, color: номер цвета }. Картинки — во flip-pixels.mjs.
export const CHARACTER_COUNT = 10;
export const AVATAR_COLORS = [
  { name: "Красный", hex: "#d64533" },
  { name: "Синий", hex: "#2f6cc9" },
  { name: "Золотой", hex: "#e0a51c" },
  { name: "Зелёный", hex: "#2c9a52" },
  { name: "Фиолетовый", hex: "#8a55d6" },
  { name: "Бирюзовый", hex: "#1ba3a0" },
  { name: "Розовый", hex: "#df4f8f" },
  { name: "Оранжевый", hex: "#ec7a2c" },
  { name: "Небесный", hex: "#5aa9e6" },
  { name: "Графитовый", hex: "#62676e" },
];
export function validAvatar(a) {
  return (
    a && Number.isInteger(a.ch) && Number.isInteger(a.color) &&
    a.ch >= 0 && a.ch < CHARACTER_COUNT && a.color >= 0 && a.color < AVATAR_COLORS.length
  );
}
// Подобрать свободного персонажа: персонаж и цвет у всех разные, как в «Слопопопии».
export function freeAvatar(taken, wanted) {
  const chs = new Set(taken.map((a) => a?.ch));
  const cols = new Set(taken.map((a) => a?.color));
  const pick = (want, used, n) => {
    if (Number.isInteger(want) && !used.has(want)) return want;
    const free = Array.from({ length: n }, (_, i) => i).filter((i) => !used.has(i));
    return free.length ? free[rnd(free.length)] : rnd(n);
  };
  return { ch: pick(wanted?.ch, chs, CHARACTER_COUNT), color: pick(wanted?.color, cols, AVATAR_COLORS.length) };
}

// Карты «одинаковые», если совпадают цвет и значение — такие можно выложить разом.
export const sameFace = (a, b) => a.k === b.k && a.c === b.c && a.n === b.n;

export const SIDE_NAMES = { day: "дневная", night: "ночная" };

export const WILDS = new Set(["wild", "wild2", "wildcolor"]);

export const KIND_NAMES = {
  draw1: "+1",
  draw5: "+5",
  skip: "Пропуск",
  skipall: "Пропуск всех",
  rev: "Разворот",
  flip: "Переворот",
  wild: "Любой цвет",
  wild2: "Любой цвет +2",
  wildcolor: "Тяни до цвета",
};

const POINTS = {
  day: { draw1: 10, skip: 20, rev: 20, flip: 20, wild: 40, wild2: 50 },
  night: { draw5: 20, skipall: 30, rev: 20, flip: 20, wild: 40, wildcolor: 60 },
};

export function points(face, side) {
  return face.k === "num" ? face.n : POINTS[side][face.k] ?? 0;
}

export function describe(face) {
  if (face.k === "num") return `${face.n} (${COLOR_NAMES[face.c]})`;
  if (WILDS.has(face.k)) return KIND_NAMES[face.k];
  return `${KIND_NAMES[face.k]} (${COLOR_NAMES[face.c]})`;
}

function rnd(n) {
  const c = globalThis.crypto;
  if (c?.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0] % n;
  return Math.floor(Math.random() * n);
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function faces(side) {
  const out = [];
  const actions = side === "day" ? ["draw1", "skip", "rev", "flip"] : ["draw5", "skipall", "rev", "flip"];
  for (const c of COLORS[side]) {
    for (let n = 1; n <= 9; n++) out.push({ c, k: "num", n }, { c, k: "num", n });
    for (const k of actions) out.push({ c, k }, { c, k });
  }
  for (let i = 0; i < 4; i++) {
    out.push({ c: null, k: "wild" }, { c: null, k: side === "day" ? "wild2" : "wildcolor" });
  }
  return out; // 112 карт
}

// Каждая карта двусторонняя: дневная и ночная стороны выпадают случайными парами.
export function buildDeck() {
  const day = shuffle(faces("day"));
  const night = shuffle(faces("night"));
  return shuffle(day.map((f, i) => ({ id: i + 1, day: f, night: night[i] })));
}

export const topCard = (g) => g.discard[g.discard.length - 1];
export const topFace = (g) => topCard(g)[g.side];

export function canIntercept(g, face) {
  return !!(g.intercept && g.phase === "play" && !g.pending && sameFace(face, topFace(g)));
}

export function playable(g, face) {
  // Копится штраф (+1/+5/+2) — перекинуть можно только такой же картой.
  if (g.pending) return g.pending.kind !== "wildcolor" && face.k === g.pending.kind;
  if (WILDS.has(face.k)) return true;
  if (face.c === g.color) return true;
  const t = topFace(g);
  if (t.k === "num") return face.k === "num" && face.n === t.n;
  return face.k === t.k;
}

export const isActive = (p) => !p.out;
export const activePlayers = (g) => g.players.filter(isActive);

export function seatAt(g, step = 1, from = g.turn) {
  const n = g.players.length;
  if (!activePlayers(g).length) return from;
  if (step === 0) return isActive(g.players[from]) ? from : seatAt(g, 1, from);
  const dir = step > 0 ? g.dir : -g.dir;
  let rem = Math.abs(step);
  let i = from;
  for (let k = 0; k < n * Math.max(1, rem) + n; k++) {
    i = (((i + dir) % n) + n) % n;
    if (isActive(g.players[i]) && --rem === 0) return i;
  }
  return from;
}

export function note(g, text) {
  log(g, text);
}

function log(g, text) {
  g.seq = (g.seq || 0) + 1;
  g.log.push({ id: g.seq, text });
  if (g.log.length > 60) g.log.splice(0, g.log.length - 60);
}

function refill(g) {
  if (g.discard.length <= 1) return;
  const keep = g.discard.pop();
  g.draw = shuffle(g.discard);
  g.discard = [keep];
  log(g, "Сброс перемешан и стал новой колодой");
}

function drawCards(g, p, count) {
  const got = [];
  for (let i = 0; i < count; i++) {
    if (!g.draw.length) refill(g);
    if (!g.draw.length) break;
    const card = g.draw.pop();
    p.hand.push(card);
    got.push(card);
  }
  if (got.length) p.shout = false;
  return got;
}

function setTurn(g, step) {
  g.turn = seatAt(g, step);
  g.phase = "play";
  g.drawnId = null;
  g.turnAt = Date.now();
}

// Матч — до 500 очков, как в оригинальных правилах.
export const TARGETS = [250, 500, 1000];
export const DEFAULT_TARGET = 500;

export function newMatch(seats, { target = DEFAULT_TARGET, intercept = false } = {}) {
  if (seats.length < MIN_PLAYERS || seats.length > MAX_PLAYERS)
    throw Error(`Нужно от ${MIN_PLAYERS} до ${MAX_PLAYERS} игроков`);
  const avatars = [];
  for (const s of seats) avatars.push(validAvatar(s.avatar) ? s.avatar : freeAvatar(avatars));
  const g = {
    v: 1,
    players: seats.map((s, i) => ({
      id: s.id, name: s.name, bot: !!s.bot, avatar: avatars[i], hand: [], score: 0, shout: false, out: 0,
    })),
    target,
    intercept: !!intercept,
    round: 0,
    dealer: rnd(seats.length),
    log: [],
    seq: 0,
  };
  startRound(g);
  return g;
}

function startRound(g) {
  const n = g.players.length;
  g.round++;
  g.side = "day";
  g.dir = 1;
  g.outCount = 0;
  g.vulnerable = null;
  g.drawnId = null;
  g.result = null;
  g.lastPlay = null;
  g.lastShout = null;
  g.lastCatch = null;
  g.draw = buildDeck();
  g.discard = [];
  for (const p of g.players) {
    p.hand = [];
    p.shout = false;
    p.out = 0;
  }
  for (let i = 0; i < HAND_SIZE; i++) for (const p of g.players) p.hand.push(g.draw.pop());
  // Первая карта сброса — всегда числовая.
  let at = g.draw.length - 1;
  while (g.draw[at].day.k !== "num") at--;
  const [first] = g.draw.splice(at, 1);
  g.discard.push(first);
  g.color = first.day.c;
  g.dealer = (g.dealer + 1) % n;
  g.turn = (g.dealer + 1) % n;
  g.phase = "play";
  g.pending = null;
  g.turnAt = Date.now();
  log(g, `Раунд ${g.round}. Первая карта — ${describe(first.day)}. Ходит ${g.players[g.turn].name}`);
}

function endRound(g) {
  const w = g.players.find((p) => p.out === 1) || g.players.find((p) => !p.hand.length) || g.players[0];
  const loser = activePlayers(g)[0] || null;
  let total = 0;
  const rows = g.players.map((p) => {
    const pts = p.hand.reduce((sum, c) => sum + points(c[g.side], g.side), 0);
    if (p !== w) total += pts;
    return { id: p.id, cards: p.hand.length, points: pts, out: p.out || 0 };
  });
  w.score += total;
  g.result = { winner: w.id, loser: loser?.id || null, points: total, rows };
  g.vulnerable = null;
  g.drawnId = null;
  g.turnAt = Date.now();
  const tail = loser ? `${loser.name} остаётся последним с картами! ` : "";
  if (w.score >= g.target) {
    g.phase = "matchover";
    g.champion = w.id;
    log(g, `${tail}${w.name} выигрывает раунд (+${total}) и весь матч — ${w.score} очков!`);
  } else {
    g.phase = "roundover";
    log(g, `${tail}${w.name} выигрывает раунд и получает ${total} очков`);
  }
}

const fail = (msg) => {
  const e = Error(msg);
  e.user = true;
  return e;
};

// Выполнить действие игрока. Бросает Error с понятным текстом, если ход недопустим.
export function act(g, pid, action, payload = {}) {
  const pi = g.players.findIndex((p) => p.id === pid);
  if (pi < 0) throw fail("Вы не участвуете в этой игре");
  const p = g.players[pi];

  if (action === "next") {
    if (g.phase !== "roundover") throw fail("Раунд ещё не закончен");
    startRound(g);
    return;
  }
  if (g.phase === "roundover" || g.phase === "matchover") throw fail("Раунд уже закончен");

  if (action === "shout") {
    const canDropToOne = p.hand.length <= 2 || p.hand.some((c) => 1 + twins(g, p.hand, c).length >= p.hand.length - 1);
    if (!canDropToOne) throw fail("«Последняя!» кричат, когда после хода останется 1 карта");
    p.shout = true;
    if (g.vulnerable === pid) g.vulnerable = null;
    g.lastShout = { by: p.id, n: (g.lastShout?.n || 0) + 1 };
    log(g, `${p.name}: «Последняя!»`);
    return;
  }
  if (action === "catch") {
    const t = g.players.find((q) => q.id === payload.target);
    if (!t || t.id === pid || g.vulnerable !== t.id) throw fail("Ловить некого — опоздали");
    g.vulnerable = null;
    drawCards(g, t, 2);
    g.lastCatch = { by: p.id, target: t.id, n: (g.lastCatch?.n || 0) + 1 };
    log(g, `${t.name} не сказали «Последняя!» — ${p.name} ловит: +2 карты`);
    return;
  }

  if (action === "play") return play(g, pi, payload);
  if (p.out) throw fail("Вы уже вышли из этого раунда");
  if (pi !== g.turn) throw fail("Сейчас не ваш ход");
  // Следующий игрок начал ход — поймать забывчивого уже нельзя.
  if (g.vulnerable && g.vulnerable !== pid) g.vulnerable = null;

  if (action === "color") {
    if (g.phase !== "color") throw fail("Сейчас не нужно выбирать цвет");
    if (!COLORS[g.side].includes(payload.color)) throw fail("Такого цвета нет на этой стороне");
    g.color = payload.color;
    log(g, `${p.name} выбирает ${COLOR_NAMES[g.color]} цвет`);
    setTurn(g, 1);
    return;
  }
  if (action === "draw") {
    if (g.phase !== "play") throw fail("Вы уже взяли карту — сыграйте её или пропустите ход");
    // «Тяни до цвета»: игрок сам берёт по карте, пока не выпадет названный цвет, потом пропускает ход.
    if (g.pending?.kind === "wildcolor") {
      const w = g.pending;
      let d;
      // payload.all — дотянуть сразу до конца (когда время на ход вышло).
      for (;;) {
        [d] = drawCards(g, p, 1);
        g.turnAt = Date.now();
        if (!d) break;
        w.amount++;
        if (d[g.side].c === w.color && --w.left === 0) break;
        if (!payload.all) return;
      }
      g.pending = null;
      log(g, d ? `${p.name} тянет до цвета: +${w.amount} и пропускает ход` : `${p.name}: колода кончилась (+${w.amount}), ход пропущен`);
      setTurn(g, 1);
      return;
    }
    // Накопились штрафные (+1/+5/+2) — нечем перекинуть или не хочешь: берёшь всё и пропускаешь ход.
    if (g.pending) {
      const { amount } = g.pending;
      g.pending = null;
      const got = drawCards(g, p, amount);
      log(g, `${p.name} берёт ${got.length} и пропускает ход`);
      setTurn(g, 1);
      return;
    }
    const [card] = drawCards(g, p, 1);
    if (!card) {
      log(g, `${p.name} не может взять карту — колода пуста`);
      setTurn(g, 1);
    } else if (playable(g, card[g.side])) {
      g.phase = "drawn";
      g.drawnId = card.id;
      log(g, `${p.name} берёт карту`);
    } else {
      log(g, `${p.name} берёт карту и пропускает ход`);
      setTurn(g, 1);
    }
    return;
  }
  if (action === "pass") {
    if (g.phase !== "drawn") throw fail("Сначала возьмите карту");
    log(g, `${p.name} пропускает ход`);
    setTurn(g, 1);
    return;
  }
  throw fail("Неизвестное действие");
}

// Сколько одинаковых карт (цвет + значение) можно выложить вместе с этой.
export function twins(g, hand, card) {
  const f = card[g.side];
  return hand.filter((c) => c.id !== card.id && sameFace(c[g.side], f));
}

// payload.cards — необязательный список id одинаковых карт, которые кладутся вместе с card.
function play(g, pi, { card, cards, color, shout } = {}) {
  const p = g.players[pi];
  if (p.out) throw fail("Вы уже вышли из этого раунда");
  const isIntercept = pi !== g.turn;
  if (isIntercept && !g.intercept) throw fail("Сейчас не ваш ход");
  if (g.phase !== "play" && (isIntercept || g.phase !== "drawn")) throw fail("Сейчас нельзя класть карту");
  if (isIntercept && g.pending) throw fail("Сейчас нельзя перехватывать — сначала разберитесь со штрафом");
  if (!isIntercept && g.phase === "drawn" && card !== g.drawnId)
    throw fail("Можно сыграть только взятую карту или пропустить ход");
  const at = p.hand.findIndex((c) => c.id === card);
  if (at < 0) throw fail("У вас нет этой карты");
  const c = p.hand[at];
  const f = c[g.side];
  if (isIntercept) {
    if (!canIntercept(g, f)) throw fail("Перехватить можно только точно такой же картой, как сверху");
    if (g.vulnerable && g.vulnerable !== p.id) g.vulnerable = null;
    g.turn = pi;
  } else {
    if (g.vulnerable && g.vulnerable !== p.id) g.vulnerable = null;
    if (!playable(g, f)) throw fail("Эту карту сюда положить нельзя");
  }
  const wild = WILDS.has(f.k);
  if (wild && !COLORS[g.side].includes(color)) throw fail("Выберите цвет");

  const extraIds = [...new Set(Array.isArray(cards) ? cards : [])].filter((id) => id !== card);
  const extra = extraIds.map((id) => {
    const x = p.hand.find((h) => h.id === id);
    if (!x) throw fail("У вас нет этой карты");
    if (!sameFace(x[g.side], f)) throw fail("Вместе можно класть только одинаковые карты — того же цвета и значения");
    return x;
  });
  const played = [c, ...extra];
  const m = played.length;

  p.hand = p.hand.filter((h) => !played.includes(h));
  g.discard.push(...extra, c);
  g.drawnId = null;
  g.phase = "play";
  g.color = wild ? color : f.c;
  g.lastPlay = { by: p.id, id: c.id, count: m, n: (g.lastPlay?.n || 0) + 1, intercept: isIntercept };
  const alreadyShouted = p.shout;
  if (shout) p.shout = true;
  log(g, `${isIntercept ? "⚡ " : ""}${p.name} ${isIntercept ? "перехватывает" : "кладёт"} ${m > 1 ? `${m}× ` : ""}${describe(f)}${wild ? ` и называет ${COLOR_NAMES[color]}` : ""}`);

  if (p.hand.length === 1) {
    if (p.shout) {
      if (!alreadyShouted) {
        g.lastShout = { by: p.id, n: (g.lastShout?.n || 0) + 1 };
        log(g, `${p.name}: «Последняя!»`);
      }
    } else g.vulnerable = p.id;
  }
  p.shout = false;

  const n = activePlayers(g).length;
  const next = g.players[seatAt(g, 1, pi)];
  let step = 1;
  switch (f.k) {
    case "draw1":
    case "draw5":
    case "wild2": {
      // Штраф копится: следующий может перекинуть такой же картой, тогда берёт уже следующий за ним.
      const k = (f.k === "draw1" ? 1 : f.k === "draw5" ? 5 : 2) * m;
      const amount = (g.pending?.kind === f.k ? g.pending.amount : 0) + k;
      g.pending = { kind: f.k, amount };
      if (!p.hand.length) {
        // Последней картой кинули штраф — следующий берёт сразу (это идёт в очки).
        const got = drawCards(g, next, amount);
        g.pending = null;
        log(g, `${next.name} берёт ${got.length}`);
      } else log(g, `Штраф копится: +${amount}. ${next.name} перекидывает такой же картой или берёт ${amount}`);
      step = 1;
      break;
    }
    case "wildcolor": {
      if (p.hand.length) {
        // Следующий игрок тянет сам (кнопкой «Взять карту»), пока не выпадет цвет.
        g.pending = { kind: "wildcolor", color, left: m, amount: 0 };
        log(g, `${next.name} тянет из колоды, пока не выпадет цвет «${COLOR_NAMES[color]}»`);
        step = 1;
        break;
      }
      // Последней картой — тянет сразу (это идёт в очки).
      let k = 0;
      for (let i = 0; i < m; i++) {
        for (;;) {
          const [d] = drawCards(g, next, 1);
          if (!d) break;
          k++;
          if (d[g.side].c === color) break;
        }
      }
      log(g, `${next.name} тянет до цвета: +${k} и пропускает ход`);
      step = 2;
      break;
    }
    case "skip":
      // Каждый «Пропуск» пропускает ещё одного игрока.
      log(g, m > 1 ? `Пропускают ход ${Math.min(m, n - 1)} игрока` : `${next.name} пропускает ход`);
      step = 1 + m;
      break;
    case "skipall":
      log(g, `Все пропускают — ${p.name} ходит ещё раз`);
      step = 0;
      break;
    case "rev":
      // Чётное число разворотов возвращает направление обратно.
      if (n === 2) {
        step = m % 2 ? 0 : 1;
        if (step === 0) log(g, `${p.name} ходит ещё раз`);
      } else if (m % 2) {
        g.dir *= -1;
        log(g, "Направление ходов меняется");
      } else log(g, "Направление сменилось и вернулось обратно");
      break;
    case "flip": {
      if (m % 2 === 0) {
        log(g, "Двойной переворот — всё остаётся как было");
        break;
      }
      g.side = other(g.side);
      g.draw.reverse();
      g.flipN = g.lastPlay.n; // номер хода, которым всё перевернули (нужно ботам)
      const t = topFace(g);
      log(g, `Всё переворачивается! Теперь играем ${g.side === "night" ? "ночной" : "дневной"} стороной`);
      if (WILDS.has(t.k)) {
        g.color = COLORS[g.side][0];
        if (p.hand.length) {
          g.phase = "color";
          g.turnAt = Date.now();
        }
      } else g.color = t.c;
      break;
    }
  }

  if (!p.hand.length) {
    p.out = ++g.outCount;
    p.shout = false;
    if (g.vulnerable === p.id) g.vulnerable = null;
    if (activePlayers(g).length <= 1) return endRound(g);
    log(g, `${p.name} сбрасывает все карты и выходит (${p.out}-е место)!`);
    if (g.phase === "color") g.phase = "play";
    setTurn(g, step === 0 ? 1 : step);
    return;
  }
  if (g.phase === "color") return;
  setTurn(g, step);
}

// ---------- Боты ----------

function bestColor(g, p, exceptId) {
  const count = Object.fromEntries(COLORS[g.side].map((c) => [c, Math.random() / 2]));
  for (const c of p.hand) {
    const f = c[g.side];
    if (c.id !== exceptId && f.c) count[f.c] += 1;
  }
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0][0];
}

// Решение бота: { action, payload } или null, если боту сейчас нечего делать.
export function botAction(g, pid, { canCatch = true, allowIntercept = false } = {}) {
  const pi = g.players.findIndex((p) => p.id === pid);
  const p = g.players[pi];
  if (!p || p.out || g.phase === "roundover" || g.phase === "matchover") return null;
  if (canCatch && g.vulnerable && g.vulnerable !== pid && pi === g.turn && Math.random() < 0.7)
    return { action: "catch", payload: { target: g.vulnerable } };
  if (pi !== g.turn) {
    if (!allowIntercept || !g.intercept || g.phase !== "play" || g.pending) return null;
    const match = p.hand.find((c) => canIntercept(g, c[g.side]));
    if (!match) return null;
    const extra = match[g.side].k === "flip" ? [] : twins(g, p.hand, match).map((c) => c.id);
    const shout = p.hand.length - 1 - extra.length === 1 && Math.random() < 0.88;
    return { action: "play", payload: { card: match.id, cards: extra, color: bestColor(g, p, match.id), shout } };
  }
  if (g.phase === "color") return { action: "color", payload: { color: bestColor(g, p) } };

  const remember = Math.random() < 0.88;
  if (g.phase === "drawn") {
    const shout = p.hand.length === 2 && remember;
    return { action: "play", payload: { card: g.drawnId, color: bestColor(g, p, g.drawnId), shout } };
  }
  const options = p.hand.filter((c) => playable(g, c[g.side]));
  if (!options.length) return { action: "draw" };

  const next = g.players[seatAt(g, 1)];
  const danger = next.hand.length <= 2;
  const justFlipped = !!g.lastPlay && g.lastPlay.by !== pid && g.flipN === g.lastPlay.n;
  const rate = (c) => {
    const f = c[g.side];
    let s = Math.random() * 3;
    if (f.k === "num") s += 10 + (f.c === g.color ? 2 : 0) + f.n / 5;
    else if (f.k === "skipall") s += 14;
    // Сразу после чужого переворота бот не спешит переворачивать обратно — только если больше нечем ходить.
    else if (f.k === "flip") s += justFlipped ? 0 : danger ? 12 : 6;
    else if (WILDS.has(f.k)) s += p.hand.length <= 2 || (danger && f.k !== "wild") ? 30 : 1;
    else s += danger ? 30 : 8;
    return s;
  };
  const pick = options.map((c) => [rate(c), c]).sort((a, b) => b[0] - a[0])[0][1];
  // Боты выкладывают все одинаковые карты разом (два переворота подряд бессмысленны — их не трогаем).
  const extra = pick[g.side].k === "flip" ? [] : twins(g, p.hand, pick).map((c) => c.id);
  const shout = p.hand.length - 1 - extra.length === 1 && remember;
  return { action: "play", payload: { card: pick.id, cards: extra, color: bestColor(g, p, pick.id), shout } };
}

// ---------- То, что видит конкретный игрок ----------
// Свою руку игрок видит активной стороной; у соперников и у колоды видна обратная сторона —
// как с настоящими двусторонними картами.
export function view(g, pid) {
  const side = g.side;
  const back = other(side);
  const meIndex = g.players.findIndex((p) => p.id === pid);
  const me = g.players[meIndex];
  const myTurn = meIndex === g.turn && !me?.out && (g.phase === "play" || g.phase === "drawn");
  const canJump = !!(me && !me.out && !myTurn && g.intercept && g.phase === "play" && !g.pending && me.hand.some((c) => canIntercept(g, c[side])));
  return {
    side,
    color: g.color,
    dir: g.dir,
    phase: g.phase,
    round: g.round,
    target: g.target,
    intercept: !!g.intercept,
    canIntercept: canJump,
    turn: g.players[g.turn]?.id,
    turnAt: g.turnAt,
    top: topFace(g),
    topId: topCard(g).id,
    drawCount: g.draw.length,
    drawBack: g.draw.length ? g.draw[g.draw.length - 1][back] : null,
    discardCount: g.discard.length,
    vulnerable: g.vulnerable,
    drawnId: myTurn ? g.drawnId : null,
    lastPlay: g.lastPlay,
    lastShout: g.lastShout || null,
    lastCatch: g.lastCatch || null,
    result: g.result,
    champion: g.champion || null,
    log: g.log.slice(-60),
    pending: g.pending || null, // накопленный штраф { kind, amount } или «тяни до цвета» { kind, color, left, amount }
    players: g.players.map((p, i) => ({
      id: p.id,
      name: p.name,
      bot: p.bot,
      avatar: p.avatar || { ch: i % CHARACTER_COUNT, color: i % AVATAR_COLORS.length },
      score: p.score,
      count: p.hand.length,
      out: p.out || 0,
      shout: p.shout,
      backs: p.id === pid ? null : p.hand.map((c) => c[back]),
    })),
    hand: me
      ? me.hand.map((c) => {
          const f = c[side];
          const ok =
            !me.out &&
            ((myTurn && (g.phase === "play" || c.id === g.drawnId) && playable(g, f)) ||
              (!myTurn && canIntercept(g, f)));
          return { id: c.id, ...f, ok };
        })
      : null,
  };
}
