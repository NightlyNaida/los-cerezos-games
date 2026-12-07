// «ПОДВАЛ» — правила. Чистая логика без DOM и сети: работает и на сервере, и в браузере.
import {
  CATS, CAT_NAMES, CATASTROPHES, FEATURES, PROFS, HEALTH, HOBBIES, PHOBIAS, BAGS, FACTS, SPECIALS, SPECIAL_NEEDS, TAGS,
} from "./podval-data.mjs";

export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 12;
export const ROUNDS = 5;
export const REVEAL_MS = 60_000;
export const VOTE_MS = 45_000;
export const RESULT_MS = 9_000;
export const BOT_DELAY = 1_500;
// Время на речь КАЖДОГО игрока: обсуждение идёт по очереди.
export const TALK_OPTIONS = [30_000, 45_000, 60_000, 90_000];
export const DEFAULT_TALK = 60_000;
export const SURVIVE_AT = 3; // столько очков нужно подвалу, чтобы выжить

export const AVATAR_COLORS = [
  { name: "Красный", hex: "#e0483a" }, { name: "Оранжевый", hex: "#ef8a22" }, { name: "Жёлтый", hex: "#e9b80c" },
  { name: "Салатовый", hex: "#8cc43c" }, { name: "Зелёный", hex: "#2fa864" }, { name: "Бирюзовый", hex: "#1fb0a8" },
  { name: "Голубой", hex: "#3a9be0" }, { name: "Синий", hex: "#4a62d8" }, { name: "Фиолетовый", hex: "#8a55d0" },
  { name: "Розовый", hex: "#dd5aa8" }, { name: "Коричневый", hex: "#9a6a44" }, { name: "Серый", hex: "#7c8288" },
];
export const validColor = (c) => Number.isInteger(c) && c >= 0 && c < AVATAR_COLORS.length;
export function freeColor(taken, wanted = null) {
  const used = new Set(taken);
  if (validColor(wanted) && !used.has(wanted)) return wanted;
  const free = AVATAR_COLORS.map((_, i) => i).filter((i) => !used.has(i));
  return free.length ? free[Math.floor(Math.random() * free.length)] : 0;
}

export function fail(msg) {
  const e = Error(msg);
  e.user = true;
  return e;
}
const rand = (n) => Math.floor(Math.random() * n);
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function plural(n, one, few, many) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
const yearsWord = (n) => `${n} ${plural(n, "год", "года", "лет")}`;

const LISTS = { prof: PROFS, health: HEALTH, hobby: HOBBIES, phobia: PHOBIAS, bag: BAGS, fact: FACTS };

function bioCard() {
  const sex = Math.random() < 0.5 ? "m" : "f";
  const age = 18 + Math.floor(Math.pow(Math.random(), 1.5) * 63);
  const roll = Math.random();
  let mod = "";
  if (roll < 0.12) mod = "чайлдфри";
  else if (roll < 0.2 && sex === "f" && age <= 42) mod = "беременна";
  else if (roll < 0.28) mod = sex === "m" ? "отец пятерых детей" : "мать пятерых детей";
  const fertile = mod !== "чайлдфри" && (sex === "f" ? age <= 45 : age <= 60);
  const v = age <= 45 ? 1 : age <= 65 ? 0 : -1;
  return { t: `${sex === "m" ? "Мужчина" : "Женщина"}, ${yearsWord(age)}${mod ? `, ${mod}` : ""}`, v, tags: [], sex, age, fertile, pregnant: mod === "беременна" };
}

// Берёт карту категории из колоды игры (без повторов, пока колода не кончится).
function draw(g, cat, owner) {
  if (cat === "bio") return bioCard();
  if (!g.pool[cat]?.length) g.pool[cat] = shuffle(LISTS[cat].map((_, i) => i));
  const base = LISTS[cat][g.pool[cat].pop()];
  const card = { t: base.t, v: base.v, tags: [...base.tags] };
  if (cat === "prof") {
    const age = owner?.cards?.bio?.age ?? 30;
    const exp = rand(Math.min(30, age - 17) + 1);
    card.t += exp ? ` · стаж ${yearsWord(exp)}` : " · без опыта";
  }
  return card;
}

function log(g, t) {
  g.n++;
  g.log.push({ n: g.n, t });
  if (g.log.length > 150) g.log.splice(0, g.log.length - 150);
}
export const note = log;

const alive = (g) => g.players.filter((p) => !p.out);
const byId = (g, id) => g.players.find((p) => p.id === id);
const closedCats = (p) => CATS.filter((c) => !p.cards[c].open);
function openAll(p) {
  for (const c of CATS) p.cards[c].open = true;
}

