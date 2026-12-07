// «Носок судьбы» — чистая логика игры (браузер и сервер).
//
// Утро в общаге, все собираются на пару. Каждый ход играешь ровно одну карту.
// Из колоды тянешь, только если тебя заставила чужая карта.
// Скинул все карты — ушёл на пару, тебя больше не трогают (кроме «Ты забыл ключи!»).
// «Дырявый носок» можно сыграть, только когда больше нечем, — и это проигрыш.
// Проигрывает тот, кто уронил носок, или тот, кто остался в общаге последним.
// (Файл называется babah-*, чтобы не ломать адрес игры и ссылки.)

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const NOPE_MS = 3000; // сколько есть у цели, чтобы ответить «Отмазкой»
export const HAND_SIZE = 5;

// target: "active" — игрок, который ещё в общаге; "any" — даже тот, кто уже ушёл.
// give — вместе с картой подкидываешь цели одну свою карту. adult — карта «18+».
export const CARDS = {
  sock: { name: "Дырявый носок", emoji: "🧦", text: "Сыграть можно, только если больше нечем. Сыграл — опозорился и проиграл." },
  dump: { name: "Не моё!", emoji: "🫴", target: "active", give: true, text: "Подкинь выбранному игроку любую карту из руки." },
  beer: { name: "Сгоняй за пивом", emoji: "🍺", target: "active", text: "Выбранный игрок тянет 2 карты из колоды." },
  keys: { name: "Ты забыл ключи!", emoji: "🔑", target: "any", text: "Выбранный игрок тянет 2 карты — даже если уже ушёл на пару. Тогда он возвращается." },
  sleep: { name: "Проспал", emoji: "😴", text: "Следующий игрок пропускает ход." },
  door: { name: "Не в ту дверь", emoji: "🚪", text: "Ходы идут в обратную сторону." },
  bags: { name: "Перепутали рюкзаки", emoji: "🎒", target: "active", text: "Поменяйся всеми картами с выбранным игроком." },
  pass: { name: "Передай соседу", emoji: "🔄", text: "Каждый передаёт следующему игроку случайную карту." },
  peek: { name: "Подсмотреть", emoji: "👀", target: "active", text: "Разгляди карты выбранного игрока до конца своего хода." },
  draft: { name: "Сквозняк", emoji: "🌬️", text: "Все, кроме тебя, тянут по карте." },
  nope: { name: "Отмазка", emoji: "🙅", text: "Сыграли против тебя — отмени эту карту. В свой ход просто сбрасывается." },
  wash: { name: "Постирушка", emoji: "🫧", text: "Вмешай Дырявый носок из руки обратно в колоду." },
  // ---------- 18+ ----------
  lady: { name: "Проснулся не один", emoji: "💋", adult: true, text: "Рядом девушка лёгкого поведения. Ушла под утро и прихватила 2 твои случайные карты (носки не взяла)." },
  morning: { name: "Утренняя бодрость", emoji: "🍆", adult: true, text: "Встал раньше всех — и не только ты. Сыграй ещё 2 карты подряд." },
  shower: { name: "Душ вдвоём", emoji: "🚿", adult: true, target: "active", text: "Экономите воду: ты и выбранный игрок сбрасываете по случайной карте (не носку)." },
  undies: { name: "Чужие трусы", emoji: "🩲", adult: true, target: "active", give: true, text: "Нашёл под кроватью. Выбранный тянет карту, а ты подкидываешь ему одну свою." },
  blind: { name: "Свидание вслепую", emoji: "🙈", adult: true, target: "active", text: "Ты и выбранный игрок меняетесь случайными картами не глядя." },
  oops: { name: "Порвался", emoji: "🎈", adult: true, target: "active", text: "Сюрприз! Выбранный игрок тянет 3 карты." },
  mom: { name: "Мама зашла не вовремя", emoji: "🫣", adult: true, text: "Все в шоке: следующие два игрока пропускают ход." },
  walls: { name: "Соседи стучат в стену", emoji: "🔨", adult: true, text: "Шумели всю ночь: оба соседа — слева и справа — тянут по карте." },
};
export const cardName = (k) => CARDS[k]?.name || k;
export const TARGETED = Object.keys(CARDS).filter((k) => CARDS[k].target);
const DECK = {
  sock: 5, dump: 6, beer: 4, keys: 3, sleep: 4, door: 3, bags: 2, pass: 3, peek: 2, draft: 2, nope: 6, wash: 3,
  lady: 2, morning: 2, shower: 2, undies: 2, blind: 2, oops: 2, mom: 2, walls: 2,
};

