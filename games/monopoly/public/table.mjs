import { createClub } from "./club.mjs";
import { presentBankAward } from "./bank-award.mjs";
import { mountStreetUpgrader } from "./street-upgrader.mjs";
import {
  createLab,
  playLab,
  undoLab,
  labPanel,
  labSeatSelect,
} from "./mechanics-lab.mjs";
import { visitPanel, cleaningWallet, placeVisitMenu, slipperNotice } from "./table-visits.mjs";
import { refreshCashBook } from "./cash-book.mjs";
import { bindFinalCharts } from "./final-charts.mjs";
import {
  board,
  boardCoordinates,
  colors,
  hues,
  tokenNames,
  tokenOf,
  colorOf,
  appearanceTaken,
  portraitPath,
  practiceSetup,
  tokenIcons,
  player,
  newGame,
  migrateCleaning,
  incomingOffer,
  activeTrade,
  canStartTrade,
  hasEndAction,
  turnEndsAt,
  advanceFinishedTurn,
  act,
  botMove,
  money,
  rent,
  redemptionValue,
  visitRent,
  bailCost,
  jailRemaining,
  mortgageTurns,
  mortgageTerm,
  mortgageLabel,
  shakeTicket,
  apologyCost,
  estateActions,
  groupsBuiltThisTurn,
  buildLimitMessage,
  buildCost,
  timeoutSalePlan,
} from "./game.mjs";
import { playerLabel } from "./player-identity.mjs";
import {
  capitalGraphic,
  capitalTotal,
  chanceGraphic,
} from "./capital-graphics.mjs";
import { tableForecast, forecastDetails } from "./forecast.mjs";
import { matchFigures, resultsView } from "./match-results.mjs";
import { createPropertyReport, reportShell } from "./property-report.mjs";
import { portfolioDetails, portfolioValue } from "./portfolio.mjs";
import { constructionPreview } from "./construction-preview.mjs";
import { auctionCard } from "./auction-card.mjs";
import { tableSound, warmSounds, playTurnChime } from "./table-audio.mjs";
import { createTurnNotice } from "./turn-notice.mjs";
import { icon, piece } from "./icons.mjs";
import { createStage, cardResult } from "./turn-motion.mjs";
import { liftCard } from "./physical-cards.mjs";
import {
  tableSocial,
  assetPreview,
  holdings,
  logRow,
} from "./table-social.mjs";
import { confirmEstate, financeCard, paymentBody, quickEstatePanel } from "./table-finance.mjs";
import { createMoneyFeedback } from "./money-feedback.mjs";
import { picker, selection, updatePicker, recolor } from "./appearance.mjs";
import { streetPhotos } from "./street-photos.mjs";
let syncStreetUpgrader, showMoney,
  social,
  seenBill = "",
  billView = "";
let stage,
  movement = null;
const portrait = (p) =>
  '<img class="miniature-portrait" src="' +
  portraitPath(tokenOf(p), colorOf(p)) +
  '" alt="">';
const $ = (s) => document.querySelector(s);
const escape = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const urlParams = new URLSearchParams(location.search);
let lab =
  urlParams.has("lab") && !urlParams.has("room")
    ? createLab(urlParams.get("lab"), urlParams.get("mark"))
    : null;
let labEpoch = 0;
const returnCode = urlParams.get("back") || "";
const returnUrl = /^[A-Z2-9]{8}$/.test(returnCode)
  ? "?room=" + encodeURIComponent(returnCode)
  : location.pathname;
const labUrl = () =>
  "?lab=rent" + (room ? "&back=" + encodeURIComponent(room) : "");
const read = (k) => {
  try {
    return JSON.parse(
      lab
        ? sessionStorage.getItem("msc:lab:" + k)
        : localStorage.getItem("msc:" + k),
    );
  } catch {
    return null;
  }
};
const save = (k, v) => {
  try {
    if (lab) sessionStorage.setItem("msc:lab:" + k, JSON.stringify(v));
    else localStorage.setItem("msc:" + k, JSON.stringify(v));
  } catch {}
};
const uid = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
const displayName = () => read("name") || "";
let room = new URL(location.href).searchParams.get("room")?.toUpperCase() || "",
  key = room ? read("key:" + room) : null,
  revision = 0;
let timeoutApproval = null;
let placing = false,
  seenAuction = "",
  auctionSession = "",
  closedAuction = "",
  auctionTurn = "",
  auctionView = "";
let boardZoom = false,
  busy = false,
  botTimer,
  endTimer,
  pollTimer,
  loading = !!room,
  online = false,
  connected = true,
  retryInfo = null;
let g,
  you,
  selected = null,
  notifyTimer,
  lastFocus,
  modalKind = "";
let sounds = read("sound") !== false,
  audioContext;
const updateTurnNotice = createTurnNotice(isCurrent => {
  if (sounds) playTurnChime(getAudioContext(), () => sounds && isCurrent());
});
function getAudioContext() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try { return audioContext ??= new Audio(); } catch {}
}
function practice(fresh = false) {
  let data = !fresh && read("practice3");
  if (!data?.players?.length) {
    const ps = [
      player(displayName() || "Игрок", 0),
      player("София", 1, true),
      player("Макс", 2, true),
      player("Алиса", 3, true),
    ];
    data = newGame(ps, true);
    const look = read("appearance");
    if (look) {
      try {
        act(data, ps[0].id, "appearance", look);
      } catch {}
    }
  }
  g = data;
  migrateCleaning(g);
  if (g.players[0].name === "Вы" && !displayName()) g.players[0].name = "Игрок";
  you = g.players[0].id;
  save("practice3", g);
  stage?.reset();
  movement = null;
}
if (lab) {
  g = lab.g;
  you = lab.you;
} else practice();
const titleFor = (t) =>
  t.kind === "street"
    ? "Улица"
    : t.kind === "station"
      ? "Вокзал"
      : t.kind === "utility"
        ? "Предприятие"
        : "Игровая клетка";
const current = () => g.players[g.turn];
const self = () => g.players.find((p) => p.id === you);
const decRound = () => String(g.round).padStart(2, "0");
function tone(type) {
  if (!sounds) return;
  try {
    if (!getAudioContext()) return;
    audioContext.resume().catch(() => {});
    if (tableSound(audioContext, type, () => sounds)) return;
    if (type === "start-land" || type === "start-pass") {
      const notes = type === "start-land" ? [392, 494, 587, 784] : [392, 523];
      notes.forEach((hz, i) => {
        const osc = audioContext.createOscillator(),
          gain = audioContext.createGain(),
          t = audioContext.currentTime + i * 0.09;
        osc.frequency.value = hz;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.016, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.23);
        osc.connect(gain);
        gain.connect(audioContext.destination);
        osc.start(t);
        osc.stop(t + 0.24);
      });
      return;
    }
    if (type === "arrest") {
      clang(audioContext);
      return;
    }
    const tones = type === "step" ? [235] : [480, 680];
    tones.forEach((f, i) => {
      const osc = audioContext.createOscillator(),
        gain = audioContext.createGain(),
        t = audioContext.currentTime + i * 0.075;
      osc.type = type === "step" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.032, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      osc.connect(gain);
      gain.connect(audioContext.destination);
      osc.start(t);
      osc.stop(t + 0.09);
    });
  } catch {}
}
function clang(ctx) {
  const now = ctx.currentTime;
  for (const [freq, end, level] of [
    [95, 0.23, 0.12],
    [468, 0.33, 0.065],
    [739, 0.26, 0.042],
    [1414, 0.19, 0.031],
    [2183, 0.15, 0.022],
  ]) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.type = freq < 110 ? "triangle" : "sine";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.89, now + end);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(level, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + end);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + end);
  }
  const clip = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * 0.12),
      ctx.sampleRate,
    ),
    data = clip.getChannelData(0);
  for (let i = 0; i < data.length; i++)
    data[i] =
      (2 * Math.random() - 1) * Math.exp(-i / (0.024 * ctx.sampleRate)) * 0.1;
  const hit = ctx.createBufferSource();
  hit.buffer = clip;
  hit.connect(ctx.destination);
  hit.start(now);
}
function unlockSound() {
  if (!sounds) return;
  try {
    if (!getAudioContext()) return;
    audioContext.resume().catch(() => {});
    warmSounds(audioContext);
  } catch {}
}
document.addEventListener("pointerdown", unlockSound, {
  once: true,
  passive: true,
});
document.addEventListener("keydown", unlockSound, { once: true });
const button = (label, action, cls = "btn", ic = "", attrs = "") =>
  '<button class="' +
  cls +
  '" data-do="' +
  action +
  '" ' +
  attrs +
  ">" +
  (ic ? icon(ic, 17) : "") +
  label +
  "</button>";