// Сколько изгнаний ещё впереди (включая идущее голосование).
export function remaining(g) {
  let s = Math.max(0, g.per[g.round] - g.votesDone);
  for (let r = g.round + 1; r <= ROUNDS; r++) s += g.per[r];
  return s;
}

export function newGame(seats, { talkMs = DEFAULT_TALK, now = Date.now(), recent = null } = {}) {
  const n = seats.length;
  if (n < MIN_PLAYERS) throw fail(`Нужно хотя бы ${MIN_PLAYERS} игрока`);
  if (n > MAX_PLAYERS) throw fail(`Не больше ${MAX_PLAYERS} игроков`);
  const places = Math.floor(n / 2);
  const kick = n - places;
  // Изгнания приходятся на раунды 2–5, ближе к концу — больше.
  const per = [0, 0, 0, 0, 0, 0];
  const base = Math.floor(kick / 4);
  const extra = kick % 4;
  [2, 3, 4, 5].forEach((r, i) => (per[r] = base + (i >= 4 - extra ? 1 : 0)));

  // Недавние в этой комнате катастрофы и находки не повторяем, пока есть из чего выбрать.
  const seenCats = new Set(recent?.cats || []);
  const seenFeats = new Set(recent?.feats || []);
  const fresh = (list, seen, need) => {
    const left = list.filter((x) => !seen.has(x.t));
    return left.length >= need ? left : list;
  };
  const goods = shuffle(fresh(FEATURES.filter((f) => f.good), seenFeats, 3));
  const needs = shuffle(fresh(FEATURES.filter((f) => f.need), seenFeats, 3));
  const nGood = 2 + rand(2);
  const features = shuffle([...goods.slice(0, nGood), ...needs.slice(0, 5 - nGood)]);
  const catPool = fresh(CATASTROPHES, seenCats, 1);
  const catastrophe = catPool[rand(catPool.length)];
  const specials = [];
  while (specials.length < n) specials.push(...shuffle(Object.keys(SPECIALS)));

  const g = {
    phase: "talk",
    round: 1,
    rounds: ROUNDS,
    per,
    votesDone: 0,
    places,
    cat: { t: catastrophe.t, d: catastrophe.d, needs: catastrophe.needs },
    years: catastrophe.years + rand(2),
    features,
    talkMs: TALK_OPTIONS.includes(talkMs) ? talkMs : DEFAULT_TALK,
    phaseAt: now,
    deadline: now + (TALK_OPTIONS.includes(talkMs) ? talkMs : DEFAULT_TALK),
    pool: {},
    speaker: null, // кто сейчас говорит
    queue: [], // кто говорит после него
    players: [],
    immune: {},
    double: {},
    only: null,
    result: null,
    finished: [],
    epilogue: null,
    log: [],
    n: 0,
  };
  g.players = seats.map((s, i) => {
    const p = { id: s.id, name: s.name, color: s.color, bot: !!s.bot, out: false, outRound: null, cards: {}, special: { k: specials[i], used: false }, known: {}, revealed: true, ready: false, vote: null };
    p.cards.bio = draw(g, "bio", p);
    for (const c of CATS) if (c !== "bio") p.cards[c] = draw(g, c, p);
    for (const c of CATS) p.cards[c].open = false;
    p.cards.prof.open = true;
    p.cards.bio.open = true;
    return p;
  });
  log(g, `Катастрофа: ${catastrophe.t}. В подвале ${places} ${plural(places, "место", "места", "мест")}, а вас ${n}.`);
  log(g, "Раунд 1. Все открыли профессию и биологию — знакомьтесь и спорьте.");
  startTalk(g, now);
  return g;
}