// ---------- Персонажи ----------
export const AVATARS = ["🧑‍🎓", "👩‍🎓", "🧔", "👱‍♀️", "🧑‍🦰", "👩‍🦱", "🧑‍🦲", "🤓", "😎", "🥸"];
export const AVATAR_COLORS = [
  { name: "Красный", hex: "#e5483a" },
  { name: "Синий", hex: "#3a7be0" },
  { name: "Жёлтый", hex: "#f2b51b" },
  { name: "Зелёный", hex: "#2fa95a" },
  { name: "Фиолетовый", hex: "#9056e0" },
  { name: "Бирюзовый", hex: "#1fb3ad" },
  { name: "Розовый", hex: "#ec4f98" },
  { name: "Оранжевый", hex: "#f2802e" },
  { name: "Небесный", hex: "#5ab0ee" },
  { name: "Графитовый", hex: "#5f646c" },
];
export function validAvatar(a) {
  return a && Number.isInteger(a.ch) && Number.isInteger(a.color) && a.ch >= 0 && a.ch < AVATARS.length && a.color >= 0 && a.color < AVATAR_COLORS.length;
}
export function freeAvatar(taken, wanted) {
  const chs = new Set(taken.map((a) => a?.ch));
  const cols = new Set(taken.map((a) => a?.color));
  const pick = (want, used, n) => {
    if (Number.isInteger(want) && !used.has(want)) return want;
    const free = Array.from({ length: n }, (_, i) => i).filter((i) => !used.has(i));
    return free.length ? free[rnd(free.length)] : rnd(n);
  };
  return { ch: pick(wanted?.ch, chs, AVATARS.length), color: pick(wanted?.color, cols, AVATAR_COLORS.length) };
}

// ---------- Вспомогательное ----------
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
const fail = (msg) => Object.assign(Error(msg), { user: true });
function log(g, text) {
  g.seq = (g.seq || 0) + 1;
  g.log.push({ id: g.seq, text });
  if (g.log.length > 80) g.log.splice(0, g.log.length - 80);
}
export function note(g, text) {
  log(g, text);
}
function bump(g, extra = {}) {
  g.act = (g.act || 0) + 1;
  g.last = { n: g.act, ...extra };
}
const isActive = (p) => !p.safe && !p.lost;
const active = (g) => g.players.filter(isActive);
// Следующий игрок, который ещё в общаге (по направлению ходов).
function nextActive(g, from) {
  const n = g.players.length;
  const d = g.dir === -1 ? -1 : 1;
  for (let k = 1; k <= n; k++) {
    const i = (((from + d * k) % n) + n) % n;
    if (isActive(g.players[i])) return i;
  }
  return from;
}
function prevActive(g, from) {
  g.dir = -(g.dir || 1);
  const i = nextActive(g, from);
  g.dir = -g.dir;
  return i;
}
const onlySocks = (p) => p.hand.length > 0 && p.hand.every((c) => c.k === "sock");
const plural = (n, one, few, many) => {
  const a = Math.abs(n) % 100, b = a % 10;
  return a > 10 && a < 20 ? many : b > 1 && b < 5 ? few : b === 1 ? one : many;
};
const cardsWord = (n) => `${n} ${plural(n, "карту", "карты", "карт")}`;

