// Чистая игровая логика «Испорченный телефон» (Gartic Phone).
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 12;

export const AVATARS = ["🦊", "🐱", "🐸", "🐼", "🦁", "🐨", "🐙", "🦄", "🐧", "🦉", "🐝", "🦖"];
export const COLORS = [
  "#e5483a", "#2f80ed", "#f2b51b", "#27ae60", "#8e5bd6", "#16a085",
  "#eb4d91", "#f07c24", "#00a8cc", "#6c7a89", "#a3683b", "#455a64",
];

export const TIME_OPTIONS = [
  { s: 45, label: "45 сек (быстро)" },
  { s: 60, label: "60 сек (норма)" },
  { s: 90, label: "90 сек (комфорт)" },
  { s: 0, label: "Без таймера" },
];

export const RANDOM_PROMPTS = [
  "Кот в скафандре ворует сосиску с МКС",
  "Бабушка на скейтборде обгоняет автобус",
  "Инопланетянин пытается оплатить шаурму картой",
  "Медведь играет на балалайке в метро",
  "Голубь в костюме босса проводит совещание",
  "Пингвин в солнечных очках жарит шашлык",
  "Динозавр не может дотянуться до телефона",
  "Робот-пылесос объявил независимость",
  "Собака притворяется врачом в поликлинике",
  "Енот моет ноутбук в тазике",
  "Рыцарь застрял в дверях супермаркета",
  "Снеговик греется у костра летом",
  "Осьминог играет на четырёх гитарах сразу",
  "Лягушка в короне заказывает пиццу",
  "Дед Мороз застрял в лифте с подарками",
  "Утка сдаёт экзамен по вождению",
  "Хомяк поднимает штангу в спортзале",
  "Привидение боится темноты и спит со светом",
  "Панда упала с ветки прямо в торт",
  "Акула в галстуке читает новости по ТВ",
];

export function randomPrompt() {
  return RANDOM_PROMPTS[Math.floor(Math.random() * RANDOM_PROMPTS.length)];
}