// ---------- Фазы ----------
function setPhase(g, phase, ms, now) {
  g.phase = phase;
  g.phaseAt = now;
  g.deadline = ms ? now + ms : null;
}
function startRound(g, now) {
  if (g.round >= ROUNDS || remaining(g) === 0) return finish(g);
  g.round++;
  g.votesDone = 0;
  g.result = null;
  g.only = null;
  for (const p of g.players) {
    p.revealed = p.out || closedCats(p).length === 0;
    p.ready = false;
    p.vote = null;
  }
  const f = g.features[g.round - 1];
  log(g, `Раунд ${g.round}. В подвале нашлось: ${f.t}.`);
  setPhase(g, "reveal", REVEAL_MS, now);
  if (alive(g).every((p) => p.revealed)) endReveal(g, now);
}
function endReveal(g, now) {
  for (const p of alive(g)) {
    p.ready = false;
    if (!p.revealed) {
      const cats = closedCats(p);
      if (cats.length) {
        const c = cats[rand(cats.length)];
        p.cards[c].open = true;
        log(g, `Время вышло — у игрока ${p.name} открылась карта «${CAT_NAMES[c]}»: ${p.cards[c].t}.`);
      }
      p.revealed = true;
    }
  }
  startTalk(g, now);
}
// Обсуждение по очереди: каждый живой игрок (кроме ботов) получает слово на talkMs.
// Первым каждый раунд говорит следующий по кругу.
function startTalk(g, now) {
  const ids = alive(g).filter((p) => !p.bot).map((p) => p.id);
  const k = ids.length ? (g.round - 1) % ids.length : 0;
  g.queue = [...ids.slice(k), ...ids.slice(0, k)];
  g.speaker = null;
  nextSpeaker(g, now);
}
function nextSpeaker(g, now) {
  const queue = (g.queue ||= []);
  while (queue.length) {
    const p = byId(g, queue.shift());
    if (!p || p.out || p.bot) continue;
    g.speaker = p.id;
    setPhase(g, "talk", g.talkMs, now);
    log(g, `Слово — ${p.name}.`);
    return;
  }
  endTalk(g, now);
}
function endTalk(g, now) {
  g.speaker = null;
  g.queue = [];
  if (remaining(g) === 0) return finish(g);
  if (g.per[g.round] - g.votesDone > 0) return startVote(g, null, now);
  startRound(g, now);
}
function startVote(g, only, now) {
  g.only = only;
  for (const p of g.players) p.vote = null;
  setPhase(g, "vote", VOTE_MS, now);
  if (only) log(g, `Ничья! Переголосовка между: ${only.map((id) => byId(g, id).name).join(", ")}.`);
}
export function canBeVoted(g, voterId, targetId) {
  const t = byId(g, targetId);
  if (!t || t.out || targetId === voterId) return false;
  if (g.only && !g.only.includes(targetId)) return false;
  return g.immune[targetId] !== g.round;
}
function endVote(g, now) {
  const living = alive(g);
  let eligible = living.filter((p) => (!g.only || g.only.includes(p.id)) && g.immune[p.id] !== g.round).map((p) => p.id);
  if (!eligible.length) eligible = living.filter((p) => g.immune[p.id] !== g.round).map((p) => p.id);
  if (!eligible.length) eligible = living.map((p) => p.id);
  const tally = {};
  const votes = {};
  for (const p of living) {
    if (!p.vote || !eligible.includes(p.vote) || p.vote === p.id || fx(g, "mute", p.id)) continue;
    votes[p.id] = p.vote;
    tally[p.vote] = (tally[p.vote] || 0) + (fx(g, "mega", p.id) ? 3 : g.double[p.id] === g.round ? 2 : 1);
  }
  for (const id of eligible) {
    if (fx(g, "goat", id)) tally[id] = (tally[id] || 0) + 1;
    if (fx(g, "alibi", id) && tally[id]) tally[id] -= 1;
    if (tally[id] === 0) delete tally[id];
  }
  const max = Math.max(0, ...Object.values(tally));
  const top = max ? eligible.filter((id) => tally[id] === max) : eligible;
  if (max && top.length > 1 && !g.only) {
    g.result = { tie: top, tally, votes };
    log(g, `Голоса разделились поровну.`);
    setPhase(g, "result", RESULT_MS, now);
    return;
  }
  const outId = top.length === 1 ? top[0] : top[rand(top.length)];
  const how = top.length === 1 ? "votes" : "lot";
  const p = byId(g, outId);
  p.out = true;
  p.outRound = g.round;
  openAll(p);
  g.finished.push(p.id);
  g.votesDone++;
  g.result = { out: outId, tally, votes, how };
  log(g, how === "lot" ? `Жребий: подвал покидает ${p.name}.` : `Подвал покидает ${p.name} (${max} ${plural(max, "голос", "голоса", "голосов")}).`);
  setPhase(g, "result", RESULT_MS, now);
}
function endResult(g, now) {
  const r = g.result;
  if (r?.tie) return startVote(g, r.tie, now);
  if (remaining(g) === 0) return finish(g);
  if (g.per[g.round] - g.votesDone > 0) return startVote(g, null, now);
  startRound(g, now);
}

function finish(g) {
  g.phase = "over";
  g.deadline = null;
  g.only = null;
  for (const p of g.players) openAll(p);
  g.epilogue = epilogue(g);
  const ep = g.epilogue;
  g.winners = g.players.filter((p) => (ep.survived ? !p.out : p.out)).map((p) => p.id);
  log(g, ep.survived ? "Подвал продержался и вышел на поверхность!" : "Подвал не пережил катастрофу. Изгнанные смеются последними.");
}

