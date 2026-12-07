// Правила: как из состояния игры получить счётчики достижений.
// Игры ничего не знают про достижения — на каждой перерисовке они просто сообщают платформе,
// что видит игрок:
//   window.dispatchEvent(new CustomEvent("lc:game", { detail: { game, key, you, view } }));
// key — какой это стол (код комнаты или "practice"), you — id игрока, view — то, что он видит.
//
// Каждое правило получает (view, you, mem, out):
//   mem — память этого стола (переживает перезагрузку страницы),
//   out.add(stat, n) / out.max(stat, value) — изменения счётчиков (имена без префикса игры).
// Журнал событий разбирается функцией fresh(): она отдаёт только новые записи
// и понимает, когда за тем же столом началась новая партия.

const hash = (s) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};

// Новые записи журнала. idOf/textOf достают из записи номер и текст.
// mem.lastId/mem.lastSig — последняя обработанная запись.
export function fresh(mem, log, idOf, textOf) {
  if (!Array.isArray(log) || !log.length) return [];
  const items = log.map((e) => ({ id: Number(idOf(e)), text: String(textOf(e) ?? ""), e })).filter((x) => Number.isFinite(x.id));
  if (!items.length) return [];
  items.sort((x, y) => x.id - y.id);
  const last = items[items.length - 1];
  let start = 0;
  if (mem.lastId != null) {
    const at = items.findIndex((x) => x.id === mem.lastId);
    if (at >= 0) start = hash(items[at].text) === mem.lastSig ? at + 1 : 0; // та же запись — дальше только новое; другая — новая партия
    else if (last.id < mem.lastId) start = 0; // номера пошли заново — новая партия
    else start = Math.max(0, items.findIndex((x) => x.id > mem.lastId)); // часть журнала пропустили — всё, что новее
  }
  const out = items.slice(start);
  mem.lastId = last.id;
  mem.lastSig = hash(last.text);
  return out;
}

const nameOf = (view, you) => view?.players?.find((p) => p.id === you)?.name || null;

// ---------- FLIP'ОПОПИЯ ----------
function flip(view, you, mem, out) {
  const me = nameOf(view, you);
  if (!me) return;
  for (const { text: t } of fresh(mem, view.log, (e) => e.id, (e) => e.text)) {
    if (t.startsWith(me + " кладёт ")) {
      const count = Number(/^ кладёт (\d+)× /.exec(t.slice(me.length))?.[1]) || 1;
      if (count >= 2) out.add("double");
      if (count >= 3) out.add("triple");
      mem.mine = true;
    } else if (t.includes(" кладёт ")) mem.mine = false;
    if (t.startsWith("Всё переворачивается!") && mem.mine) out.add("flips");
    if (t.startsWith("Штраф копится: +") && mem.mine) out.max("snow", Number(/\+(\d+)/.exec(t)?.[1]) || 0);
    if (t.endsWith(`— ${me} ловит: +2 карты`)) out.add("catch");
    if (t.startsWith(me + " не сказали «Последняя!»")) out.add("caught");
    if (t.startsWith(me + " выигрывает раунд")) {
      out.add("rounds");
      const pts = Number(/\(\+(\d+)\)/.exec(t)?.[1] || /получает (\d+) очк/.exec(t)?.[1]) || 0;
      out.max("big", pts);
    }
    if (t.includes(" и весь матч")) {
      out.add("played");
      out.max("crowd", view.players.length);
      if (t.startsWith(me + " выигрывает")) {
        out.add("won");
        if (view.players.every((p) => p.id === you || !p.score)) out.add("dry");
      }
    }
  }
}