function gameShell() {
  $("#game").innerHTML =
    '<header><div class="header-inner"><span data-platform-nav="monopoly"></span><div class="brand-identity"><div class="brand"><span class="brandmark">' +
    icon("dice", 33) +
    '</span><span>Слопопопия</span></div><span id="roomStatus" class="room-tag"></span></div><div id="wallet" class="wallet" aria-label="Ваш баланс"><small>Ваш баланс</small><span class="balance"><span class="balance-value"></span> ₽</span></div><div class="header-right">' +
    (lab
      ? '<a class="btn invite lab-exit" href="' + returnUrl + '">К игре</a>'
      : button(
          '<span class="invite-large">Пригласить друзей</span><span class="invite-small">Позвать</span>',
          "invite",
          "btn invite",
          "invite",
          'aria-label="Пригласить друзей"',
        )) +
    button("Правила", "rules", "quiet rules-button", "book") +
    '<span class="divider"></span><button type="button" class="round-btn" id="themeToggle" aria-label="Тёмная тема">' +
    icon("moon", 18) + icon("sun", 18) +
    '</button><button class="round-btn" data-do="sound" id="sound"></button><button class="avatar" data-do="profile" aria-label="Профиль игрока">' +
    piece("hat", 24) +
    "</button></div></div></header>" +
    "<main>" +
    (lab
      ? '<section id="labPanel" class="lab-panel" aria-label="Проверка механик"></section>'
      : "") +
    '<div class="layout"><section class="board-area"><div id="frame" class="frame"><i class="screw s1"></i><i class="screw s2"></i><i class="screw s3"></i><i class="screw s4"></i><div class="playfield"><div id="board" class="board"></div><div id="stage" aria-hidden="true"><span class="step-spot" hidden></span><div class="piece-fallback"></div><canvas></canvas><strong class="throw-result" hidden></strong><div class="draw-event" hidden><div class="draw-stamp">✦</div><small></small><strong></strong><p></p></div></div><div id="visitDock" hidden></div><div class="slam-announcement" role="status" aria-live="polite" aria-atomic="true"></div><button id="fieldRoll" class="field-roll" data-do="roll" aria-label="Бросить кубики на поле" title="Бросить кубики" hidden><span>Бросить</span></button></div></div><div class="board-footer"><span>' +
    icon("info", 15) +
    "<span>Нажмите на клетку, чтобы узнать подробнее</span></span>" +
    button(
      "Строить на поле",
      "place",
      "text-btn place-button",
      "house",
      "hidden",
    ) +
    (!lab
      ? '<a class="text-btn lab-link" href="' +
        labUrl() +
        '" target="_blank" rel="noopener">Проверка механик</a>'
      : "") +
    button("На весь экран", "zoom", "text-btn", "expand") +
    "</div></section>" +
    '<aside><div id="turnCard"></div><nav class="action-dock" aria-label="Действия за столом"><button data-social="trades">' +
    icon("exchange", 18) +
    'Обмен<b id="tradeBadge" hidden></b></button><button data-social="chat">' +
    icon("chat", 18) +
    'Чат<b id="chatBadge" hidden></b></button><button data-social="history">' +
    icon("history", 18) +
    'История</button></nav><section id="streetUpgrader" aria-label="Апгрейдер"></section><section class="panel players"><div class="panel-head"><h2>Игроки</h2><span id="playerCount" class="number-pill"></span></div><div id="roster"></div></section>' +
    '<section class="panel history-panel"><div class="panel-head"><h2>Журнал ходов</h2><button class="history-link" data-social="history">Вся история</button></div><div id="feed"></div></section></aside></div></main>' +
    '<dialog id="dialog" aria-labelledby="modalTitle"></dialog><dialog id="estateConfirm" aria-labelledby="confirmTitle" aria-describedby="confirmConsequence"><h2 id="confirmTitle"></h2><div class="confirm-slip"><strong class="confirm-deed"></strong><span class="confirm-amount"></span></div><p id="confirmConsequence"></p><div class="confirm-actions"><button data-cancel class="modal-secondary" autofocus>Отмена</button><button data-approve class="modal-primary"></button></div></dialog><div id="moneyNotices" popover="manual" role="status" aria-live="polite" aria-atomic="false"></div><div id="toast" role="status"></div>';
}
function renderBoard() {
  const center =
    '<div class="center"><div class="engraved"></div><div class="center-lines"><i></i><i></i><i></i><i></i></div><button class="deck deck-chance" data-do="chance-deck" aria-label="Посмотреть колоду Шанс"><span>?</span></button><div class="city-wrap"><img src="/monopoly/moscow.webp" alt="Гравюра Москвы с высоткой, Кремлём и трамваем"></div><div class="wordmark"><strong>СЛОПОПОПИЯ</strong></div><button class="deck deck-chest" data-do="chest-deck" aria-label="Посмотреть колоду Казна">' +
    piece("chest", 36) +
    "</button></div>";
  const available = holdings(g, you).filter((i) =>
    estateActions(g, self(), i).includes("build"),
  );
  if (!available.length || stage?.playing) placing = false;
  const place = $(".place-button");
  place.hidden = !available.length || !!stage?.playing;
  place.textContent = placing ? "Отменить стройку" : "Строить на поле";
  let tiles = "";
  board.forEach((t, i) => {
    const [x, y] = boardCoordinates(i),
      corner = i % 10 === 0,
      side = corner
        ? "corner"
        : x === 0
          ? "left"
          : x === 10
            ? "right"
            : y === 0
              ? "top"
              : "bottom";
    const own = g.players.find((v) => v.id === g.owned[i]),
      mortgaged = !!own && !!g.mortgaged?.[i],
      target = placing && available.includes(i),
      label = target
        ? ((g.levels[i] || 0) === 4 ? "Поставить отель" : "Поставить дом") +
          " · " +
          t.name +
          " · " +
          money(buildCost(i)) +
          " ₽"
        : t.name + (mortgaged ? " · " + mortgageLabel(g, i) : "");
    let body = "";
    if (corner)
      body =
        '<span class="corner-art">' +
        piece(t.icon, 41) +
        "</span><b>" +
        t.short +
        "</b>";
    else {
      if (t.kind === "street")
        body += '<i class="stripe" style="--tile:' + colors[t.group] + '"></i>';
      if (t.kind !== "street")
        body +=
          '<span class="tile-icon">' +
          piece(t.kind === "station" ? "train" : t.icon, 28) +
          "</span>";
      body += "<b>" + t.short + "</b>";
      if (mortgaged) {
        const left = mortgageTurns(g, i);
        body +=
          '<small class="mortgage-tag" title="' +
          mortgageLabel(g, i) +
          '">Залог · ' +
          left +
          '<span class="mortgage-life' + (left <= 3 ? ' due-soon' : '') +
          '" role="meter" aria-label="Осталось ходов владельца" aria-valuemin="0" aria-valuemax="' +
          mortgageTerm + '" aria-valuenow="' + left + '"><i style="width:' +
          Math.max(0, Math.min(100, 100 * left / mortgageTerm)) + '%"></i></span></small>';
      }
      else if (t.price) body += "<small>" + t.price + " ₽</small>";
      if (t.kind === "luxury" || t.kind === "tax")
        body += "<small>" + (t.kind === "tax" ? 200 : 100) + " ₽</small>";
    }

    tiles +=
      '<button type="button" class="tile ' +
      side +
      " t-" +
      t.kind +
      (own ? " owned" : "") +
      (mortgaged ? " mortgaged" : "") +
      (target ? " build-target" : "") +
      '" data-tile="' +
      i +
      '" style="grid-column:' +
      (x + 1) +
      ";grid-row:" +
      (y + 1) +
      ";--owner:" +
      (own ? hues[colorOf(own)] : "transparent") +
      '" aria-label="' +
      escape(
        label +
          (own ? " · Владелец: " + own.name : "") +
          ((g.slippers || []).some((s) => s.tile === i)
            ? " · Оставлены тапочки"
            : "") +
          (g.cleaningBills?.some((bill) => bill.tile === i)
            ? " · Требуется уборка"
            : ""),
      ) +
      '"><span class="tile-content">' +
      body +
      "</span>" +
      (target
        ? '<span class="build-price">' +
          '<img class="build-sample" src="/monopoly/miniatures/' +
          (g.levels[i] === 4 ? "hotel" : "house") +
          '.webp" alt="">' +
          ((g.levels[i] || 0) === 4 ? "Отель" : "Дом") +
          " · " +
          money(buildCost(i)) +
          " ₽</span>"
        : "") +
      (own ? '<span class="ownership" aria-hidden="true"></span>' : "") +
      "</button>";
  });
  const field = $("#board"), html = center + tiles;
  if (field.boardMarkup !== html) {
    field.innerHTML = html;
    field.boardMarkup = html;
  }
}
function jailHint(p) {
  const remaining = jailRemaining(p);
  return remaining
    ? "Бесплатных попыток: " +
        remaining +
        " из 3. Дубль освобождает сразу. Можно выкупиться за 50 ₽ до броска."
    : "Все три броска сделаны. Перед следующим броском нужен выкуп за 50 ₽.";
}
function jailButtons(p, primary, secondary) {
  return (
    (jailRemaining(p)
      ? button("Бросить на дубль", "roll", primary, "dice")
      : "") +
    button(
      p.balance < bailCost ? "Открыть счёт · 50 ₽" : "Выйти за 50 ₽",
      "bail",
      jailRemaining(p) ? secondary : primary,
      "deed",
    )
  );
}
function renderTurn() {
  const p = current(),
    waiting = activeTrade(g),
    offer = waiting?.to === you ? waiting : null,
    mine = p?.id === you,
    pos = board[p?.position || 0];
  let heading,
    sub,
    controls = "",
    tag = "ТЕКУЩИЙ ХОД";
  let model = p;
  if (movement) {
    const m = movement;
    model = g.players.find((q) => q.id === m.event.actor) || p;
    tag = m.token.toLocaleUpperCase("ru-RU");
    if (m.kind === "dice") {
      heading = "Бросок кубиков";
      sub = model.name + " бросает кубики.";
    } else if (m.kind === "draw") {
      heading = m.event.card.kind === "chance" ? "Карта шанса" : "Карта казны";
      sub = m.event.card.title;
    } else if (m.kind === "cageDrop" || m.kind === "arrest") {
      heading = "Арест!";
      sub = "Фишка «" + m.token + "» под арестом.";
    } else if (m.kind === "transfer") {
      heading = "Переезд";
      sub = board[m.event.to].name;
    } else if (m.kind === "walk") {
      heading = "Фишка в пути";
      sub =
        "Шаг " +
        (m.index + 1) +
        " из " +
        m.event.steps +
        " · " +
        board[(m.event.from + m.index + 1) % 40].short;
    } else {
      heading = "Выпало " + m.total;
      sub = m.event.dice.join(" + ") + " = " + m.total;
    }
    controls = button(
      m.kind === "dice"
        ? "Кубики катятся…"
        : m.kind === "draw"
          ? "Открывается карта…"
          : "Ход разыгрывается…",
      "wait",
      "cta",
      "",
      "disabled",
    );
  } else if (loading) {
    heading = "Подключение";
    sub = "Открываем игровой стол…";
  } else if (offer) {
    model = g.players.find(q => q.id === offer.from);
    tag = "ВХОДЯЩИЙ ОБМЕН";
    heading = "Вам предложили обмен";
    sub = "Партия на паузе до вашего ответа.";
    controls = button("Рассмотреть обмен", "reviewOffer", "cta", "exchange");
  } else if (waiting) {
    model = g.players.find(q => q.id === waiting.to);
    tag = "ОБМЕН";
    heading = "Партия на паузе";
    sub = "Предложение рассматривает " + model.name + ".";
    controls = '<button class="minor-cta" data-social="trades">Посмотреть обмен</button>';
  } else if (g.phase === "lobby") {
    heading = "Сбор игроков";
    tag = "ПЕРЕД СТАРТОМ";
    sub = g.players.length + " из 6 за столом. Можно начинать вдвоём.";
    controls =
      g.host === you
        ? button(
            "Начать партию",
            "start",
            "cta",
            "flag",
            g.players.length < 2 ? "disabled" : "",
          )
        : button("Пригласить друга", "invite", "cta", "invite");
    if (g.lobby) {
      heading = g.lobby.title;
      sub =
        g.players.length + " из " + g.lobby.capacity + " игроков за столом.";
      controls = button("Открыть лобби", "waiting", "cta", "people");
    }
    controls += button("Фигурка и цвет", "appearance", "minor-cta");
  } else if (g.phase === "won") {
    heading = p.name + " побеждает!";
    tag = "ИГРА ЗАВЕРШЕНА";
    sub = "За столом остался один магнат.";
    controls =
      button("Итоги партии", "results", "cta", "trophy") +
      button("Новая партия", "new", "minor-cta");
  } else if (g.phase === "auction" && g.auction) {
    const bidder = g.players.find((q) => q.id === g.auction.bidder);
    heading = "Торги за участок";
    model = bidder || p;
    sub = "Ставку делает " + model.name;
    controls = button(
      bidder?.id === you ? "Сделать ставку" : "Смотреть торги",
      "auction",
      "cta",
      "deed",
    );
  } else if (g.scattered?.at) {
    heading = mine ? "Стол разлетелся!" : p.name + " бьёт по столу!";
    sub = mine
      ? "Каждому сопернику — по 1 ₽. Всего " + apologyCost(g, p.id) + " ₽."
      : "Фигурки разлетелись. Ждём, пока " + p.name + " соберёт стол.";
    if (mine)
      controls = button(
        "Извиниться перед всеми и собрать стол",
        "collectTable",
        "gather-control",
      );
    else if (online && !self()?.out && Date.now() - g.updated > 180000)
      controls = button("Собрать по таймеру", "timeout", "minor-cta");
  } else if (g.phase === "payment" && g.debt) {
    heading = mine ? "Ваш ход" : "Ходит " + p.name;
    sub = mine ? "Для продолжения откройте счёт." : "Ожидаем решения игрока.";
    controls = button(
      g.debt.cleanup
        ? "Счёт за уборку · " + money(g.debt.amount) + " ₽"
        : "Открыть счёт",
      "payment",
      "cta",
      "deed",
    );
    if (!mine && online && Date.now() - g.updated > 180000)
      controls += button("Рассчитать по таймеру", "timeout", "minor-cta");
  } else if (!mine) {
    heading = "Ходит " + p.name;
    sub = p.bot
      ? "Компьютер обдумывает ход."
      : "Фишка «" + tokenNames[tokenOf(p)] + "» на поле.";
    controls =
      Date.now() - g.updated > 180000 && online
        ? button("Пропустить ход", "timeout", "cta", "clock")
        : button("Ожидаем ход", "wait", "cta", "clock", "disabled");
  } else if (g.phase === "buy") {
    heading = "Свободное поле";
    sub = pos.name + " · " + money(pos.price) + " ₽";
    controls =
      button(
        "Купить",
        "buy",
        "cta",
        "deed",
        p.balance < pos.price ? "disabled" : "",
      ) + button("Выставить на торги", "pass", "minor-cta");
  } else if (g.phase === "end") {
    heading = "Ход сыгран";
    sub = g.again ? "Дубль! Перед следующим броском снова можно строить." : "Ход перейдёт к следующему игроку автоматически.";
    if (hasEndAction(g))
      controls = button(g.again ? "Перейти к броску сейчас" : "Передать ход сейчас", "end", "minor-cta");
    if (shakeTicket(g, p)) {
      const cost = apologyCost(g, p.id);
      controls +=
        '<button type="button" data-do="shakeTable" class="slam-control"' +
        (p.balance < cost ? " disabled" : "") +
        "><strong>Ёбнуть по столу</strong><small>" +
        (p.balance < cost
          ? "Нужно " + cost + " ₽ на извинение"
          : "Извинение · по 1 ₽ каждому, всего " + cost + " ₽") +
        "</small></button>";
    }
  } else if (p.jail) {
    heading = "Ход из тюрьмы";
    sub = jailHint(p);
    controls = jailButtons(p, "cta", "minor-cta");
  } else {
    heading = "Ваш ход!";
    sub = "До броска можно строить и предлагать обмен.";
    controls = button("Бросить кубики", "roll", "cta", "dice");
    if (practiceSetup(g))
      controls += button("Фигурка и цвет", "appearance", "minor-cta");
  }
  const me = self();
  paintTileMenu();
  const fieldRoll = $("#fieldRoll");
  fieldRoll.hidden = !!movement || loading || (!offer && (g.phase !== "roll" || !mine || !!waiting));
  fieldRoll.classList.toggle("has-result", !!g.dice);
  fieldRoll.dataset.do = offer ? "reviewOffer" : p?.jail ? "jailOptions" : "roll";
  fieldRoll.setAttribute(
    "aria-label",
    offer ? "Рассмотреть обмен" : p?.jail ? "Варианты выхода из тюрьмы" : "Бросить кубики на поле",
  );
  fieldRoll.title = fieldRoll.getAttribute("aria-label");
  fieldRoll.querySelector("span").textContent = offer ? "К обмену" : p?.jail ? "Тюрьма" : "Бросить";
  $("#turnCard").innerHTML =
    '<section class="turn-card' +
    (movement?.kind === "dice" ? " rolling" : "") +
    '"><div class="turn-meta"><span class="small-label">' +
    tag +
    '</span><span class="round-count">РАУНД ' +
    decRound() +
    '</span></div><div class="turn-content"><h2>' +
    escape(heading) +
    "</h2><p>" +
    escape(sub) +
    "</p>" +
    '<span class="turn-mini">' +
    portrait(model) +
    "</span>" +
    '</div><div class="turn-actions">' +
    controls +
    "</div>" +
    cleaningWallet(g, me, !loading && !movement && !waiting) +
    (g.dice && movement?.kind !== "dice"
      ? '<div class="last-throw"><span>Последний бросок</span><strong>' +
        (movement?.event.dice || g.dice).join(" + ") +
        " = " +
        (movement?.event.dice || g.dice).reduce((a, b) => a + b, 0) +
        "</strong></div>"
      : "") +
    "</section>";
}