// ---------- Итог: выжил ли подвал ----------
export function epilogue(g) {
  const team = alive(g);
  const lines = [];
  let score = 0;
  const add = (pts, ok, t) => {
    score += pts;
    lines.push({ ok, t, pts });
  };
  const who = (tag) => {
    for (const p of team) for (const c of CATS) if (p.cards[c].tags?.includes(tag)) return `${p.name} (${p.cards[c].t.split(" · ")[0]})`;
    return null;
  };
  for (const tag of g.cat.needs) {
    const w = who(tag);
    if (w) add(2, true, `Против катастрофы есть кому ${TAGS[tag]}: ${w}`);
    else add(-2, false, `Некому ${TAGS[tag]} — а катастрофа именно этого и требует`);
  }
  for (const f of g.features) {
    if (f.good) add(1, true, `В подвале был плюс: ${f.t.toLowerCase()}`);
    else {
      const w = who(f.need);
      if (w) add(0, true, `«${f.t}» — справились: ${w}`);
      else add(-2, false, `«${f.t}» — и никто не смог с этим разобраться`);
    }
  }
  const usable = (p) => p.cards.bio.fertile && !/Бесплодие/.test(p.cards.health.t);
  const men = team.some((p) => p.cards.bio.sex === "m" && usable(p));
  const women = team.some((p) => p.cards.bio.sex === "f" && usable(p));
  const pregnant = team.some((p) => p.cards.bio.pregnant);
  if ((men && women) || pregnant) add(1, true, "Человечество продолжится: в подвале родятся дети");
  else add(-2, false, "Детей не будет — после вас подвал опустеет");
  const sum = team.reduce((s, p) => s + CATS.reduce((a, c) => a + (p.cards[c].v || 0), 0), 0);
  const avg = sum / Math.max(1, team.length);
  const pts = Math.max(-3, Math.min(3, Math.round(avg / 1.5)));
  if (pts > 0) add(pts, true, `Команда в целом крепкая (в среднем ${avg.toFixed(1)} очка пользы на человека)`);
  else if (pts < 0) add(pts, false, `Команда слабовата (в среднем ${avg.toFixed(1)} очка пользы на человека)`);
  else add(0, true, "Команда так себе, но не безнадёжна");
  let bad = 0;
  for (const p of team)
    for (const c of CATS)
      if (p.cards[c].v <= -2 && bad < 4) {
        bad++;
        const awful = p.cards[c].v <= -3;
        add(awful ? -3 : -1, false, `${p.name}: «${p.cards[c].t.split(" · ")[0]}» — ${awful ? "это погубило бы любой подвал" : "с этим в подвале тяжело"}`);
      }
  const survived = score >= SURVIVE_AT;
  const chance = Math.max(3, Math.min(97, 50 + (score - SURVIVE_AT) * 7));
  return { survived, score, need: SURVIVE_AT, chance, lines, years: g.years };
}

// ---------- Ходы ----------
export function act(g, pid, action, body = {}, now = Date.now()) {
  const p = byId(g, pid);
  if (!p) throw fail("Вы не в игре");
  if (g.phase === "over") throw fail("Игра окончена");
  if (p.out && action !== "hostNext") throw fail("Вас изгнали — теперь вы только наблюдаете");
  switch (action) {
    case "reveal": {
      if (g.phase !== "reveal") throw fail("Сейчас не время открывать карты");
      if (p.revealed) throw fail("В этом раунде карта уже открыта");
      const cat = body.cat;
      if (!CATS.includes(cat)) throw fail("Неизвестная категория");
      if (p.cards[cat].open) throw fail("Эта карта уже открыта");
      p.cards[cat].open = true;
      p.revealed = true;
      log(g, `${p.name} открывает «${CAT_NAMES[cat]}»: ${p.cards[cat].t}.`);
      if (alive(g).every((q) => q.revealed)) endReveal(g, now);
      return;
    }
    case "ready": {
      if (g.phase !== "talk") throw fail("Сейчас не обсуждение");
      p.ready = body.ready === undefined ? !p.ready : !!body.ready;
      if (alive(g).every((q) => q.ready || q.bot)) endTalk(g, now);
      return;
    }
    case "pass": {
      if (g.phase !== "talk") throw fail("Сейчас не обсуждение");
      if (g.speaker !== pid) throw fail("Сейчас говорит другой игрок");
      nextSpeaker(g, now);
      return;
    }
    case "vote": {
      if (g.phase !== "vote") throw fail("Сейчас не голосование");
      if (!canBeVoted(g, pid, body.target)) throw fail("За этого игрока голосовать нельзя");
      p.vote = body.target;
      if (alive(g).every((q) => q.vote)) endVote(g, now);
      return;
    }
    case "special":
      return useSpecial(g, p, body, now);
    case "hostNext": {
      if (g.phase === "reveal") endReveal(g, now);
      else if (g.phase === "talk") nextSpeaker(g, now);
      else if (g.phase === "vote") endVote(g, now);
      else if (g.phase === "result") endResult(g, now);
      return;
    }
    default:
      throw fail("Неизвестное действие");
  }
}