// ---------- Распиздяй ----------
function rasp(view, you, mem, out) {
  const me = nameOf(view, you);
  if (!me) return;
  for (const { text: t } of fresh(mem, view.log, (e) => e.id, (e) => e.text)) {
    if (t.startsWith(me + " выходит из игры — ")) {
      out.add("safe");
      if (t.endsWith(" 1-е место")) {
        out.add("won");
        if (view.mode === "hard") out.add("wonHard");
        if (view.players.length >= 6) out.add("wonSix");
      }
    }
    if (t.endsWith(" — Распиздяй!") || t.startsWith("Партия встала")) {
      out.add("played");
      if (t === me + " — Распиздяй!" || t.endsWith("Распиздяй: " + me)) out.add("loser");
    }
    if (t.startsWith(me + " замечает косяк")) out.add("accuse");
    if (t.startsWith(me + " → ") && t.includes("обвинение мимо")) out.add("falseAccuse");
    if (t.startsWith(me + " закрывает круг")) out.add("close");
    if (t.startsWith(me + " бьёт ") || (t.startsWith(me + " кладёт ") && !t.includes("стопку"))) out.add("beat");
    if (t.startsWith(me + " не бьёт и забирает")) out.add("take");
  }
}

// ---------- Носок судьбы (путь игры — babah) ----------
const SOCK_ADULT = ["Проснулся не один", "Утренняя бодрость", "Душ вдвоём", "Чужие трусы", "Свидание вслепую", "Порвался", "Мама зашла не вовремя", "Соседи стучат в стену"];
function babah(view, you, mem, out) {
  const me = nameOf(view, you);
  if (!me) return;
  for (const { text: t } of fresh(mem, view.log, (e) => e.id, (e) => e.text)) {
    if (t.startsWith("Раздача:")) {
      mem.first = false;
      mem.keysAt = null;
    }
    if (t === `${me} уходит на пару — карт больше нет! Первым! 🎓`) mem.first = true;
    if (t === `${me} возвращается в общагу за ключами!`) mem.first = false;
    if (t.startsWith(me + " играет «")) {
      const card = /«(.+?)»/.exec(t)?.[1];
      if (card === "Не моё!") out.add("dump");
      if (SOCK_ADULT.includes(card)) out.add("adult");
    }
    if (t.includes(" играет «Ты забыл ключи!» → ")) mem.keysAt = t.startsWith(me + " играет ") ? t.split(" → ")[1] : null;
    if (mem.keysAt && t === `${mem.keysAt} возвращается в общагу за ключами!`) {
      out.add("keys");
      mem.keysAt = null;
    }
    if (t.startsWith(me + " отстирывает Дырявый носок")) out.add("wash");
    if (t.startsWith(me + ": «Отмазка!»")) out.add("nope");
    if (t === `${me} роняет Дырявый носок — позор и проигрыш!`) out.add("drop");
    if (t.startsWith("Партия окончена. Проиграл ")) {
      out.add("played");
      if (t === `Партия окончена. Проиграл ${me} 🧦`) out.add("lost");
      else out.add("safe");
      if (view.winner != null ? view.winner === you : mem.first) {
        out.add("won");
        if (view.players.length >= 5) out.add("wonBig");
      }
      mem.first = false;
    }
  }
}

// ---------- ПОДВАЛ ----------
function podval(view, you, mem, out) {
  const meP = view?.players?.find((p) => p.id === you);
  if (!meP) return;
  const me = meP.name;
  for (const { text: t } of fresh(mem, view.log, (e) => e.n, (e) => e.t)) {
    if (t === `Подвал покидает ${me}` || t.startsWith(`Подвал покидает ${me} (`) || t === `Жребий: подвал покидает ${me}.`) {
      out.add("out");
      if (t.startsWith("Жребий")) out.add("lot");
      if (view.round === 1) out.add("firstOut");
    }
    if (t.startsWith(me + " играет «") || t.startsWith(me + " достаёт компромат") || t.startsWith(me + " тайком заглядывает") || t.startsWith(me + " объявляет перекличку") || t.startsWith(me + " и ")) out.add("special");
    if (t.startsWith(me + " достаёт компромат")) out.add("expose");
    if (t.startsWith("Подвал продержался") || t.startsWith("Подвал не пережил")) {
      const survived = t.startsWith("Подвал продержался");
      out.add("played");
      out.max("crowd", view.players.length);
      if (view.winners?.includes(you)) out.add("won");
      if (!meP.out) {
        out.add("inside");
        if (survived) out.add("ark");
      } else if (!survived) out.add("revenge");
    }
  }
}