export function cleanText(s, max = 90) {
  return String(s ?? "")
    .replace(/[\u0000-\u001f\u007f<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function validImage(dataUrl) {
  if (typeof dataUrl !== "string") return false;
  if (dataUrl.length > 75_000) return false;
  return /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(dataUrl);
}

// Для шага r (0..rounds-1) и индекса игрока i: чей альбом он сейчас заполняет?
export function ownerIndex(playerIdx, roundIdx, n) {
  return (playerIdx - roundIdx + n * 4) % n;
}

export function newGame(seats, opts = {}, now = Date.now()) {
  const n = seats.length;
  const order = seats.map((s) => s.id);
  const drawSec = Number.isInteger(opts.drawSec) ? opts.drawSec : 60;
  const rounds = n; // каждый игрок пройдёт всю цепочку: 0=текст, 1=рис, 2=текст...
  const albums = order.map((id) => ({
    ownerId: id,
    steps: [], // { round, kind: "text"|"draw", by, value, reactions: { [emoji]: [playerId] } }
  }));

  const deadline = drawSec > 0 ? now + drawSec * 1000 : 0;
  return {
    phase: "play", // play | reveal | over
    round: 0,
    rounds,
    kind: "text", // round 0 always text; even -> text, odd -> draw
    drawSec,
    order,
    albums,
    submitted: {}, // playerId -> true for current round
    phaseAt: now,
    deadline,
    showAlbum: 0,
    showStep: 0,
    players: seats.map((s) => ({ id: s.id, name: s.name, avatar: s.avatar })),
  };
}

function finalizeRound(G, now) {
  const n = G.order.length;
  for (let i = 0; i < n; i++) {
    const pid = G.order[i];
    const albIdx = ownerIndex(i, G.round, n);
    const alb = G.albums[albIdx];
    const already = alb.steps.some((st) => st.round === G.round);
    if (!already) {
      alb.steps.push({
        round: G.round,
        kind: G.kind,
        by: pid,
        value: G.kind === "text" ? randomPrompt() : "",
        auto: true,
        reactions: {},
      });
    }
  }
  if (G.round + 1 >= G.rounds) {
    G.phase = "reveal";
    G.showAlbum = 0;
    G.showStep = 0;
    G.deadline = 0;
    G.submitted = {};
    return true;
  }
  G.round += 1;
  G.kind = G.round % 2 === 0 ? "text" : "draw";
  G.submitted = {};
  G.phaseAt = now;
  const sec = G.drawSec > 0 ? (G.kind === "text" ? Math.max(30, Math.round(G.drawSec * 0.75)) : G.drawSec) : 0;
  G.deadline = sec > 0 ? now + sec * 1000 : 0;
  return true;
}

export function tick(G, now = Date.now()) {
  if (!G || G.phase !== "play") return false;
  if (G.deadline && now >= G.deadline) {
    return finalizeRound(G, now);
  }
  return false;
}

export function act(G, playerId, action, payload = {}, hostId = null, now = Date.now()) {
  if (!G) throw Object.assign(Error("Игра не начата"), { user: true });
  const idx = G.order.indexOf(playerId);
  if (idx < 0) throw Object.assign(Error("Вы не участвуете в этой игре"), { user: true });

  if (action === "submit") {
    if (G.phase !== "play") throw Object.assign(Error("Этап уже завершён"), { user: true });
    const albIdx = ownerIndex(idx, G.round, G.order.length);
    const alb = G.albums[albIdx];
    if (G.kind === "text") {
      const txt = cleanText(payload.text, 90);
      if (!txt) throw Object.assign(Error("Напишите фразу!"), { user: true });
      const prev = alb.steps.find((s) => s.round === G.round);
      if (prev) prev.value = txt;
      else alb.steps.push({ round: G.round, kind: "text", by: playerId, value: txt, reactions: {} });
    } else {
      if (!validImage(payload.image)) throw Object.assign(Error("Некорректный рисунок"), { user: true });
      const prev = alb.steps.find((s) => s.round === G.round);
      if (prev) prev.value = payload.image;
      else alb.steps.push({ round: G.round, kind: "draw", by: playerId, value: payload.image, reactions: {} });
    }
    G.submitted[playerId] = true;
    const allDone = G.order.every((id) => G.submitted[id]);
    if (allDone) finalizeRound(G, now);
    return true;
  }

  if (action === "unsubmit") {
    if (G.phase !== "play") return false;
    delete G.submitted[playerId];
    return true;
  }

  if (action === "hostNext") {
    if (playerId !== hostId) throw Object.assign(Error("Только хозяин может переключать этап"), { user: true });
    if (G.phase === "play") return finalizeRound(G, now);
    if (G.phase === "reveal") {
      const curAlb = G.albums[G.showAlbum];
      if (curAlb && G.showStep + 1 < curAlb.steps.length) {
        G.showStep += 1;
      } else if (G.showAlbum + 1 < G.albums.length) {
        G.showAlbum += 1;
        G.showStep = 0;
      } else {
        G.phase = "over";
      }
      return true;
    }
    return false;
  }

  if (action === "selectAlbum") {
    if (playerId !== hostId && G.phase !== "over") throw Object.assign(Error("Переключать может только хозяин"), { user: true });
    const a = Number(payload.album);
    if (!Number.isInteger(a) || a < 0 || a >= G.albums.length) return false;
    G.showAlbum = a;
    G.showStep = G.albums[a].steps.length - 1;
    return true;
  }

  if (action === "react") {
    if (G.phase !== "reveal" && G.phase !== "over") return false;
    const a = Number(payload.album);
    const s = Number(payload.step);
    const emoji = String(payload.emoji || "");
    if (!["😂", "🔥", "💀", "❤️"].includes(emoji)) return false;
    const step = G.albums[a]?.steps?.[s];
    if (!step) return false;
    step.reactions ||= {};
    step.reactions[emoji] ||= [];
    const arr = step.reactions[emoji];
    const pos = arr.indexOf(playerId);
    if (pos >= 0) arr.splice(pos, 1);
    else arr.push(playerId);
    return true;
  }

  throw Object.assign(Error("Неизвестное действие"), { user: true });
}

export function view(G, playerId) {
  if (!G) return null;
  const idx = G.order.indexOf(playerId);
  const doneCount = G.order.filter((id) => G.submitted[id]).length;
  if (G.phase === "play") {
    let prompt = null;
    if (idx >= 0 && G.round > 0) {
      const albIdx = ownerIndex(idx, G.round, G.order.length);
      const prev = G.albums[albIdx]?.steps?.find((s) => s.round === G.round - 1);
      if (prev) prompt = { kind: prev.kind, value: prev.value, by: prev.by };
    }
    return {
      phase: "play",
      round: G.round,
      rounds: G.rounds,
      kind: G.kind,
      drawSec: G.drawSec,
      phaseAt: G.phaseAt,
      deadline: G.deadline,
      doneCount,
      total: G.order.length,
      submitted: { ...G.submitted },
      prompt,
      players: G.players,
    };
  }
  return {
    phase: G.phase,
    round: G.round,
    rounds: G.rounds,
    showAlbum: G.showAlbum,
    showStep: G.showStep,
    albums: G.albums,
    players: G.players,
  };
}