// Временные эффекты особых карт: действуют до конца текущего раунда.
function fx(g, kind, id) {
  return g.fx?.[kind + ":" + id] === g.round;
}
function setFx(g, kind, id) {
  (g.fx ||= {})[kind + ":" + id] = g.round;
}
// Карта категории поменялась — то, что о ней тайком узнали раньше, больше не верно.
function forgetPeeks(g, cat, owners) {
  for (const q of g.players)
    for (const id of Object.keys(q.known)) if (!owners || owners.includes(id)) q.known[id] = q.known[id].filter((c) => c !== cat);
}
const NO_HIDE = ["prof", "bio"]; // профессию и биологию обратно не закрывают

function useSpecial(g, p, body, now) {
  if (p.special.used) throw fail("Особая карта уже сыграна");
  const k = p.special.k;
  const need = SPECIAL_NEEDS[k] || {};
  const name = SPECIALS[k]?.t || "Особая карта";
  if (need.phase && g.phase !== need.phase) throw fail(need.phase === "talk" ? "Эту карту играют во время обсуждения" : "Эту карту играют во время голосования");
  if (!["reveal", "talk", "vote"].includes(g.phase)) throw fail("Особую карту сейчас сыграть нельзя");
  let target = null;
  if (need.target) {
    target = byId(g, body.target);
    if (!target || target.out || target === p) throw fail("Выбери другого игрока в подвале");
  }
  const cat = need.fixed || body.cat;
  if (need.cat && !CATS.includes(cat)) throw fail("Выбери категорию");
  if ((need.vote || k === "immune" || k === "double") && g.per[g.round] - g.votesDone <= 0) throw fail("В этом раунде голосования нет — прибереги карту");
  switch (k) {
    case "immune":
      g.immune[p.id] = g.round;
      if (g.phase === "vote") for (const q of g.players) if (q.vote === p.id) q.vote = null;
      log(g, `${p.name} играет «${name}»: до конца раунда голосовать против этого игрока нельзя.`);
      break;
    case "double":
      g.double[p.id] = g.round;
      log(g, `${p.name} играет «${name}»: в этом раунде этот голос считается за два.`);
      break;
    case "swap": {
      const mine = p.cards[cat];
      p.cards[cat] = target.cards[cat];
      target.cards[cat] = mine;
      p.cards[cat].open = true;
      target.cards[cat].open = true;
      log(g, `${p.name} и ${target.name} меняются картами «${CAT_NAMES[cat]}». Теперь ${p.name}: ${p.cards[cat].t}. ${target.name}: ${target.cards[cat].t}.`);
      break;
    }
    case "expose": {
      const cats = closedCats(target);
      if (!cats.length) throw fail("У этого игрока всё уже открыто");
      const c = cats[rand(cats.length)];
      target.cards[c].open = true;
      log(g, `${p.name} достаёт компромат на игрока ${target.name}: «${CAT_NAMES[c]}» — ${target.cards[c].t}.`);
      break;
    }
    case "peek": {
      if (target.cards[cat].open) throw fail("Эта карта и так открыта");
      p.known[target.id] = [...new Set([...(p.known[target.id] || []), cat])];
      log(g, `${p.name} тайком заглядывает в досье игрока ${target.name}.`);
      break;
    }
    case "reroll":
    case "vaccine":
    case "retrain":
    case "therapy":
    case "flea":
    case "newhobby":
    case "legend":
    case "papers": {
      const old = p.cards[cat].t;
      p.cards[cat] = draw(g, cat, p);
      p.cards[cat].open = true;
      log(g, `${p.name} играет «${name}»: «${CAT_NAMES[cat]}» было «${old}», стало «${p.cards[cat].t}».`);
      break;
    }
    case "census":
    case "customs":
    case "medcheck":
    case "fears":
    case "secrets": {
      for (const q of alive(g)) q.cards[cat].open = true;
      log(g, k === "census" ? `${p.name} объявляет перекличку: все открывают «${CAT_NAMES[cat]}».` : `${p.name} играет «${name}»: все открывают «${CAT_NAMES[cat]}».`);
      break;
    }
    case "cot": {
      const inProg = g.phase === "vote" ? 1 : 0;
      let done = false;
      for (let r = ROUNDS; r >= g.round && !done; r--) {
        const avail = r === g.round ? g.per[r] - g.votesDone - inProg : g.per[r];
        if (avail > 0) {
          g.per[r]--;
          done = true;
        }
      }
      if (!done) throw fail("Поздно — это голосование уже идёт и оно последнее");
      g.places++;
      log(g, `${p.name} играет «Раскладушку»: в подвале теперь ${g.places} ${plural(g.places, "место", "места", "мест")}.`);
      break;
    }
    // ----- Голосование -----
    case "megaphone":
      setFx(g, "mega", p.id);
      log(g, `${p.name} берёт «Мегафон»: в этом раунде этот голос считается за три.`);
      break;
    case "gag":
      setFx(g, "mute", target.id);
      log(g, `${p.name} играет «Кляп»: голос игрока ${target.name} в этом раунде не считается.`);
      break;
    case "shield":
      g.immune[target.id] = g.round;
      if (g.phase === "vote") for (const q of g.players) if (q.vote === target.id) q.vote = null;
      log(g, `${p.name} заступается за игрока ${target.name}: в этом раунде против него голосовать нельзя.`);
      break;
    case "confess":
      if (!closedCats(p).length) throw fail("У тебя и так всё открыто");
      openAll(p);
      g.immune[p.id] = g.round;
      if (g.phase === "vote") for (const q of g.players) if (q.vote === p.id) q.vote = null;
      log(g, `${p.name} играет «Чистосердечное»: открывает все свои карты, и в этом раунде против этого игрока голосовать нельзя.`);
      break;
    case "goat":
      setFx(g, "goat", target.id);
      log(g, `${p.name} пишет «Донос»: у игрока ${target.name} в этом голосовании на один голос против больше.`);
      break;
    case "alibi":
      setFx(g, "alibi", p.id);
      log(g, `${p.name} предъявляет «Алиби»: один голос против этого игрока не засчитается.`);
      break;
    case "recount":
      for (const q of g.players) q.vote = null;
      setPhase(g, "vote", VOTE_MS, now);
      log(g, `${p.name} требует «Пересчёт»: все голоса сброшены, голосуем заново.`);
      break;
    // ----- Обсуждение и время -----
    case "floor":
      if (g.speaker === p.id) throw fail("Ты и так сейчас говоришь");
      g.queue = (g.queue || []).filter((id) => id !== p.id);
      if (g.speaker) g.queue.unshift(g.speaker);
      g.speaker = p.id;
      setPhase(g, "talk", g.talkMs, now);
      log(g, `${p.name} берёт «Слово вне очереди».`);
      break;
    case "silence": {
      const speaking = g.speaker === target.id;
      if (!speaking && !(g.queue || []).includes(target.id)) throw fail("Этот игрок в этом раунде уже выступил");
      g.queue = g.queue.filter((id) => id !== target.id);
      log(g, `${p.name} объявляет «Тишину в зале»: ${target.name} в этом раунде остаётся без речи.`);
      p.special.used = true;
      if (speaking) nextSpeaker(g, now);
      return;
    }
    case "extend":
      if (!g.deadline) throw fail("Сейчас нет таймера");
      g.deadline += 30_000;
      log(g, `${p.name} просит «Регламент»: ещё 30 секунд.`);
      break;
    case "rush":
      if (!g.deadline) throw fail("Сейчас нет таймера");
      if (g.deadline - now <= 10_000) throw fail("Времени и так почти не осталось");
      g.deadline = now + 10_000;
      log(g, `${p.name} объявляет «Цейтнот»: этот этап закончится через 10 секунд.`);
      break;
    // ----- Тайны -----
    case "truth":
      if (target.cards[cat].open) throw fail("Эта карта и так открыта");
      target.cards[cat].open = true;
      log(g, `${p.name} даёт игроку ${target.name} «Сыворотку правды»: «${CAT_NAMES[cat]}» — ${target.cards[cat].t}.`);
      break;
    case "leak": {
      const cats = shuffle(closedCats(target)).slice(0, 2);
      if (!cats.length) throw fail("У этого игрока всё уже открыто");
      for (const c of cats) target.cards[c].open = true;
      log(g, `${p.name} устраивает «Утечку»: у игрока ${target.name} открывается ${cats.map((c) => `«${CAT_NAMES[c]}» — ${target.cards[c].t}`).join(", ")}.`);
      break;
    }
    case "roulette": {
      const pool = alive(g).filter((q) => q !== p && closedCats(q).length);
      if (!pool.length) throw fail("У всех уже всё открыто");
      const q = pool[rand(pool.length)];
      const cats = closedCats(q);
      const c = cats[rand(cats.length)];
      q.cards[c].open = true;
      log(g, `${p.name} крутит «Рулетку»: выпал игрок ${q.name} — «${CAT_NAMES[c]}»: ${q.cards[c].t}.`);
      break;
    }
    case "dossier": {
      const cats = closedCats(target);
      if (!cats.length) throw fail("У этого игрока всё уже открыто");
      p.known[target.id] = [...new Set([...(p.known[target.id] || []), ...cats])];
      log(g, `${p.name} достаёт «Полное досье» на игрока ${target.name}.`);
      break;
    }
    case "recon":
      for (const q of alive(g)) if (q !== p && !q.cards[cat].open) p.known[q.id] = [...new Set([...(p.known[q.id] || []), cat])];
      log(g, `${p.name} проводит «Разведку»: тайком узнаёт у всех «${CAT_NAMES[cat]}».`);
      break;
    case "spy":
      p.spied = [...new Set([...(p.spied || []), target.id])];
      log(g, `${p.name} — «Шпион»: тайком узнаёт особую карту игрока ${target.name}.`);
      break;
    // ----- Свои и чужие карты -----
    case "forget":
    case "eraser": {
      const owner = k === "forget" ? p : target;
      if (NO_HIDE.includes(cat) || !owner.cards[cat].open) throw fail("Закрыть можно только открытую карту, кроме профессии и биологии");
      owner.cards[cat].open = false;
      log(g, k === "forget" ? `${p.name} играет «Забывчивость»: карта «${CAT_NAMES[cat]}» снова закрыта.` : `${p.name} берёт «Ластик»: у игрока ${target.name} карта «${CAT_NAMES[cat]}» снова закрыта.`);
      break;
    }
    case "copy": {
      const src = target.cards[cat];
      if (!src.open) throw fail("Скопировать можно только открытую карту");
      p.cards[cat] = { ...src, tags: [...(src.tags || [])], open: true };
      log(g, `${p.name} — «Подражатель»: теперь «${CAT_NAMES[cat]}» как у игрока ${target.name}: ${src.t}.`);
      break;
    }
    case "jinx":
    case "sabotage":
    case "rumor":
    case "hex": {
      const old = target.cards[cat];
      target.cards[cat] = draw(g, cat, target);
      target.cards[cat].open = true;
      forgetPeeks(g, cat, [target.id]);
      log(g, `${p.name} играет «${name}» на игрока ${target.name}: «${CAT_NAMES[cat]}» ${old.open ? `было «${old.t}», ` : ""}теперь «${target.cards[cat].t}».`);
      break;
    }
    case "blindswap": {
      const mine = p.cards[cat];
      const theirs = target.cards[cat];
      const [mo, to] = [mine.open, theirs.open];
      p.cards[cat] = theirs;
      target.cards[cat] = mine;
      theirs.open = mo;
      mine.open = to;
      forgetPeeks(g, cat, [p.id, target.id]);
      log(g, `${p.name} и ${target.name} втёмную меняются картами «${CAT_NAMES[cat]}» — «Кот в мешке».`);
      break;
    }
    case "rotate":
    case "reshuffle": {
      const ring = alive(g);
      const cards = ring.map((q) => q.cards[cat]);
      const opens = cards.map((c) => c.open);
      const moved = k === "rotate" ? [cards[cards.length - 1], ...cards.slice(0, -1)] : shuffle([...cards]);
      ring.forEach((q, i) => {
        q.cards[cat] = moved[i];
        moved[i].open = opens[i];
      });
      forgetPeeks(g, cat);
      log(g, k === "rotate" ? `${p.name} запускает «Круговорот»: все передают карту «${CAT_NAMES[cat]}» следующему.` : `${p.name} устраивает «Перетасовку»: карты «${CAT_NAMES[cat]}» перемешаны между всеми в подвале.`);
      break;
    }
    // ----- Подвал и особые карты -----
    case "tight":
      if (g.places <= 1) throw fail("Теснее уже некуда");
      g.places--;
      g.per[ROUNDS]++;
      log(g, `${p.name} играет «Теснота»: в подвале теперь ${g.places} ${plural(g.places, "место", "места", "мест")} — в последнем раунде изгоняют на одного больше.`);
      break;
    case "amnesty": {
      if (g.phase === "vote") throw fail("Во время голосования амнистию не объявляют");
      const back = [...g.finished].reverse().map((id) => byId(g, id)).find((q) => q?.out);
      if (!back) throw fail("Ещё никого не изгнали");
      back.out = false;
      back.outRound = null;
      back.revealed = true;
      back.ready = false;
      back.vote = null;
      g.finished = g.finished.filter((id) => id !== back.id);
      g.per[ROUNDS]++;
      log(g, `${p.name} объявляет «Амнистию»: ${back.name} возвращается в подвал! В последнем раунде изгоняют на одного больше.`);
      break;
    }
    case "pickpocket":
      if (target.special.used) throw fail("У этого игрока особая карта уже сыграна");
      p.special = { k: target.special.k, used: false };
      target.special.used = true;
      target.special.stolen = true;
      log(g, `${p.name} — «Карманник»: вытаскивает у игрока ${target.name} особую карту.`);
      return;
    case "lucky": {
      const pool = Object.keys(SPECIALS).filter((x) => x !== k);
      p.special = { k: pool[rand(pool.length)], used: false };
      log(g, `${p.name} тянет «Счастливый билет» и получает новую особую карту.`);
      return;
    }
    default:
      throw fail("Неизвестная особая карта");
  }
  p.special.used = true;
}