// ---------- Мафия ----------
const ROLE_STAT = { don: "wonDon", citizen: "wonCitizen", sheriff: "wonSheriff", doctor: "wonDoctor", beauty: "wonBeauty", maniac: "wonManiac" };
const TEAM = { don: "mafia", mafia: "mafia", maniac: "maniac" };
function mafia(view, you, mem, out) {
  if (!you || !view?.you) return;
  for (const { e } of fresh(mem, view.chat, (e) => e.id, (e) => e.text)) {
    if (!e.system && e.from === you) out.add("chat");
    if (e.system && String(e.text).startsWith("Финал!")) {
      const role = view.you.role;
      const meP = view.players.find((p) => p.id === you);
      out.add("played");
      if (meP && meP.eliminatedDay === 1 && meP.eliminatedBy) out.add("firstNight");
      if (role && view.winner && (TEAM[role] || "town") === view.winner) {
        out.add("won");
        if (role === "don" || role === "mafia") out.add("wonMafia");
        if (ROLE_STAT[role]) out.add(ROLE_STAT[role]);
        if (meP?.alive) out.add("wonAlive");
      }
    }
  }
}

// ---------- Слопопопия ----------
let board = null;
const loadBoard = () =>
  (board ||= import("/monopoly/game.mjs").then((m) => m.board).catch(() => []));

async function monopoly(view, you, mem, out) {
  if (!you || !view?.players || view.phase === "lobby") return;
  const me = view.players.find((p) => p.id === you);
  if (!me) return;
  // У записей журнала Слопопопии нет номеров — номером служит время записи (+ хвост от текста,
  // чтобы записи одной миллисекунды различались).
  const entries = (view.log || []).filter((e) => e?.time).map((e) => ({ id: e.time * 1000 + (parseInt(hash(String(e.text)), 36) % 1000), e }));
  for (const {
    e: { e },
  } of fresh(mem, entries, (x) => x.id, (x) => x.e.text)) {
    const mine = e.mentions?.[0]?.id === you;
    const t = String(e.text || "");
    if (mine && t.endsWith(" отправляется в тюрьму.")) out.add("jail");
    if (mine && t.includes(" выигрывает торги за ")) out.add("auction");
    if (mine && t.includes(" выигрывает в апгрейдере")) out.add("upgrader");
    if (mine && t.endsWith(" выбывает из игры.")) out.add("bankrupt");
    if (t.endsWith(" выигрывает партию!")) {
      out.add("played");
      if (mine) out.add("won");
    }
  }
  if (me.out) return;
  out.max("cash", Math.floor(Number(me.balance) || 0));
  const owned = Object.entries(view.owned || {}).filter(([, id]) => id === you).map(([i]) => Number(i));
  out.max("props", owned.length);
  if (owned.some((i) => view.levels?.[i] >= 5)) out.max("hotel", 1);
  const b = await loadBoard();
  if (b.length) {
    const groups = new Set();
    for (const i of owned) {
      const tile = b[i];
      if (tile?.kind === "street" && b.every((x, j) => x.kind !== "street" || x.group !== tile.group || view.owned[j] === you)) groups.add(tile.group);
    }
    out.max("sets", groups.size);
  }
}

// ---------- Объяснялово ----------
// Игра шлёт в view.ev короткие события: w — слово угадано, s — пропуск, t — конец хода, o — финиш.
const OB_METHOD = { draw: "drawn", gest: "shown", emoji: "emoji", three: "three" };
function obyasnyalovo(view, you, mem, out) {
  const meP = view?.players?.find((p) => p.id === you);
  if (!meP) return;
  for (const { e } of fresh(mem, view.ev, (e) => e.n, (e) => JSON.stringify(e))) {
    if (e.k === "w") {
      if (e.by === you) out.add("guessed");
      if (e.ex === you) {
        out.add("explained");
        if (OB_METHOD[e.m]) out.add(OB_METHOD[e.m]);
      }
    }
    if (e.k === "s" && e.ex === you) out.add("skip");
    if (e.k === "t" && e.ex === you) out.max("streak", Number(e.got) || 0);
    if (e.k === "o") {
      out.add("played");
      if (e.win === meP.side) out.add("won");
    }
  }
}

export const RULES = { flip, rasp, babah, podval, mafia, monopoly, obyasnyalovo };