// ---------- Партия ----------
// loser — id проигравшего прошлой партии: он начинает с лишним носком.
export function newGame(seats, { dealer, loser } = {}) {
  const n = seats.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) throw Error(`Нужно от ${MIN_PLAYERS} до ${MAX_PLAYERS} игроков`);
  const avatars = [];
  for (const s of seats) avatars.push(validAvatar(s.avatar) ? s.avatar : freeAvatar(avatars));
  let id = 1;
  const deck = shuffle(Object.entries(DECK).flatMap(([k, count]) => Array.from({ length: count }, () => ({ id: id++, k }))));
  const players = seats.map((s, i) => ({ id: s.id, name: s.name, bot: !!s.bot, avatar: avatars[i], hand: [], safe: 0, lost: false, skip: 0 }));
  const size = n >= 6 ? HAND_SIZE - 1 : HAND_SIZE;
  // Раздаём без носков, чтобы никто не начинал совсем без шансов, — носки потом вмешиваем.
  const socks = deck.filter((c) => c.k === "sock");
  const rest = deck.filter((c) => c.k !== "sock");
  for (const p of players) p.hand = rest.splice(-size, size);
  let first = players.findIndex((p) => p.id === loser);
  if (first < 0) first = Number.isInteger(dealer) ? (dealer + 1) % n : rnd(n);
  players[first].hand.push({ id: id++, k: "sock" });
  const g = {
    v: 2,
    startedAt: Date.now(),
    players,
    deck: shuffle([...rest, ...socks]),
    discard: [],
    dealer: Number.isInteger(dealer) ? dealer % n : 0,
    turn: first,
    turnsLeft: 1,
    extra: 0, // сколько ещё карт можно сыграть в этот ход («Утренняя бодрость»)
    dir: 1,
    phase: "play",
    pending: null, // сыгранная карта, на которую цель ещё может ответить «Отмазкой»
    peek: null, // { by, of } — кто разглядывает чужие карты
    safeCount: 0,
    finished: [],
    winner: null,
    loser: null,
    log: [],
    seq: 0,
    act: 0,
  };
  g.turnAt = Date.now();
  log(g, `Раздача: по ${size} карт. ${players[first].name} начинает — и у него лишний Дырявый носок 🧦`);
  return g;
}

function setTurn(g, i) {
  g.turn = i;
  g.turnAt = Date.now();
  g.botActs = 0;
}

// Партия окончена: p проиграл.
function finish(g, p, how) {
  p.lost = true;
  g.loser = p.id;
  g.phase = "over";
  g.pending = null;
  g.peek = null;
  const rest = g.players.filter((q) => !q.safe && q !== p);
  const order = [...g.players.filter((q) => q.safe).sort((a, b) => a.safe - b.safe), ...rest];
  g.finished = [...order.map((q) => q.id), p.id];
  g.winner = order[0]?.id || null;
  bump(g, { kind: "boom", by: p.id });
  log(g, how);
  log(g, `Партия окончена. Проиграл ${p.name} 🧦`);
}

// Кто остался без карт — ушёл на пару. Остался один в общаге — он проиграл.
function settle(g, first = null) {
  if (g.phase === "over") return;
  const empty = active(g).filter((p) => !p.hand.length);
  // Сначала уходит тот, чей ход (или кто сыграл), потом остальные по кругу.
  empty.sort((a, b) => (a.id === first ? -1 : b.id === first ? 1 : 0));
  for (const p of empty) {
    if (active(g).length <= 1) break;
    p.safe = ++g.safeCount;
    p.skip = 0;
    if (g.peek?.of === p.id) g.peek = null;
    log(g, `${p.name} уходит на пару — карт больше нет!${p.safe === 1 ? " Первым! 🎓" : ""}`);
  }
  const left = active(g);
  if (left.length === 1) finish(g, left[0], `${left[0].name} остаётся в общаге последним — проигрыш!`);
}