// ---------- Боты и таймеры ----------
function botReveal(g, p, now) {
  const cats = closedCats(p);
  if (!cats.length) return (p.revealed = true);
  // Бот охотнее показывает полезное, но не всегда.
  cats.sort((a, b) => p.cards[b].v - p.cards[a].v + (Math.random() - 0.5) * 2.5);
  act(g, p.id, "reveal", { cat: cats[0] }, now);
}
function botVote(g, p, now) {
  const opts = alive(g).filter((q) => canBeVoted(g, p.id, q.id));
  if (!opts.length) return;
  const worth = (q) => CATS.reduce((s, c) => s + (q.cards[c].open ? q.cards[c].v : 0.2), 0) + Math.random() * 2.5;
  opts.sort((a, b) => worth(a) - worth(b));
  act(g, p.id, "vote", { target: opts[0].id }, now);
}
function botsPending(g) {
  return alive(g).filter((p) => p.bot && ((g.phase === "reveal" && !p.revealed) || (g.phase === "vote" && !p.vote)));
}
export function nextWake(g) {
  if (g.phase === "over") return null;
  let t = g.deadline ?? Infinity;
  if (botsPending(g).length || (g.phase === "talk" && (alive(g).every((p) => p.bot) || byId(g, g.speaker)?.bot))) t = Math.min(t, g.phaseAt + BOT_DELAY);
  return t === Infinity ? null : t;
}
// Выполняет всё, что «созрело» к моменту now. Возвращает true, если что-то изменилось.
export function tick(g, now = Date.now()) {
  if (g.phase === "over") return false;
  let changed = false;
  for (let guard = 0; guard < 20 && g.phase !== "over"; guard++) {
    const phase = g.phase;
    const n = g.n;
    if (now >= g.phaseAt + BOT_DELAY) {
      for (const p of botsPending(g)) {
        if (g.phase !== phase) break;
        if (phase === "reveal") botReveal(g, p, now);
        else if (phase === "vote") botVote(g, p, now);
      }
      // Если в подвале остались одни боты — обсуждать им нечего.
      if (g.phase === "talk" && phase === "talk" && alive(g).every((p) => p.bot)) endTalk(g, now);
      // Говорящий вышел из игры (его место занял бот) — слово следующему.
      else if (g.phase === "talk" && phase === "talk" && byId(g, g.speaker)?.bot) nextSpeaker(g, now);
    }
    if (g.phase === phase && g.deadline != null && now >= g.deadline) {
      if (phase === "reveal") endReveal(g, now);
      else if (phase === "talk") nextSpeaker(g, now);
      else if (phase === "vote") endVote(g, now);
      else if (phase === "result") endResult(g, now);
    }
    if (g.phase === phase && g.n === n) break;
    changed = true;
  }
  return changed;
}