let hoveredStreet = null, hoverTimer;
function paintTileMenu() {
  const dock = $("#visitDock"), me = self();
  const ready = !loading && !movement && !stage?.playing && !g.scattered?.at && me && !activeTrade(g);
  const quick = ready && !placing && !modalKind && quickEstatePanel(g, me, hoveredStreet);
  const visits = ready ? visitPanel(g, me, me.position, true) : "";
  const markup = quick || visits;
  if (markup !== dock.lastMarkup) {
    const focusedAction = dock.contains(document.activeElement) && document.activeElement.dataset.estate;
    dock.innerHTML = markup;
    dock.lastMarkup = markup;
    if (focusedAction && hoveredStreet !== null) {
      const next = dock.querySelector('[data-estate="' + focusedAction + '"]') ||
        field.querySelector('#board [data-tile="' + hoveredStreet + '"]');
      next?.focus({ preventScroll: true });
    }
  }
  dock.hidden = !markup;
  slipperNotice(dock.parentElement, g, visits ? me : null);
  if (markup) {
    dock.dataset.tile = quick ? hoveredStreet : me.position;
    placeVisitMenu(dock);
  }
}

function hoverStreet(i) {
  clearTimeout(hoverTimer);
  if (hoveredStreet === i) return;
  hoveredStreet = i;
  paintTileMenu();
}
function renderRoster() {
  $("#playerCount").textContent =
    g.players.length + " / " + (g.lobby?.capacity || 6);
  const forecast = tableForecast(g);
  const roster = $("#roster");
  const decisionMaker = activeTrade(g)?.to || g.auction?.bidder || current()?.id;
  const markup = g.players
    .map((p) => {
      const isCurrent = g.phase !== "lobby" && p.id === decisionMaker && !p.out;
      const name = p.id === you && p.name === "Игрок" ? "Вы" : p.name;
      const v = portfolioValue(g, p);
      const hint = p.out
        ? "выбыл"
        : p.bot
          ? "бот"
          : p.id === you && name !== "Вы"
            ? "вы"
            : "";
      return (
        '<div class="player-row ' +
        (isCurrent ? "active " : "") +
        (p.out ? "out" : "") +
        '" data-player="' +
        p.id +
        '" style="--seat:' +
        hues[colorOf(p)] +
        '"><span class="token" title="' +
        tokenNames[tokenOf(p)] +
        '" style="--pc:' +
        hues[colorOf(p)] +
        '">' +
        portrait(p) +
        '</span><span class="player-name"><button type="button" class="player-open" aria-label="Открыть карточку игрока ' +
        escape(name) +
        '"><strong title="' +
        escape(name) +
        '"><i class="seat-color"></i>' +
        escape(name) +
        (hint ? " <em>" + hint + "</em>" : "") +
        "</strong></button>" +
        (v.land ? assetPreview(g, p, escape) : "") +
        '</span><span class="cg-standing" data-cash-notice>' +
        capitalTotal(v) +
        chanceGraphic(forecast[p.id], { compact: true }) +
        "</span>" +
        capitalGraphic(v, { compact: true }) +
        (isCurrent ? '<i class="turn-dot" title="Сейчас ходит"></i>' : "") +
        "</div>"
      );
    })
    .join("");
  if (roster.lastMarkup === markup) return;
  const focused = document.activeElement;
  const id = focused?.closest("#roster [data-player]")?.dataset.player;
  const open = roster.querySelector("[data-revealed]");
  const openId = open?.closest("[data-player]")?.dataset.player;
  roster.lastMarkup = markup;
  roster.innerHTML = markup;
  const rowFor = (id) =>
    [...roster.children].find((el) => el.dataset.player === id);
  if (openId)
    rowFor(openId)
      ?.querySelector('[data-asset-scale="' + open.dataset.assetScale + '"]')
      ?.setAttribute("data-revealed", "");
  if (id)
    rowFor(id)
      ?.querySelector(
        focused.matches(".player-open")
          ? ".player-open"
          : '[data-asset-scale="' + focused.dataset.assetScale + '"]',
      )
      ?.focus({ preventScroll: true });
  const activeRow = roster.querySelector(".player-row.active");
  if (roster.dataset.following !== (activeRow?.dataset.player || "")) {
    roster.dataset.following = activeRow?.dataset.player || "";
    if (activeRow) {
      const list = roster.getBoundingClientRect(), row = activeRow.getBoundingClientRect();
      const offset = row.top < list.top ? row.top - list.top : Math.max(0, row.bottom - list.bottom);
      if (offset) roster.scrollBy({ top: offset, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }
  }
}
function feed() {
  $("#feed").innerHTML =
    '<div class="log-list">' +
    g.log
      .slice(0, 2)
      .map((e) => logRow(e, escape, g.players))
      .join("") +
    "</div>";
}
const roomChoices = () =>
  appearanceTaken(
    practiceSetup(g) ? g.players.filter((p) => !p.bot) : g.players,
    you,
  );
function render() {
  if (!$("#board")) gameShell();
  const table = lab ? "lab:" + labEpoch : room || "practice:" + g.host;
  if (!lab && g) window.dispatchEvent(new CustomEvent("lc:game", { detail: { game: "monopoly", key: table, you: you, view: g } })); // достижения и аватарки платформы
  const waiting = activeTrade(g);
  updateTurnNotice(loading || (room && !online) ? null : g, you, table, connected, waiting);
  if (lab) paintLab();
  $("#roomStatus").innerHTML =
    '<i class="' +
    (connected ? "" : "off") +
    '"></i>' +
    (loading
      ? "Подключение"
      : online
        ? connected
          ? "Комната " + room
          : "Восстановление связи"
        : lab
          ? "Проверочный стол"
          : "Игра с ботами");
  if (!lab) {
    const large = $(".invite-large"),
      small = $(".invite-small");
    if (large && small) {
      large.textContent = online ? "Пригласить друзей" : "Играть онлайн";
      small.textContent = online ? "Позвать" : "Лобби";
      large.closest("button").setAttribute("aria-label", large.textContent);
    }
  }
  $("#sound").setAttribute(
    "aria-label",
    sounds ? "Выключить звук" : "Включить звук",
  );
  $("#sound").setAttribute(
    "title",
    sounds ? "Выключить звук" : "Включить звук",
  );
  $("#sound").innerHTML = icon(sounds ? "sound" : "mute", 19);
  $(".avatar").innerHTML = portrait(self());
  const wallet = $("#wallet");
  wallet.hidden = loading || !self() || self().out;
  wallet.dataset.walletFor = you || "";
  wallet.querySelector(".balance-value").textContent = money(
    self()?.balance || 0,
  );
  renderBoard();
  stage?.bind(g);
  renderTurn();
  renderRoster();
  syncStreetUpgrader?.();
  if (!stage?.playing) feed();
  showMoney?.(
    g,
    lab ? "lab" + labEpoch : (online ? room : "practice") + you,
    you,
    !stage?.playing && !loading,
  );
  social?.refresh();
  if (
    modalKind === "tile" &&
    selected != null &&
    $("#dialog .deed-plate") &&
    displayedDeed !== deedState(selected)
  )
    inspect(selected, null, true);
  else if (modalKind === "tile" && selected != null && $("#dialog [data-estate=build][data-level]") &&
    !$("#dialog .deed-plate") && !estateActions(g, self(), selected).includes("build"))
    inspect(selected, null, true);
  else if (modalKind === "tile") propertyReport.refresh();
  if (modalKind === "portfolio") updatePortfolio();
  if (!stage?.playing && !loading) {
    if (waiting && $("#estateConfirm").open) $("#estateConfirm").close("cancel");
    if (waiting && modalKind === "tile" && !$("#dialog .deed-plate") && $("#dialog [data-estate=build]")) closeModal();
    if (waiting && ["payment", "pledge", "jailOptions", "default", "timeout"].includes(modalKind)) {
      if (modalKind === "payment") seenBill = "";
      closeModal();
    }
    if (!waiting || waiting.to !== you) social?.syncIncoming();
    if (modalKind === "payment" && !g.debt) closeModal();
    if (
      g.debt && !waiting &&
      (modalKind === "payment" ||
        (!modalKind && g.debt.debtor === you && seenBill !== g.debt.id))
    )
      showBill();
  }
  if (!loading) {
    const session = (online ? room : "practice") + you;
    if (auctionSession !== session) {
      auctionSession = session;
      seenAuction = "";
      auctionTurn = "";
      closedAuction = g.lastAuction?.id || "";
    }
    const a = g.auction;
    const turn = a ? a.id + "/" + a.bidder + "/" + a.price : "";
    if (
      a &&
      (a.id !== seenAuction ||
        modalKind === "auction" ||
        (!modalKind && a.bidder === you && auctionTurn !== turn))
    ) {
      if ($("#estateConfirm").open) $("#estateConfirm").close("cancel");
      showAuction(a);
      seenAuction = a.id;
    } else if (
      !a &&
      g.lastAuction &&
      (closedAuction !== g.lastAuction.id ||
        (modalKind === "auction" && seenAuction === g.lastAuction.id))
    ) {
      showAuction(g.lastAuction);
      closedAuction = g.lastAuction.id;
    } else if (!a && !g.lastAuction && modalKind === "auction") closeModal();
    auctionTurn = turn;
  }
  if (!loading && !stage?.playing && incomingOffer(g, you)) {
    if (modalKind === "payment") seenBill = "";
    social?.syncIncoming();
  }
  if (!loading && g.phase === "won" && !stage?.playing) {
    const finalId = (online ? room : "practice") + ":" + current().id;
    if (finalId !== presentedFinal) {
      presentedFinal = finalId;
      if ($("#estateConfirm").open) $("#estateConfirm").close("cancel");
      showResults();
    }
  }
  if (modalKind === "appearance") {
    if (g.phase !== "lobby" && !practiceSetup(g)) closeModal();
    else updatePicker($("#appearanceForm"), roomChoices());
  }
  if (modalKind === "waiting") {
    if (g.phase === "lobby") waitingRoom();
    else closeModal();
  }
  if (modalKind === "share" && $("#waitingCount"))
    $("#waitingCount").textContent = g.players.length + " / 6";
  if (online && !loading && g.bankAward)
    presentBankAward(room, you, g, tone);
  clearTimeout(endTimer);
  const endAt = !room && !loading && !stage?.playing ? turnEndsAt(g) : null;
  if (endAt !== null)
    endTimer = setTimeout(() => {
      if (advanceFinishedTurn(g)) {
        if (lab) lab.you = you = current().id;
        else save("practice3", g);
      }
      render();
    }, Math.max(0, endAt - Date.now()));
  clearTimeout(botTimer);
  if (
    !room &&
    !lab &&
    !loading &&
    !stage?.playing &&
    (waiting ? g.players.find(q => q.id === waiting.to)?.bot : g.phase === "auction"
      ? g.players.find((p) => p.id === g.auction.bidder)?.bot
      : current()?.bot) &&
    g.phase !== "won"
  )
    botTimer = setTimeout(
      () => {
        botMove(g);
        save("practice3", g);
        afterMove();
      },
      g.phase === "roll" ? 950 : 650,
    );
}
function paintLab() {
  const root = $("#labPanel"),
    html = labPanel(lab);
  if (root.labMarkup === html) return;
  const open = root.querySelector(".lab-tools")?.open;
  const active = document.activeElement,
    slot = active?.dataset.labDie;
  root.labMarkup = html;
  root.innerHTML = html;
  root.querySelector(".lab-tools").open = !!open;
  if (slot != null)
    root
      .querySelector('[data-lab-die="' + slot + '"]')
      ?.focus({ preventScroll: true });
}
function resetLabView() {
  if ($("#dialog").open) closeModal();
  if ($("#estateConfirm").open) $("#estateConfirm").close("cancel");
  g = lab.g;
  you = lab.you;
  labEpoch++;
  placing = false;
  movement = null;
  seenBill = "";
  billView = "";
  auctionSession = "";
  closedAuction = "";
  presentedFinal = "";
  stage?.reset();
  clearTimeout(botTimer);
  render();
}
function selectLabScenario(id, mark) {
  lab = createLab(id, mark);
  const url = new URL(location.href);
  url.searchParams.set("lab", lab.scenario);
  if (lab.mark) url.searchParams.set("mark", lab.mark);
  else url.searchParams.delete("mark");
  history.replaceState(null, "", url);
  resetLabView();
}
function changeLabSeat(id) {
  if (!lab.g.players.some((p) => p.id === id)) return;
  const kind = modalKind;
  if ($("#dialog").open) closeModal();
  lab.you = you = id;
  seenBill = "";
  billView = "";
  render();
  if (kind === "trades") social.trades();
  if (kind === "chat") social.openChat();
}
function afterMove() {
  render();
}
function toast(msg) {
  const dlg = $("#dialog");
  if (dlg.open) {
    let label = dlg.querySelector(".dialog-feedback");
    if (!label) {
      label = document.createElement("p");
      label.className = "dialog-feedback";
      label.setAttribute("role", "status");
      dlg.querySelector(".modal-head")?.after(label);
    }
    label.textContent = msg;
    return;
  }
  $("#toast").textContent = msg;
  $("#toast").classList.add("show");
  clearTimeout(notifyTimer);
  notifyTimer = setTimeout(() => $("#toast").classList.remove("show"), 3400);
}
function openModal(kind, title, content) {
  lastFocus = $("#dialog").open ? lastFocus : document.activeElement;
  modalKind = kind;
  $("#dialog").dataset.kind = kind;
  $("#dialog").classList.remove("physical-card");
  $("#dialog").innerHTML =
    '<div class="modal-head"><h2 id="modalTitle">' +
    title +
    '</h2><button aria-label="Закрыть" data-do="close" class="round-btn">' +
    icon("x", 18) +
    "</button></div>" +
    (lab && ["trades", "reviewOffer", "counter", "auction", "chat", "payment"].includes(kind)
      ? '<div class="lab-perspective">' + labSeatSelect(lab) + "</div>"
      : "") +
    content;
  if (!$("#dialog").open) $("#dialog").showModal();
}
function closeModal() {
  if ($("#dialog").open) $("#dialog").close();
  modalKind = "";
  delete $("#dialog").dataset.kind;
  $("#dialog").classList.remove("physical-card");
  selected = null;
  lastFocus?.focus?.();
}
const facts = (rows) =>
  '<div class="facts">' +
  rows
    .map(
      ([k, v, participant]) =>
        "<div><span>" +
        escape(k) +
        "</span><b>" +
        (participant ? playerLabel(participant) : escape(v)) +
        "</b></div>",
    )
    .join("") +
  "</div>";
let presentedFinal = "",
  displayedDeed = "";
const deedState = (i) =>
  JSON.stringify([
    groupsBuiltThisTurn(g).includes(board[i].group),
    activeTrade(g)?.id,
    g.owned[i],
    g.levels[i],
    mortgageTurns(g, i),
    g.phase,
    g.turn,
    self()?.balance,
    visitPanel(g, self(), i),
  ]);
function showResults() {
  const report =
    g.results?.series &&
    g.players.every((p) => g.results.players?.[p.id]?.sources)
      ? g.results
      : matchFigures(g);
  openModal("results", "Итоги партии", resultsView(g, report, you));
  bindFinalCharts($("#dialog"), g, report);
}
function showAuction(a = g.auction) {
  if (!a) return;
  const html = auctionCard(g, you, a);
  if (modalKind === "auction" && html === auctionView) return;
  const sameLot =
    modalKind === "auction" && $("#auctionForm")?.dataset.lot === a.id;
  const previous = sameLot && $("#bidAmount")?.value,
    focused = sameLot && document.activeElement?.id === "bidAmount";
  auctionView = html;
  openModal(
    "auction",
    a.finished ? "Торги завершены" : "Торги за участок",
    html,
  );
  const input = $("#bidAmount");
  if (
    previous &&
    input &&
    Number(previous) >= Number(input.min) &&
    Number(previous) <= Number(input.max)
  ) {
    input.value = previous;
    if (focused) input.focus({ preventScroll: true });
  }
  const feed = $("#dialog .auction-stream");
  feed.scrollTop = feed.scrollHeight;
}
function showBill() {
  if (!g.debt) return;
  const title = g.debt.cleanup
      ? "Счёт за уборку"
      : g.debt.creditor
        ? "Счёт за аренду"
        : "Платёж банку",
    html = paymentBody(g, you, escape);
  if (modalKind === "payment" && billView === html) return;
  seenBill = g.debt.id;
  billView = html;
  openModal("payment", title, html);
}
function streetImage(i) {
  const photo = streetPhotos[i];
  if (!photo) return "";
  return (
    '<figure class="street-photo"><img src="' +
    escape(photo.src) +
    '" alt="' +
    escape(photo.alt) +
    '"><figcaption><details><summary>Фото · Wikimedia Commons</summary><span><a href="' +
    escape(photo.source) +
    '" target="_blank" rel="noopener noreferrer">' +
    escape(photo.author) +
    '</a> · <a href="' +
    escape(photo.licenseUrl) +
    '" target="_blank" rel="noopener noreferrer">' +
    escape(photo.license) +
    "</a> · Уменьшено для карточки</span></details></figcaption></figure>"
  );
}
function inspect(i, source, refresh = false) {
  const wasOpen = refresh && $("#dialog .deed-ledger")?.open,
    scroll = refresh ? $("#dialog").scrollTop : 0;
  displayedDeed = deedState(i);
  selected = i;
  const t = board[i],
    owner = g.players.find((p) => p.id === g.owned[i]),
    guestQuote = owner && owner.id !== you ? visitRent(g, i, 7, you) : null,
    level = g.levels[i] || 0;
  const special = {
    start:
      "За проход через старт банк платит 200 ₽. Остановка на старте, включая приезд по карте, приносит 400 ₽.",
    chance:
      "Возьмите карту случая. Она может принести доход, штраф или поездку.",
    chest: "Банк выдаёт карту общественной казны с выплатой или сбором.",
    jail: "Обычная остановка — визит. После ареста выход стоит 50 ₽. Бросок доступен после оплаты.",
    arrest: "Переместитесь в тюрьму, минуя выплату за старт.",
    park: "Бесплатная остановка. Передохните до следующего хода.",
    tax: "Заплатите банку подоходный налог 200 ₽.",
    luxury: "Заплатите банку налог на роскошь 100 ₽.",
  };
  const buyNow =
      !stage?.playing &&
      g.phase === "buy" &&
      current().id === you &&
      current().position === i,
    mortgage = !!g.mortgaged?.[i];
  openModal(
    "tile",
    escape(t.name),
    streetImage(i) +
      '<div class="deed-plate" style="--stripe:' +
      (colors[t.group] || "#537b68") +
      '">' +
      (mortgage
        ? '<img src="/monopoly/miniatures/lock.webp" class="mortgage-mini" alt="">'
        : t.kind === "street"
          ? icon("house", 32)
          : piece(t.kind === "station" ? "train" : t.icon, 43)) +
      "<strong>" +
      titleFor(t) +
      (mortgage ? ' <span class="mortgage-tag">В залоге</span>' : "") +
      "</strong></div>" +
      visitPanel(g, self(), i) +
      (t.price
        ? facts([
            ["Стоимость", money(t.price) + " ₽"],
            [
              "Аренда",
              mortgage
                ? "0 ₽ · в залоге"
                : t.kind === "utility"
                  ? (owner && rent(g, i, 1) === 10 ? "10" : "4") +
                    " × сумма кубиков"
                  : money(rent(g, i)) + " ₽",
            ],
            ...(guestQuote?.percent && !mortgage
              ? [["Ваша аренда", t.kind === "utility"
                  ? "−" + guestQuote.percent + "% от суммы по кубикам"
                  : money(guestQuote.amount) + " ₽ · −" + guestQuote.percent + "%"]]
              : []),
            ["Владелец", owner?.name || "Банк", owner],
          ]) +
          (buyNow
            ? button(
                "Купить за " + t.price + " ₽",
                "tileBuy",
                "modal-primary",
                "deed",
                current().balance < t.price ? "disabled" : "",
              )
            : "") +
          reportShell +
          constructionPreview(g, i) +
          financeCard(g, i, you) +
          (owner && !mortgage && canStartTrade(g, self()) &&
          g.players.some((p) => p.id !== you && !p.out) &&
          !owner.out &&
          !self()?.out &&
          !["won", "lobby", "auction"].includes(g.phase)
            ? '<button class="modal-secondary" data-social="trades" data-peer="' +
              (owner.id === you ? "" : owner.id) +
              '" data-index="' +
              i +
              '">' +
              icon("exchange", 17) +
              "Предложить обмен</button>"
            : "")
        : "<p>" + special[t.kind] + "</p>"),
  );
  if (!refresh)
    liftCard(
      $("#dialog"),
      source || document.querySelector('[data-tile="' + i + '"]'),
      colors[t.group] || "#376b50",
      titleFor(t),
      t.price ? icon("deed", 54) : piece(t.icon, 56),
    );
  if (t.price) {
    const ledger = $("#dialog .deed-ledger");
    if (wasOpen) ledger.open = true;
    propertyReport.mount(ledger, i);
  }
  if (refresh) $("#dialog").scrollTop = scroll;
}
function deck(kind) {
  const origin = document.querySelector(".deck-" + kind),
    card = (g.rolls || []).filter((r) => r.card?.kind === kind).at(-1)?.card;
  const title = kind === "chance" ? "Шанс" : "Общественная казна";
  openModal(
    "event",
    title,
    '<div class="event-emblem">' +
      piece(kind === "chance" ? "chance" : "chest", 66) +
      '</div><h3 class="event-name">' +
      escape(card?.title || "Карты колоды") +
      '</h3><p class="event-description">' +
      (card
        ? escape(cardResult(card.value))
        : "Когда фишка попадает на эту клетку, вы открываете карту и разыгрываете её эффект.") +
      "</p>",
  );
  liftCard(
    $("#dialog"),
    origin,
    kind === "chance" ? "#a74d36" : "#537353",
    title,
    piece(kind === "chance" ? "chance" : "chest", 60),
  );
}
function portfolio(id) {
  const p = g.players.find((q) => q.id === id);
  if (!p) return;
  openModal(
    "portfolio",
    playerLabel(p) + " · карточка игрока",
    '<div class="portfolio-switch" role="group" aria-label="Раздел карточки игрока"><button type="button" aria-pressed="true" aria-controls="portfolioBody">Активы</button><button type="button" aria-pressed="false" aria-controls="liveCashBook">Доходы и расходы</button></div><div id="portfolioBody"></div><div id="liveCashBook" hidden aria-live="polite"><p class="muted-note">Загружаем движение денег…</p></div>',
  );
  $("#portfolioBody").dataset.owner = id;
  const panes = $("#dialog .portfolio-switch");
  panes.onclick = (event) => {
    const next = event.target.closest("button[aria-controls]");
    if (!next) return;
    for (const btn of panes.querySelectorAll("button")) {
      const active = btn === next;
      btn.setAttribute("aria-pressed", String(active));
      document.getElementById(btn.getAttribute("aria-controls")).hidden =
        !active;
    }
    updatePortfolio();
  };
  updatePortfolio();
}
function updatePortfolio() {
  const body = $("#portfolioBody");
  if (!body) return;
  const p = g.players.find((q) => q.id === body.dataset.owner);
  if (!p) {
    closeModal();
    return;
  }
  const content =
    portfolioDetails(g, p) +
    forecastDetails(tableForecast(g)[p.id]) +
    (p.id !== you && canStartTrade(g, self()) &&
    !p.out &&
    !self()?.out &&
    !["won", "lobby", "auction"].includes(g.phase)
      ? '<button class="modal-primary" data-social="trades" data-peer="' +
        p.id +
        '">' +
        icon("exchange", 17) +
        "Предложить обмен</button>"
      : "");
  if (body.portfolioMarkup !== content) {
    body.portfolioMarkup = content;
    body.innerHTML = content;
  }
  if (!$("#liveCashBook").hidden)
    refreshCashBook(
      $("#liveCashBook"),
      g,
      p.id,
      online ? room : "",
      key,
      matchFigures,
    );
  const title = playerLabel(p) + " · карточка игрока";
  if (body.portfolioTitle !== title) {
    body.portfolioTitle = title;
    $("#modalTitle").innerHTML = title;
  }
}
function rules() {
  openModal(
    "rules",
    "Правила стола",
    '<div class="rules"><h3>Цель игры</h3><p>Собирайте московские улицы и получайте аренду. Побеждает последний игрок, сохранивший капитал.</p><h3>Как проходит ход</h3><ol><li>До броска можно строить и предлагать обмены. Бросьте два кубика. Дубль даёт ещё один бросок, а три дубля подряд отправляют в тюрьму.</li><li>Свободный участок можно купить по цене карточки или выставить на аукцион. На чужой недвижимости откроется счёт с именем владельца и суммой. После расчёта ход переходит автоматически. Если доступны действия на клетке или удар по столу, на них отводится 16 секунд.</li><li>За проход через старт банк платит 200 ₽. За остановку на старте — 400 ₽, в том числе по карте.</li></ol><h3>Удар по столу</h3><p>Удар доступен после ареста, вынужденной потери от 200 ₽ или карты, отнявшей хотя бы четверть наличных. Передача хода отменяет эту возможность. Чтобы собрать фигурки, ударивший платит по 1 ₽ каждому оставшемуся сопернику.</p><h3>Дома и отели</h3><p>Соберите все улицы одного цвета. В свой ход откройте карточку улицы и постройте дом. За ход можно поставить один дом или отель в каждой своей монополии. Улицу выбирайте по правилам равномерной застройки. Перед дополнительным броском за дубль в каждой монополии снова можно поставить один дом или отель. Продажа дома лимит не обновляет. После четырёх домов следующий уровень даёт отель. При продаже отеля останется четыре дома. Продавайте уровни равномерно за половину стоимости. Ставки аренды по уровням указаны в карточке.</p><h3>Апгрейдер</h3><p>До броска откройте апгрейдер в боковой панели. Во вкладке «Деньги» можно поставить от 1 ₽ в пределах баланса. Шанс выигрыша 50%. Выплата включает ставку и равна её двойному размеру. При проигрыше ставка остаётся банку.</p><p>Во вкладке «Улица» действуют правила застройки. Поставить можно улицу из полной монополии без залогов, на которой разрешён следующий уровень. Шанс выигрыша — 50%. Победа добавляет дом или отель бесплатно. При проигрыше улица возвращается банку, её постройки сносятся. Любой исход использует улучшение этой группы до следующего хода или бонусного броска.</p><h3>Обмен</h3><p>Нажмите «Обмен», выберите партнёра и укажите владения и деньги с каждой стороны. Обмен ставит партию и таймер хода на паузу. Получатель может свернуть предложение, осмотреть поле и вернуться к обмену. Партия продолжится после ответа. На встречное предложение отвечает первоначальный отправитель. Для обычного обмена снимите залог и продайте постройки в цветовой группе. На заложенном участке можно выбрать «Предложить выкуп»: покупатель называет цену владельцу и отдельно оплачивает выкуп банку. После согласия владельца участок сразу приносит аренду.</p><h3>Правила этой партии</h3><p>Стартовый капитал — 1 500 ₽. На аукционе игроки по очереди повышают ставку или пасуют до конца торгов. Начальная ставка и шаг — 10 ₽. Инициатор тоже может участвовать. Победитель получает участок, а банк выплачивает инициатору 10% итоговой ставки. Если все пасуют, участок остаётся у банка. В свой ход можно заложить участок за половину его цены, когда в группе нет построек. Залог действует до конца двенадцатого следующего хода владельца. Дополнительные броски не расходуют срок. Затем банк освобождает участок. Пока участок в залоге, аренды с него нет. Выкуп стоит залоговую сумму плюс 10% с округлением вверх.</p><h3>Если не хватает денег</h3><p>Откройте счёт и выберите постройки для продажи или участки для залога. Если даже продажа и залог всех доступных активов не покрывают долг, можно подтвердить банкротство. Деньги и владения переходят кредитору. При долге банку участки освобождаются.</p><p>После ареста даётся по одной бесплатной попытке в каждый из трёх своих ходов. Дубль освобождает, и фишка идёт на выпавшее число без дополнительного броска. До любой попытки можно заплатить 50 ₽. После трёх неудач на четвёртом ходу выкуп обязателен. В тюрьме можно получать аренду, строить дома и отели можно после освобождения. При нехватке денег можно продать постройки или заложить владение. Если соперник отсутствует три минуты, другой участник может пропустить его ход. Если открыт счёт, банк сначала завершит расчёт, при необходимости продав постройки и заложив участки.</p></div>',
  );
}
function invite() {
  if (online && g.lobby && g.phase === "lobby") return waitingRoom();
  if (online) {
    const url = new URL(location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("room", room);
    openModal(
      "share",
      "Пригласить друзей",
      '<p>Отправьте эту ссылку друзьям. Они смогут выбрать имя и сесть за ваш стол до начала партии.</p><label for="roomLink">Ссылка на комнату</label><div class="copy-field"><input id="roomLink" readonly value="' +
        escape(url.href) +
        '">' +
        button(
          "",
          "copy",
          "icon-copy",
          "copy",
          'aria-label="Скопировать ссылку"',
        ) +
        "</div>" +
        facts([["Код комнаты", room]]) +
        '<div class="lobby-meta">' +
        icon("people", 17) +
        '<span>Игроков за столом</span><b id="waitingCount">' +
        g.players.length +
        " / 6</b></div>" +
        button("Скопировать ссылку", "copy", "modal-primary", "link"),
    );
  } else return club.hall();
}
function makeLobby() {
  openModal(
    "create",
    "Создать лобби",
    '<form id="createForm"><div class="club-settings"><label for="lobbyTitle">Название стола</label><input id="lobbyTitle" name="title" maxlength="48" placeholder="Например, Пятничная партия"><label for="visibility">Кто может войти</label><select id="visibility" name="visibility"><option value="invite">По коду или ссылке</option><option value="open">Все из списка лобби</option></select><label for="capacity">Мест за столом</label><select name="capacity" id="capacity">' +
      [2, 3, 4, 5, 6]
        .map(
          (n) =>
            "<option" + (n === 6 ? " selected" : "") + ">" + n + "</option>",
        )
        .join("") +
      '</select><label for="nick">Ваше имя</label><input id="nick" name="name" maxlength="20" autocomplete="nickname" required value="' +
      escape(club.login || displayName()) +
      '"></div>' +
      picker(undefined, read("appearance") || {}) +
      '<button class="modal-primary">Создать лобби</button></form>',
  );
}
function waitingRoom() {
  const lobby = g.lobby,
    host = g.host === you,
    canStart =
      g.players.length >= 2 &&
      g.players.every((p) => p.id === g.host || p.ready);
  const link = new URL("?room=" + encodeURIComponent(room), location.href).href;
  const markup =
    '<div class="club-panel"><div class="club-section"><strong>' +
    g.players.length +
    " из " +
    lobby.capacity +
    " игроков</strong><small>" +
    (lobby.visibility === "open" ? "Открытое лобби" : "По приглашению") +
    '</small></div><ul class="club-seats">' +
    g.players
      .map(
        (p) =>
          "<li>" +
          playerLabel(p) +
          "<small>" +
          (p.id === g.host ? "Ведущий" : p.ready ? "Готов" : "Выбирает") +
          "</small></li>",
      )
      .join("") +
    '</ul><label for="roomLink">Код ' +
    escape(room) +
    '</label><div class="copy-field"><input id="roomLink" readonly value="' +
    escape(link) +
    '">' +
    button("", "copy", "icon-copy", "copy", 'aria-label="Скопировать ссылку"') +
    "</div>" +
    button("Фигурка и цвет", "appearance", "modal-secondary") +
    (host
      ? button(
          "Начать партию",
          "start",
          "modal-primary",
          "flag",
          canStart ? "" : "disabled",
        )
      : button(
          self()?.ready ? "Снять готовность" : "Я готов",
          "ready",
          "modal-primary",
        )) +
    button("Выйти из лобби", "leavePrompt", "modal-secondary") +
    "</div>";
  if (modalKind === "waiting" && $("#dialog").dataset.waitMarkup === markup)
    return;
  openModal("waiting", escape(lobby.title), markup);
  $("#dialog").dataset.waitMarkup = markup;
}
function profile() {
  openModal(
    "profile",
    "Профиль игрока",
    playerLabel(self()) +
      (!lab
        ? button(
            "Аккаунт и история партий",
            "clubHistory",
            "modal-secondary",
            "book",
          ) + button("Список лобби", "clubHall", "modal-secondary", "people")
        : "") +
      (!lab
        ? '<a class="modal-secondary lab-link" href="' +
          labUrl() +
          '" target="_blank" rel="noopener">Проверка механик</a>'
        : "") +
      '<form id="nameForm"><label for="nick">Ваше имя</label><input id="nick" name="name" maxlength="20" value="' +
      escape((lab ? self()?.name : displayName() || self()?.name) || "") +
      '" required><button class="modal-primary">Сохранить имя</button></form>' +
      button("Мои активы и деньги", "mine", "modal-secondary", "deed") +
      (online
        ? button("Покинуть комнату", "leavePrompt", "modal-secondary", "leave")
        : button(
            lab ? "Запустить сценарий заново" : "Начать тренировку заново",
            lab ? "labReset" : "resetPrompt",
            "modal-secondary",
            "dice",
          )),
  );
}
async function call(action, extra = {}, sendKey = key, target = room) {
  const response = await fetch(
    "/api/table" + (target ? "?room=" + encodeURIComponent(target) : ""),
    {
      method: action ? "POST" : "GET",
      headers: {
        "X-Table-Awards": "1",
        ...(action ? { "Content-Type": "application/json" } : {}),
        ...(sendKey ? { Authorization: "Bearer " + sendKey } : {}),
      },
      cache: "no-store",
      ...(action
        ? { body: JSON.stringify({ action, revision, ...extra }) }
        : {}),
    },
  );
  let data;
  try {
    data = await response.json();
  } catch {
    throw Error("Сервер комнаты не ответил. Попробуйте ещё раз.");
  }
  if (!response.ok) {
    if (response.status === 409 && data.game && data.revision >= revision)
      accept(data);
    throw Error(data.error || "Не удалось связаться со столом.");
  }
  return data;
}
let roomClockOffset = 0;
function accept(data) {
  if (data.revision < revision) return;
  roomClockOffset = Number.isFinite(data.serverNow) ? data.serverNow - Date.now() : 0;
  if (!online) {
    stage?.reset();
    movement = null;
  }
  revision = data.revision;
  g = data.game;
  you = data.you;
  online = true;
  loading = false;
  connected = true;
  afterMove();
}
function schedulePoll() {
  clearTimeout(pollTimer);
  if (!online) return;
  pollTimer = setTimeout(async () => {
    const id = room;
    try {
      const d = await call();
      if (id !== room) return;
      if (!d.game) {
        location.replace(location.pathname);
        return;
      }
      if (!connected || d.revision > revision) accept(d);
      else if (Date.now() - g.updated > 180000) renderTurn();
      connected = true;
    } catch {
      if (id === room && connected) {
        connected = false;
        render();
      }
    } finally {
      if (id === room) schedulePoll();
    }
  }, 1500);
}
async function enterRoom() {
  try {
    const data = await call();
    if (data.game) {
      accept(data);
      if (g.lobby && g.phase === "lobby") waitingRoom();
      schedulePoll();
      return;
    }
    loading = false;
    render();
    if (data.closed) throw Error("Это лобби закрыто.");
    if (data.phase !== "lobby" || data.count >= (data.capacity || 6))
      throw Error(
        data.phase === "lobby"
          ? "Все места уже заняты."
          : "Эта партия уже началась.",
      );
    openModal(
      "join",
      data.title ? escape(data.title) : "За стол с друзьями",
      (!club.login
        ? button("Войти в аккаунт", "clubLogin", "modal-secondary")
        : "") +
        "<p>Комната " +
        escape(room) +
        " · Игроков за столом: " +
        data.count +
        " из " +
        (data.capacity || 6) +
        '.</p><form id="joinForm"><label for="nick">Ваше имя</label><input name="name" id="nick" maxlength="20" placeholder="Как вас называть?" value="' +
        escape(club.login || displayName()) +
        '" required>' +
        picker(data.taken, read("appearance") || {}) +
        '<button class="modal-primary">' +
        icon("people", 17) +
        "Присоединиться</button></form>",
    );
  } catch (e) {
    loading = false;
    render();
    openModal(
      "unavailable",
      "Не удалось войти",
      "<p>" +
        escape(e.message) +
        "</p>" +
        button("Попробовать снова", "retry", "modal-primary") +
        button("К тренировке", "practice", "modal-secondary"),
    );
  }
}
async function action(a, extra = {}) {
  if (
    busy ||
    loading ||
    (stage?.playing &&
      [
        "roll",
        "buy",
        "pass",
        "end",
        "build",
        "stakeStreet",
        "stakeCash",
        "sellBuilding",
        "mortgage",
        "bail",
        "redeem",
        "payDebt",
        "payCleaning",
        "prank",
        "leaveSlippers",
        "shakeTable",
        "declareBankruptcy",
        "timeout",
      ].includes(a))
  )
    return false;
  if (a === "roll") {
    unlockSound();
    const field = $(".playfield"),
      bounds = field.getBoundingClientRect();
    if (
      bounds.bottom <= 0 ||
      bounds.top >= innerHeight ||
      bounds.top < -bounds.height * 0.22
    )
      field.scrollIntoView({
        block: "center",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }
  busy = true;
  try {
    if (lab) {
      playLab(lab, a, extra);
      g = lab.g;
      you = lab.you;
      afterMove();
    } else if (online) {
      const data = await call(a, extra);
      if (a !== "leave") accept(data);
    } else {
      act(g, you, a, extra);
      save("practice3", g);
      afterMove();
    }

    return true;
  } catch (e) {
    toast(e.message);
    return false;
  } finally {
    busy = false;
  }
}
const roomSubmissions = new WeakMap();
async function submitRoom(kind, name, look, lobby) {
  if (lab) return;
  if (busy) return;
  name = name.trim();
  if (!name) {
    toast("Введите имя.");
    return;
  }
  busy = true;
  const form = $("#dialog form");
  const b = form.querySelector("button.modal-primary");
  if (!roomSubmissions.has(form))
    roomSubmissions.set(form, { key: uid(), creation: uid() });
  const submission = roomSubmissions.get(form);
  b.disabled = true;
  try {
    const newKey =
      kind === "join" ? retryInfo || key || submission.key : submission.key;
    if (kind === "join") {
      retryInfo = newKey;
      save("key:" + room, newKey);
    }
    const data = await call(
      kind,
      {
        name,
        ...look,
        ...(lobby ? { lobby, creation: submission.creation } : {}),
      },
      newKey,
      kind === "create" ? "" : room,
    );
    room = data.code || room;
    key = newKey;
    save("name", name);
    save("appearance", look);
    save("key:" + room, key);
    history.replaceState(null, "", "?room=" + encodeURIComponent(room));
    revision = 0;
    closeModal();
    accept(data);
    schedulePoll();
    if (g.lobby && g.phase === "lobby") waitingRoom();
    else if (kind === "create") invite();
  } catch (e) {
    if (kind === "join") {
      try {
        const info = await call(null, {}, null, room);
        if (info.taken) updatePicker($("#joinForm"), info.taken);
      } catch {}
    }
    toast(e.message);
  } finally {
    busy = false;
    b.disabled = false;
  }
}
function backToPractice() {
  clearTimeout(pollTimer);
  room = "";
  online = false;
  loading = false;
  connected = true;
  revision = 0;
  key = null;
  history.replaceState(null, "", location.pathname);
  closeModal();
  practice();
  render();
}
async function clickAction(a) {
  if (a === "reviewOffer") return social.syncIncoming(true);
  if (a === "inspectOfferBoard") {
    closeModal();
    $(".playfield").scrollIntoView({ block: "nearest", behavior: "instant" });
    $("#fieldRoll").focus({ preventScroll: true });
    return;
  }
  if (!lab && a.startsWith("club")) {
    await club.click(a);
    return;
  }
  if (a === "waiting" && g.phase === "lobby" && g.lobby) return waitingRoom();
  if (a === "ready") {
    await action("ready", { ready: !self()?.ready });
    return;
  }
  if (lab) {
    if (["labReset", "new", "reset"].includes(a))
      return selectLabScenario(lab.scenario, lab.mark);
    if (a === "labUndo") {
      if (undoLab(lab)) resetLabView();
      return;
    }
    if (a === "labHotel" || a === "labMortgage")
      return inspect(a === "labHotel" ? 1 : 5);
    if (a === "labTrades") return social.trades();
    if (a === "invite") {
      toast("Для игры с друзьями вернитесь к основному столу.");
      return;
    }
  }
  if (a === "chance-deck" || a === "chest-deck") return deck(a.split("-")[0]);
  if (
    a === "jailOptions" &&
    current()?.id === you &&
    current().jail &&
    g.phase === "roll"
  ) {
    openModal(
      "jailOptions",
      "Выход из тюрьмы",
      "<p>" +
        jailHint(current()) +
        "</p>" +
        jailButtons(current(), "modal-primary", "modal-secondary"),
    );
    return;
  }
  if (a === "roll" && modalKind === "jailOptions") closeModal();
  if (a === "bail") {
    if (modalKind === "jailOptions") closeModal();
    await action("bail");
    return;
  }
  if (a === "shakeTable" || a === "collectTable") {
    const payload =
      a === "shakeTable"
        ? { ticket: shakeTicket(g, self()) }
        : { shake: g.scattered?.id };
    unlockSound();
    if (a === "shakeTable") {
      const field = $(".playfield"),
        bounds = field.getBoundingClientRect();
      if (bounds.top >= innerHeight || bounds.bottom < innerHeight * 0.3)
        field.scrollIntoView({ block: "center", behavior: "instant" });
    }
    await action(a, payload);
    return;
  }
  if (a === "results" && g.phase === "won") return showResults();
  if (a === "rules") return rules();
  if (a === "sound") {
    sounds = !sounds;
    save("sound", sounds);
    if (sounds) {
      unlockSound();
      tone("invoice");
    }
    render();
    return;
  }
  if (a === "invite") {
    if (room && !online) return enterRoom();
    return invite();
  }
  if (a === "appearance" && (g.phase === "lobby" || practiceSetup(g))) {
    openModal(
      "appearance",
      "Ваша фишка",
      '<form id="appearanceForm">' +
        picker(roomChoices(), {
          token: tokenOf(self()),
          color: colorOf(self()),
        }) +
        '<button class="modal-primary">Сохранить выбор</button></form>',
    );
    return;
  }
  if (a === "profile") return profile();
  if (a === "close") {
    if (modalKind === "counter") return social.syncIncoming(true);
    if (["join", "unavailable"].includes(modalKind)) {
      backToPractice();
      return;
    }
    return closeModal();
  }
  if (a === "place") {
    placing = !placing;
    renderBoard();
    if (placing)
      toast("Выберите подсвеченную улицу. Цена постройки указана на клетке.");
    return;
  }
  if (a === "zoom") {
    boardZoom = !boardZoom;
    document.body.classList.toggle("zoomed", boardZoom);
    $('.board-footer [data-do="zoom"]').innerHTML =
      icon("expand", 16) + (boardZoom ? "Свернуть" : "На весь экран");
    return;
  }
  if (a === "auction") return showAuction();
  if (a === "auctionPass" || a === "auctionTimeout") {
    const lot = $("#dialog [data-do=" + a + "]")?.dataset.lot;
    if (lot) await action(a, { auction: lot });
    return;
  }
  if (a === "timeout" && g.phase === "payment") {
    const plan = timeoutSalePlan(g);
    if (plan) {
      timeoutApproval = JSON.stringify(plan);
      const saleRows = plan.sales
        .map(
          (s) =>
            "<li>" +
            escape(board[s.index].name) +
            " · " +
            (s.from === 5 ? "отель" : s.from + " д.") +
            " → " +
            (s.to ? s.to + " д." : "без построек") +
            " · +" +
            money(((s.from - s.to) * buildCost(s.index)) / 2) +
            " ₽</li>",
        )
        .join("");
      const mortgageRows = plan.mortgages
        .map((i) => "<li>" + escape(board[i].name) + " · залог</li>")
        .join("");
      openModal(
        "timeoutReview",
        "Подтвердить расчёт долга?",
        "<p>Банк оплатит счёт игрока " +
          playerLabel(current()) +
          " за счёт этих владений.</p><ul>" +
          saleRows +
          mortgageRows +
          "</ul>" +
          button("Отмена", "close", "modal-secondary") +
          button(
            "Подтвердить продажу и расчёт",
            "approveTimeout",
            "modal-primary",
          ),
      );
      return;
    }
  }
  if (a === "approveTimeout" && modalKind === "timeoutReview") {
    if (timeoutApproval !== JSON.stringify(timeoutSalePlan(g))) {
      closeModal();
      toast("Состав владений изменился. Проверьте расчёт ещё раз.");
      return;
    }
    if (await action("timeout", { approval: timeoutApproval })) closeModal();
    return;
  }
  if (a === "payment") return showBill();
  if (a === "defaultPrompt" && g.debt && g.debt.debtor === you) {
    openModal(
      "default",
      "Объявить банкротство?",
      "<p>Вы выйдете из партии. Оставшиеся деньги и владения получит " +
        playerLabel(g.players.find((q) => q.id === g.debt.creditor)) +
        '.</p><button class="modal-primary" data-bill="declareBankruptcy" data-id="' +
        g.debt.id +
        '">Подтвердить банкротство</button>' +
        button("Вернуться к счёту", "payment", "modal-secondary"),
    );
    return;
  }
  if (a === "mine") return portfolio(you);
  if (a === "copy") {
    const input = $("#roomLink");
    input.select();
    try {
      await navigator.clipboard.writeText(input.value);
      toast("Ссылка скопирована");
    } catch {
      if (document.execCommand("copy")) toast("Ссылка скопирована");
      else toast("Ссылка выделена. Скопируйте её.");
    }
    return;
  }
  if (a === "build") {
    if (await action("build", { index: selected })) inspect(selected);
    return;
  }
  if (a === "tileBuy") {
    if (await action("buy")) closeModal();
    return;
  }
  if (a === "retry") {
    closeModal();
    loading = true;
    render();
    return enterRoom();
  }
  if (a === "practice") return backToPractice();
  if (a === "resetPrompt" || a === "leavePrompt") {
    const quit = a === "leavePrompt";
    openModal(
      "confirm",
      quit ? "Покинуть комнату?" : "Начать заново?",
      "<p>" +
        (quit
          ? "Вы освободите место в лобби или сдадитесь в начатой партии."
          : "Текущая тренировка будет заменена новой партией.") +
        "</p>" +
        button(
          quit ? "Покинуть комнату" : "Начать заново",
          quit ? "leave" : "reset",
          "modal-primary",
        ) +
        button("Продолжить игру", "close", "modal-secondary"),
    );
    return;
  }
  if (a === "new") {
    if (online) backToPractice();
    practice(true);
    render();
    return;
  }
  if (a === "reset") {
    closeModal();
    practice(true);
    render();
    return;
  }
  if (a === "leave") {
    if (await action("leave")) backToPractice();
    return;
  }
  if (["roll", "buy", "pass", "end", "start", "timeout"].includes(a))
    await action(a);
}
const club = createClub({
  open: openModal,
  modal: () => modalKind,
  esc: escape,
  create: makeLobby,
  toast,
  authenticate: async (user, destination) => {
    if (online && room && key) {
      const state = await call();
      if (state.game && !state.linked) {
        await call("claim");
      } else if (state.game) {
        accept(state);
      }
    }
    if (destination === "join") await enterRoom();
  },
  logout: () => {
    location.assign(location.pathname);
  },
  importGuestGames: async () => {
    const codes = Object.keys(localStorage)
      .filter((k) => /^msc:key:[A-Z2-9]{8}$/.test(k))
      .map((k) => k.slice(8));
    let count = 0;
    for (const code of codes) {
      const guest = read("key:" + code);
      if (!guest) continue;
      const response = await fetch(
        "/api/table?room=" + encodeURIComponent(code),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + guest,
          },
          body: JSON.stringify({ action: "claim" }),
        },
      );
      if (response.ok) {
        const data = await response.json();
        if (data.claimed) count++;
      }
    }
    return count;
  },
});
const propertyReport = createPropertyReport(() => ({
  g,
  you,
  key,
  room,
  online,
}));
gameShell();
syncStreetUpgrader = mountStreetUpgrader($("#streetUpgrader"), {
  state: () => ({ g, you, ready: !loading && !stage?.playing && (!room || connected && online),
    showLive: !loading && (!room || online), now: Date.now() + (room && online ? roomClockOffset : 0),
    table: [room || g.host, you, labEpoch].join("/"), lab: lab?.scenario }),
  action, sound: tone,
});
const field = $(".playfield"), dock = $("#visitDock");
field.addEventListener("pointerover", (e) => {
  if (e.pointerType === "touch") return;
  clearTimeout(hoverTimer);
  if (dock.contains(e.target)) return;
  const tile = e.target.closest("#board [data-tile]");
  const i = tile ? Number(tile.dataset.tile) : null;
  if (i === hoveredStreet) return;
  if (hoveredStreet === null) hoverStreet(i);
  else hoverTimer = setTimeout(() => hoverStreet(i), 160);
});
field.addEventListener("pointerleave", () => {
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => hoverStreet(null), 180);
});
field.addEventListener("focusin", (e) => {
  const tile = e.target.closest("#board [data-tile]");
  if (tile) hoverStreet(Number(tile.dataset.tile));
});
field.addEventListener("focusout", (e) => {
  if (!field.contains(e.relatedTarget)) queueMicrotask(() => {
    if (!field.contains(document.activeElement) && !dock.matches(":hover")) hoverStreet(null);
  });
});
field.addEventListener("keydown", (e) => {
  const build = dock.querySelector("[data-estate], [data-pledge]");
  if (e.key === "ArrowUp" && build && e.target.closest("#board [data-tile]")) {
    e.preventDefault();
    build.focus();
  } else if (e.key === "Escape" && build) {
    field.querySelector('#board [data-tile="' + hoveredStreet + '"]')?.focus();
    hoverStreet(null);
  }
});
const visitResize = new ResizeObserver(() => placeVisitMenu($("#visitDock")));
visitResize.observe($(".playfield"));
visitResize.observe($("#visitDock"));
showMoney = createMoneyFeedback($("#moneyNotices"), tone, escape);
social = tableSocial({
  state: () => ({ g, you, room, online, key, lab: !!lab }),
  modal: () => modalKind,
  openModal,
  closeModal,
  action,
  escape,
  read,
  save,
  invite,
  notice: toast,
});
stage = createStage(
  $("#stage"),
  (m) => {
    movement = m;
    renderTurn();
  },
  () => {
    movement = null;
    render();
  },
  tone,
);
render();
document.addEventListener("focusout", (e) =>
  e.target.closest?.("[data-asset-scale]")?.removeAttribute("data-revealed"),
);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) render();
});
document.addEventListener("click", async (e) => {
  const pledge = e.target.closest("[data-pledge]");
  if (pledge) {
    const i = Number(pledge.dataset.pledge), owner = g.players.find((p) => p.id === g.owned[i]);
    if (!owner || owner.id === you || !g.mortgaged?.[i]) return;
    const fee = redemptionValue(i), limit = self().balance - fee;
    const price = Math.max(1, Math.min(limit, board[i].price - fee));
    openModal("pledge", "Выкуп · " + escape(board[i].name),
      '<form id="pledgeForm" class="club-panel" data-index="' + i + '" data-owner="' + owner.id + '">' +
      '<label for="pledgePrice">Предложить владельцу ' + playerLabel(owner) + ' (₽)</label>' +
      '<input id="pledgePrice" name="price" type="number" min="1" step="1" max="' + limit +
      '" value="' + price + '" required><p>За снятие залога банк получит ' + money(fee) +
      ' ₽. После согласия владельца участок перейдёт к вам без залога.</p>' +
      '<p>Всего к оплате <strong data-pledge-total>' + money(price + fee) + ' ₽</strong></p>' +
      (limit < 1 ? '<p>Недостаточно денег для выкупа.</p>' : '') +
      '<button class="modal-primary"' + (limit < 1 ? " disabled" : "") + '>Отправить предложение</button></form>');
    return;
  }
  const cleaning = e.target.closest("[data-cleaning-pay]");
  if (cleaning) {
    await action("payCleaning", { bill: cleaning.dataset.cleaningPay });
    return;
  }
  const visiting = e.target.closest("[data-visit-action]");
  if (visiting) {
    const { visitAction: op, visit, place, host, kind } = visiting.dataset;
    if (await action(op, { tile: Number(place), visit, host, kind })) {
      if (modalKind === "tile") closeModal();
    }
    return;
  }
  const scale = e.target.closest("[data-asset-scale]");
  for (const other of document.querySelectorAll(
    "[data-asset-scale][data-revealed]",
  )) {
    if (other !== scale) other.removeAttribute("data-revealed");
  }
  if (scale) {
    if (
      e.detail === 0 ||
      e.pointerType === "touch" ||
      !matchMedia("(hover: hover)").matches
    )
      scale.toggleAttribute("data-revealed");
    return;
  }
  const chip = e.target.closest("[data-bid-add]");
  if (chip && g.auction && $("#auctionForm")?.dataset.lot === g.auction.id) {
    const n = g.auction.price + Number(chip.dataset.bidAdd);
    const input = $("#bidAmount");
    if (input && !chip.disabled) {
      input.value = String(n);
      input.focus({ preventScroll: true });
    }
    return;
  }
  const bill = e.target.closest("[data-bill]"),
    estate = e.target.closest("[data-estate]");
  if (bill) {
    if (await action(bill.dataset.bill, { bill: bill.dataset.id })) {
      if (g.debt && modalKind === "payment") showBill();
      else if (modalKind === "payment" || modalKind === "default") closeModal();
    }
    return;
  }
  if (estate) {
    const index = Number(estate.dataset.index),
      op = estate.dataset.estate;
    if (
      op === "build" &&
      estate.hasAttribute("data-level") &&
      (Number(estate.dataset.level) !== (g.levels[index] || 0) ||
        !estateActions(g, self(), index).includes("build"))
    ) {
      toast(groupsBuiltThisTurn(g).includes(board[index]?.group)
        ? buildLimitMessage : "Условия строительства изменились. Откройте улицу ещё раз.");
      return;
    }
    const payload = { index };
    if (op === "build" && estate.hasAttribute("data-level"))
      payload.expectedLevel = Number(estate.dataset.level);
    if (op === "mortgage" || op === "sellBuilding") {
      const player = you,
        level = g.levels[index] || 0,
        source = modalKind,
        bill = g.debt?.id;
      if (!estateActions(g, self(), index).includes(op)) {
        toast("Условия изменились. Откройте владение ещё раз.");
        return;
      }
      if (!(await confirmEstate(g, index, op, e))) return;
      if (op === "sellBuilding") payload.expectedLevel = level;
      if (
        you !== player ||
        modalKind !== source ||
        g.debt?.id !== bill ||
        (g.levels[index] || 0) !== level ||
        !estateActions(g, self(), index).includes(op)
      ) {
        toast("Условия изменились. Откройте владение ещё раз.");
        return;
      }
    }
    if ((await action(op, payload)) && modalKind === "tile") {
      if (op === "build") closeModal();
      else inspect(index);
    }
    return;
  }
  const socialButton = e.target.closest("[data-social]");
  if (socialButton) {
    social.click(socialButton);
    return;
  }
  const tile = e.target.closest("[data-tile]"),
    p = e.target.closest("[data-player]"),
    b = e.target.closest("[data-do]");
  if (tile && placing && tile.closest("#board")) {
    const index = Number(tile.dataset.tile);
    if (estateActions(g, self(), index).includes("build")) {
      placing = false;
      $("#toast").classList.remove("show");
      renderBoard();
      selected = index;
      openModal(
        "tile",
        escape(board[index].name),
        constructionPreview(g, index, "build"),
      );
    } else toast("Для строительства выберите подсвеченную улицу.");
    return;
  }
  if (tile) inspect(+tile.dataset.tile, tile);
  else if (p) portfolio(p.dataset.player);
  else if (b) clickAction(b.dataset.do);
  else if (e.target === $("#dialog")) {
    const r = e.target.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      clickAction("close");
  }
});
document.addEventListener("change", (e) => {
  if (lab) {
    const el = e.target;
    if (el.hasAttribute("data-lab-scenario"))
      return selectLabScenario(el.value);
    if (el.hasAttribute("data-lab-mark") && lab.scenario === "mess") {
      selectLabScenario("mess", el.value);
      document.querySelector("[data-lab-mark]:checked")?.focus({ preventScroll: true });
      return;
    }
    if (el.hasAttribute("data-lab-seat")) return changeLabSeat(el.value);
    if (el.hasAttribute("data-lab-die")) {
      lab.dice[Number(el.dataset.labDie)] = Number(el.value);
      return;
    }
  }
  if (e.target.name === "color" && e.target.closest(".appearance"))
    recolor(e.target.form);
});
document.addEventListener("input", (e) => {
  if (e.target.id !== "pledgePrice") return;
  const f = e.target.form;
  f.querySelector("[data-pledge-total]").textContent =
    money((e.target.valueAsNumber || 0) + redemptionValue(Number(f.dataset.index))) + " ₽";
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target,
    data = new FormData(f),
    name = String(data.get("name") || "").trim();
  if (f.id === "pledgeForm") {
    const i = Number(f.dataset.index), to = f.dataset.owner;
    if (await action("offer", { to, pledgeTile: i, give: { tiles: [], cash: Number(data.get("price")) },
        take: { tiles: [i], cash: 0 } })) social.trades(to);
    return;
  }
  if (f.id.startsWith("club")) {
    await club.submit(f);
    return;
  }
  if (f.id === "auctionForm") {
    await action("bid", {
      auction: f.dataset.lot,
      amount: Number(data.get("amount")),
    });
    return;
  }
  if (f.id === "createForm" || f.id === "joinForm")
    await submitRoom(
      f.id === "createForm" ? "create" : "join",
      name,
      selection(f),
      f.id === "createForm"
        ? {
            title: data.get("title"),
            capacity: Number(data.get("capacity")),
            visibility: data.get("visibility"),
          }
        : undefined,
    );
  if (f.id === "appearanceForm") {
    const look = selection(f);
    if (await action("appearance", look)) {
      save("appearance", look);
      closeModal();
    }
    return;
  }
  if (["chatForm", "tradeForm", "pledgeCounter"].includes(f.id)) {
    await social.submit(f);
    return;
  }
  if (f.id === "nameForm" && name) {
    if (await action("rename", { name })) {
      save("name", name);
      closeModal();
      toast("Имя сохранено");
    }
  }
});
$("#dialog").addEventListener("cancel", (e) => {
  e.preventDefault();
  clickAction("close");
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && placing && !$("#dialog").open) {
    placing = false;
    renderBoard();
    return;
  }
  if (e.key === "Escape" && boardZoom && !$("#dialog").open)
    clickAction("zoom");
});
if (!lab)
  club.init().finally(() => {
    if (room) enterRoom();
    else if (urlParams.has("lobbies")) club.hall();
  });