// Ход сыгран: если можно ещё (бодрость) — ходит тот же, иначе — следующий, с учётом пропусков.
function endTurn(g) {
  if (g.phase === "over") return;
  const p = g.players[g.turn];
  if (g.extra > 0 && isActive(p)) {
    g.extra--;
    g.turnAt = Date.now();
    return;
  }
  g.extra = 0;
  if (g.peek?.by === p.id) g.peek = null;
  let i = g.turn;
  for (let guard = 0; guard < 50; guard++) {
    i = nextActive(g, i);
    const q = g.players[i];
    if (q.skip > 0 && active(g).length > 1) {
      q.skip--;
      log(g, `${q.name} пропускает ход`);
      continue;
    }
    break;
  }
  setTurn(g, i);
}

// Игрок тянет n карт (сколько есть в колоде).
function draw(g, p, n) {
  const got = g.deck.splice(-Math.min(n, g.deck.length));
  p.hand.push(...got);
  if (got.length) bump(g, { kind: "draw", by: p.id, card: got[got.length - 1].id, count: got.length });
  return got.length;
}
const drawText = (p, want, got) =>
  got === 0 ? `${p.name} должен тянуть, но колода пуста` : `${p.name} тянет ${cardsWord(got)}${got < want ? " — больше в колоде нет" : ""}`;