// ---------- Что видит игрок ----------
export function view(g, pid) {
  const me = byId(g, pid);
  const over = g.phase === "over";
  return {
    phase: g.phase,
    round: g.round,
    rounds: g.rounds,
    per: g.per,
    votesDone: g.votesDone,
    left: remaining(g),
    places: g.places,
    cat: g.cat,
    years: g.years,
    features: over ? g.features : g.features.slice(0, g.round),
    phaseAt: g.phaseAt,
    deadline: g.deadline,
    talkMs: g.talkMs,
    speaker: g.speaker || null,
    queue: g.queue || [],
    only: g.only,
    result: g.result,
    epilogue: g.epilogue,
    winners: g.winners || null,
    finished: g.finished,
    log: g.log.slice(-80),
    n: g.n,
    myVote: me?.vote || null,
    players: g.players.map((q) => {
      const mine = q.id === pid;
      const known = me?.known[q.id] || [];
      const cards = {};
      for (const c of CATS) {
        const card = q.cards[c];
        if (card.open || mine || over) cards[c] = { t: card.t, open: card.open || over };
        else if (known.includes(c)) cards[c] = { t: card.t, open: false, peek: true };
        else cards[c] = { open: false };
      }
      return {
        id: q.id,
        name: q.name,
        color: q.color,
        bot: q.bot,
        out: q.out,
        outRound: q.outRound,
        revealed: q.revealed,
        ready: q.ready,
        voted: !!q.vote,
        immune: g.immune[q.id] === g.round,
        double: g.double[q.id] === g.round,
        cards,
        muted: fx(g, "mute", q.id),
        special: mine || q.special.used || over || me?.spied?.includes(q.id) ? { k: q.special.k, used: q.special.used, stolen: !!q.special.stolen } : null,
      };
    }),
  };
}