function takeRandom(p, filter = () => true) {
  const idx = p.hand.map((c, i) => (filter(c) ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return null;
  return p.hand.splice(idx[rnd(idx.length)], 1)[0];
}

// Применить сыгранную карту (если цель не отмазалась).
function resolve(g, pd) {
  const by = g.players.find((q) => q.id === pd.by);
  const target = g.players.find((q) => q.id === pd.target) || null;
  switch (pd.kind) {
    case "dump":
    case "undies": {
      if (!target) break;
      if (pd.kind === "undies") log(g, drawText(target, 1, draw(g, target, 1)));
      const at = by.hand.findIndex((c) => c.id === pd.give);
      const card = at >= 0 ? by.hand.splice(at, 1)[0] : null;
      if (!card) break;
      target.hand.push(card);
      bump(g, { kind: "give", by: by.id, to: target.id, card: card.id });
      log(g, `${by.name} подкидывает карту игроку ${target.name}`);
      break;
    }
    case "beer":
    case "oops": {
      if (!target) break;
      const n = pd.kind === "oops" ? 3 : 2;
      log(g, drawText(target, n, draw(g, target, n)));
      break;
    }
    case "keys": {
      if (!target) break;
      const back = !!target.safe;
      if (back) {
        target.safe = 0;
        g.safeCount = Math.max(0, ...g.players.map((q) => q.safe || 0));
        log(g, `${target.name} возвращается в общагу за ключами!`);
      }
      log(g, drawText(target, 2, draw(g, target, 2)));
      break;
    }
    case "sleep": {
      const q = g.players[nextActive(g, g.turn)];
      if (q !== by) {
        q.skip++;
        log(g, `${q.name} проспит следующий ход`);
      }
      break;
    }
    case "mom": {
      let i = g.turn;
      const hit = [];
      for (let k = 0; k < 2; k++) {
        i = nextActive(g, i);
        const q = g.players[i];
        if (q === by || hit.includes(q)) break;
        q.skip++;
        hit.push(q);
      }
      if (hit.length) log(g, `${hit.map((q) => q.name).join(" и ")} в шоке и пропускают ход`);
      break;
    }
    case "door":
      g.dir = g.dir === -1 ? 1 : -1;
      log(g, `Ходы теперь идут ${g.dir === -1 ? "в обратную сторону" : "снова по порядку"}`);
      break;
    case "bags": {
      if (!target) break;
      [by.hand, target.hand] = [target.hand, by.hand];
      bump(g, { kind: "swapAll", by: by.id, to: target.id });
      log(g, `${by.name} и ${target.name} перепутали рюкзаки: у ${by.name} теперь ${cardsWord(by.hand.length)}, у ${target.name} — ${cardsWord(target.hand.length)}`);
      break;
    }
    case "blind": {
      if (!target) break;
      const mine = takeRandom(by);
      const theirs = takeRandom(target);
      if (theirs) by.hand.push(theirs);
      if (mine) target.hand.push(mine);
      if (theirs || mine) bump(g, theirs ? { kind: "steal", by: target.id, to: by.id, card: theirs.id } : { kind: "give", by: by.id, to: target.id, card: mine.id });
      log(g, `${by.name} и ${target.name} меняются картами не глядя`);
      break;
    }
    case "pass": {
      const ring = active(g);
      const gifts = ring.map((q) => takeRandom(q));
      ring.forEach((q, i) => {
        if (gifts[i]) g.players[nextActive(g, g.players.indexOf(q))].hand.push(gifts[i]);
      });
      bump(g, { kind: "pass", by: by.id });
      log(g, `Все передают по случайной карте ${g.dir === -1 ? "в обратную сторону" : "следующему"}`);
      break;
    }
    case "peek":
      if (!target) break;
      g.peek = { by: by.id, of: target.id };
      log(g, `${by.name} подсматривает в карты игрока ${target.name}`);
      break;
    case "draft":
      for (const q of active(g)) if (q !== by) log(g, drawText(q, 1, draw(g, q, 1)));
      break;
    case "walls": {
      const pi = g.players.indexOf(by);
      const near = [...new Set([g.players[nextActive(g, pi)], g.players[prevActive(g, pi)]])].filter((q) => q !== by);
      for (const q of near) log(g, drawText(q, 1, draw(g, q, 1)));
      break;
    }
    case "wash": {
      const at = by.hand.findIndex((c) => c.k === "sock");
      if (at < 0) {
        log(g, `${by.name} стирает, но носка в руке нет`);
        break;
      }
      const [sock] = by.hand.splice(at, 1);
      g.deck.splice(rnd(g.deck.length + 1), 0, sock);
      log(g, `${by.name} отстирывает Дырявый носок и тайком кладёт его обратно в колоду`);
      break;
    }
    case "lady": {
      const gone = [takeRandom(by, (c) => c.k !== "sock"), takeRandom(by, (c) => c.k !== "sock")].filter(Boolean);
      g.discard.push(...gone);
      log(g, gone.length ? `Девушка прихватила у игрока ${by.name} ${cardsWord(gone.length)}` : `У игрока ${by.name} и брать-то нечего`);
      break;
    }
    case "shower": {
      if (!target) break;
      const a = takeRandom(by, (c) => c.k !== "sock");
      const b = takeRandom(target, (c) => c.k !== "sock");
      g.discard.push(...[a, b].filter(Boolean));
      log(g, `${by.name} и ${target.name} сбрасывают по карте`);
      break;
    }
    case "morning":
      g.extra += 2;
      log(g, `${by.name} играет ещё 2 карты подряд`);
      break;
    case "nope":
      break; // в свой ход просто сбрасывается
  }
}

// Окно «Отмазки» истекло — карта срабатывает. Вызывается таймером (сервер или браузер).
export function resolvePending(g, now = Date.now()) {
  if (!g.pending || g.phase === "over") return false;
  if (now - g.pending.at < NOPE_MS - 50) return false;
  const pd = g.pending;
  g.pending = null;
  resolve(g, pd);
  settle(g, pd.by);
  endTurn(g);
  return true;
}

// Кого можно выбрать целью карты k.
export function targetsFor(g, pid, k) {
  const t = CARDS[k]?.target;
  if (!t) return [];
  return g.players.filter((q) => q.id !== pid && !q.lost && (t === "any" || !q.safe));
}

// ---------- Действия ----------
export function act(g, pid, action, payload = {}) {
  const pi = g.players.findIndex((p) => p.id === pid);
  if (pi < 0) throw fail("Вы не участвуете в этой партии");
  const p = g.players[pi];
  if (g.phase === "over") throw fail("Партия окончена");

  // «Отмазка» — только цель, пока карта не сработала.
  if (action === "nope") {
    const pd = g.pending;
    if (!pd || pd.target !== p.id || pd.nopes) throw fail("Отмазываться не от чего");
    const at = p.hand.findIndex((c) => c.k === "nope" && (payload.card == null || c.id === payload.card));
    if (at < 0) throw fail("У тебя нет «Отмазки»");
    const [card] = p.hand.splice(at, 1);
    g.discard.push(card);
    g.pending = null;
    bump(g, { kind: "nope", by: p.id, card: card.id });
    log(g, `${p.name}: «Отмазка!» — «${cardName(pd.kind)}» не сработала`);
    settle(g, pd.by);
    endTurn(g);
    return;
  }

  if (p.safe) throw fail("Ты уже ушёл на пару — смотри, кто проиграет");
  if (pi !== g.turn) throw fail("Сейчас не твой ход");
  if (g.pending) throw fail("Подожди — сыгранная карта ещё не сработала");

  // Время вышло или бот: ход за игрока.
  if (action === "draw" || action === "auto") {
    const mv = botAction(g, pid);
    if (!mv || mv.action === "draw") throw fail("Нечем ходить");
    return act(g, pid, mv.action, mv.payload);
  }
  if (action !== "play") throw fail("Неизвестное действие");

  const card = p.hand.find((c) => c.id === (payload.card ?? payload.cards?.[0]));
  if (!card) throw fail("Выбери карту из своей руки");
  const k = card.k;
  if (k === "sock" && !onlySocks(p)) throw fail("Носок играют, только когда больше нечем");
  let target = null;
  const options = targetsFor(g, pid, k);
  if (options.length) {
    target = options.find((q) => q.id === payload.target);
    if (!target) throw fail("Выбери игрока");
  }
  let give = null;
  if (CARDS[k].give && target) {
    const others = p.hand.filter((c) => c !== card);
    if (others.length) {
      give = others.find((c) => c.id === payload.give)?.id;
      if (give == null) throw fail("Выбери, какую карту подкинуть");
    }
  }
  p.hand = p.hand.filter((c) => c !== card);
  g.discard.push(card);
  g.botActs = (g.botActs || 0) + 1;
  bump(g, { kind: "play", by: p.id, card: card.id });
  log(g, `${p.name} играет «${cardName(k)}»${target ? ` → ${target.name}` : ""}`);

  if (k === "sock") return finish(g, p, `${p.name} роняет Дырявый носок — позор и проигрыш!`);

  const pd = { kind: k, by: p.id, target: target?.id || null, give, nopes: 0, at: Date.now() };
  // У цели есть время отмазаться — только если она вообще может: держит «Отмазку» или это скрыто (человек).
  if (target) {
    g.pending = pd;
    return;
  }
  resolve(g, pd);
  settle(g, p.id);
  endTurn(g);
}

// ---------- Боты ----------
// Чем выше — тем охотнее бот играет карту (если она полезна прямо сейчас).
const VALUE = { lady: 60, morning: 55, shower: 50, dump: 45, undies: 44, oops: 40, beer: 38, bags: 10, blind: 20, mom: 30, sleep: 28, walls: 30, draft: 26, keys: 22, pass: 15, door: 12, peek: 14, wash: 5, nope: 3, sock: -100 };

export function botWantsNope(g, pid) {
  const p = g.players.find((q) => q.id === pid);
  const pd = g.pending;
  if (!p || !pd || pd.target !== pid || pd.nopes || !p.hand.some((c) => c.k === "nope")) return false;
  if (pd.kind === "peek" || pd.kind === "shower") return false; // это не страшно
  if (pd.kind === "bags") return p.hand.length <= (g.players.find((q) => q.id === pd.by)?.hand.length || 0) + 1 && Math.random() < 0.9;
  return Math.random() < 0.8;
}

export function botAction(g, pid) {
  const pi = g.players.findIndex((q) => q.id === pid);
  const p = g.players[pi];
  if (!p || !isActive(p) || g.phase !== "play" || pi !== g.turn || g.pending) return null;
  if (onlySocks(p)) return { action: "play", payload: { card: p.hand[0].id } };
  const socks = p.hand.filter((c) => c.k === "sock");
  const opps = active(g).filter((q) => q !== p);
  const leader = [...opps].sort((a, b) => a.hand.length - b.hand.length)[0]; // ближе всех к выходу
  const fattest = [...opps].sort((a, b) => b.hand.length - a.hand.length)[0];
  const lightest = [...opps].sort((a, b) => a.hand.length - b.hand.length)[0];
  const has = (k) => p.hand.find((c) => c.k === k);
  const play = (k, target, give) => ({ action: "play", payload: { card: has(k).id, ...(target ? { target: target.id } : {}), ...(give ? { give: give.id } : {}) } });
  // Что подкинуть: носок, если есть, иначе самую ненужную карту.
  const giveFor = (k) => {
    const others = p.hand.filter((c) => c !== has(k));
    return others.find((c) => c.k === "sock") || [...others].sort((a, b) => (VALUE[a.k] ?? 0) - (VALUE[b.k] ?? 0))[0] || null;
  };
  const pickTarget = (k) => {
    const list = targetsFor(g, pid, k);
    if (!list.length) return null;
    if (k === "keys") return list.find((q) => q.safe) && Math.random() < 0.6 ? list.find((q) => q.safe) : leader || list[0];
    if (k === "bags") return lightest;
    if (k === "shower") return fattest;
    return leader || list[0];
  };
  // Есть носок — избавляемся.
  if (socks.length) {
    if (has("wash")) return play("wash");
    for (const k of ["dump", "undies"]) if (has(k) && opps.length) return play(k, socks.length && Math.random() < 0.7 ? fattest : leader, socks[0]);
    if (has("bags") && lightest && lightest.hand.length < p.hand.length) return play("bags", lightest);
    if (has("blind") && opps.length && Math.random() < 0.6) return play("blind", leader);
  }
  // Иначе — самая выгодная карта с каплей случайности.
  const scored = p.hand
    .filter((c) => c.k !== "sock")
    .map((c) => {
      let v = (VALUE[c.k] ?? 0) + Math.random() * 12;
      if (c.k === "bags" && !(lightest && lightest.hand.length < p.hand.length - 1)) v = -10;
      if (c.k === "nope" && p.hand.length > 2) v = -5; // «Отмазку» бережём
      if (c.k === "wash") v = -20;
      if ((c.k === "beer" || c.k === "oops") && !g.deck.length) v = 0;
      return { c, v };
    })
    .sort((a, b) => b.v - a.v);
  const k = scored[0].c.k;
  const target = pickTarget(k);
  return play(k, target, CARDS[k].give ? giveFor(k) : null);
}

// ---------- Что видит игрок ----------
export function view(g, pid) {
  const me = g.players.find((p) => p.id === pid);
  const myTurn = !!me && g.players[g.turn]?.id === pid && g.phase !== "over";
  const peekOf = g.peek && g.peek.by === pid ? g.players.find((q) => q.id === g.peek.of) : null;
  return {
    phase: g.phase,
    startedAt: g.startedAt,
    turn: g.players[g.turn]?.id,
    turnAt: g.turnAt,
    turnsLeft: 1 + (g.extra || 0),
    dir: g.dir === -1 ? -1 : 1,
    deckCount: g.deck.length,
    discardTop: g.discard[g.discard.length - 1] || null,
    discardCount: g.discard.length,
    pending: g.pending ? { ...g.pending, give: g.pending.by === pid ? g.pending.give : null, deadline: g.pending.at + NOPE_MS } : null,
    peek: peekOf ? { of: peekOf.id, cards: peekOf.hand } : null,
    finished: g.finished,
    winner: g.winner,
    loser: g.loser,
    last: g.last || null,
    log: g.log.slice(-60),
    players: g.players.map((p) => ({ id: p.id, name: p.name, bot: p.bot, avatar: p.avatar, count: p.hand.length, out: !!(p.safe || p.lost), safe: p.safe || 0, lost: p.lost, skip: p.skip || 0 })),
    hand: me ? me.hand : null,
    myTurn,
  };
}
