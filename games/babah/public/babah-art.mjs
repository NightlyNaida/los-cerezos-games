// Иллюстрации карт «Носка судьбы» (full-art 5:7, 500×700).
// 20 базовых карт используют готовые full-art иллюстрации из ./cards/*.jpg,
// новые 22 карты временно используют комиксную эмблему в том же формате 500×700 (пока ждём сброса квоты),
// рубашка CARD_BACK использует комиксный узор «аргайл» с золотой рамкой и медальоном с носком.

const INK = "#1c1210";
let UID = 0;
const uid = () => `la${++UID}`;

const IMG_CARDS = new Set([
  "sock", "dump", "beer", "keys", "sleep", "door", "bags", "pass",
  "peek", "draft", "nope", "wash", "lady", "morning", "shower", "undies",
  "blind", "oops", "mom", "walls",
  "koma", "doshik", "wifi", "exam", "fridge", "alarm", "kettle", "roach",
  "balcony", "printer", "lift", "ex", "massage",
  "crush", "strip", "tinder", "tutor", "nurse", "streamer", "cheer", "barista", "secretary",
]);

function cardUrl(k) {
  return new URL(`./cards/${k}.jpg`, import.meta.url).href;
}

function cardImg(k) {
  return `<img class="ham-img" src="${cardUrl(k)}" alt="" loading="eager" decoding="async" />`;
}

export const CARD_SOCK_URL = cardUrl("sock");

// Временный полноформатный комикс-фон 500×700 для 22 новых карт (заменится на .jpg при генерации).
function placeholderArt(cLit, cDark, emoji, badgeCol = "#fff3b0") {
  const gid = uid();
  const pid = uid();
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a1 = (i * 22.5 * Math.PI) / 180;
    const a2 = ((i * 22.5 + 11.25) * Math.PI) / 180;
    return `<path d="M250 300 L${(250 + Math.cos(a1) * 560).toFixed(1)} ${(300 + Math.sin(a1) * 560).toFixed(1)} L${(250 + Math.cos(a2) * 560).toFixed(1)} ${(300 + Math.sin(a2) * 560).toFixed(1)} Z" fill="#fff" opacity=".14"/>`;
  }).join("");
  return `<svg class="ham-svg" viewBox="0 0 500 700" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <radialGradient id="${gid}" cx="50%" cy="43%" r="68%">
        <stop offset="0%" stop-color="${cLit}"/>
        <stop offset="100%" stop-color="${cDark}"/>
      </radialGradient>
      <pattern id="${pid}" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">
        <circle cx="5.5" cy="5.5" r="2.2" fill="#000" opacity=".13"/>
      </pattern>
    </defs>
    <rect width="500" height="700" fill="url(#${gid})"/>
    ${rays}
    <rect width="500" height="700" fill="url(#${pid})"/>
    <circle cx="250" cy="306" r="126" fill="${INK}" opacity=".32"/>
    <circle cx="250" cy="296" r="120" fill="${badgeCol}" stroke="${INK}" stroke-width="10"/>
    <circle cx="250" cy="296" r="102" fill="none" stroke="${INK}" stroke-width="3" stroke-dasharray="9 8" opacity=".45"/>
    <text x="250" y="336" text-anchor="middle" font-size="112">${emoji}</text>
  </svg>`;
}

const NEW_CARD_STYLES = {
  // 11 новых обычных карт
  koma: ["#f2a23a", "#9c4d0f", "🔦", "#ffe7a3"],
  doshik: ["#ffca4b", "#b86b14", "🍜", "#fff3cc"],
  wifi: ["#52b6ff", "#1c5ba6", "📶", "#d9f0ff"],
  exam: ["#67d478", "#207834", "📝", "#e2ffe6"],
  fridge: ["#70dbe8", "#1d7a8c", "🧊", "#e0fbff"],
  alarm: ["#ff5b4d", "#9e1c14", "🚨", "#ffe0dc"],
  kettle: ["#ffd94a", "#a6710c", "⚡", "#fff6c9"],
  roach: ["#c47a45", "#6e3814", "🪳", "#f7dec8"],
  balcony: ["#8cc8ff", "#2c61a3", "🥶", "#e6f4ff"],
  printer: ["#a395f0", "#4b3ea3", "🖨️", "#ebe6ff"],
  lift: ["#4bc9ba", "#166e64", "🛗", "#d9fff9"],
  // 11 новых карт с девушками (18+)
  ex: ["#f55d86", "#99173e", "💔", "#ffe0ea"],
  massage: ["#e872d8", "#8c237d", "💆‍♀️", "#fce0f8"],
  crush: ["#ff7ba8", "#a82454", "👘", "#ffe3ee"],
  strip: ["#f0625d", "#941d19", "🎲", "#ffe1df"],
  tinder: ["#ff7a45", "#a82d0b", "🔥", "#ffe8db"],
  tutor: ["#9e70f0", "#4a2499", "👩‍🏫", "#ede0ff"],
  nurse: ["#ff6996", "#a31c49", "👩‍⚕️", "#ffe2ec"],
  streamer: ["#b863f5", "#5a1b96", "🎧", "#f2e0ff"],
  cheer: ["#ffab42", "#ab540c", "📣", "#fff0d6"],
  barista: ["#d9874c", "#7d3d14", "☕", "#faeadc"],
  secretary: ["#e85499", "#8c1750", "👠", "#ffe0f0"],
};

const ALL_KEYS = [
  ...IMG_CARDS,
  ...Object.keys(NEW_CARD_STYLES),
];

export const CARD_ART = Object.fromEntries(
  ALL_KEYS.map((k) => [k, IMG_CARDS.has(k) ? cardImg(k) : placeholderArt(...NEW_CARD_STYLES[k])]),
);

// Рубашка 500×700: тёмно-синий комиксный «аргайл», золотая рамка, угловые звёзды
// и центральный золотой медальон с иллюстрированным дырявым носком.
const argyle = Array.from({ length: 12 }, (_, r) =>
  Array.from({ length: 10 }, (_, c) => {
    const x = c * 62.5 + (r % 2 ? 31.25 : 0);
    const y = r * 70;
    return `<path d="M${x} ${y - 35} L${x + 31.25} ${y} L${x} ${y + 35} L${x - 31.25} ${y} Z" fill="${(r + c) % 2 ? "#2b4a8c" : "#182d5e"}"/>`;
  }).join(""),
).join("");

const backRays = Array.from({ length: 16 }, (_, i) => {
  const a1 = (i * 22.5 * Math.PI) / 180;
  const a2 = ((i * 22.5 + 11.25) * Math.PI) / 180;
  const r = 460;
  return `<path d="M250 350 L${(250 + Math.cos(a1) * r).toFixed(1)} ${(350 + Math.sin(a1) * r).toFixed(1)} L${(250 + Math.cos(a2) * r).toFixed(1)} ${(350 + Math.sin(a2) * r).toFixed(1)} Z" fill="#ffd54a" opacity=".09"/>`;
}).join("");

const cornerStar = (x, y) =>
  `<g transform="translate(${x} ${y})"><circle r="20" fill="#182d5e" stroke="url(#lsGold)" stroke-width="4.5"/><path d="M0 -11 L3.2 -3.2 L11 0 L3.2 3.2 L0 11 L-3.2 3.2 L-11 0 L-3.2 -3.2 Z" fill="#ffd54a" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/></g>`;

export const CARD_BACK = `<svg class="back-svg" viewBox="0 0 500 700" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="lsGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff4b8"/>
      <stop offset=".35" stop-color="#f0bc42"/>
      <stop offset=".68" stop-color="#9e6410"/>
      <stop offset="1" stop-color="#fae078"/>
    </linearGradient>
    <radialGradient id="lsBackGlow" cx="50%" cy="50%" r="62%">
      <stop offset="0" stop-color="#3359ad" stop-opacity=".45"/>
      <stop offset="1" stop-color="#0b1530" stop-opacity=".92"/>
    </radialGradient>
    <pattern id="lsBackDots" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">
      <circle cx="6" cy="6" r="2.1" fill="#000" opacity=".18"/>
    </pattern>
    <clipPath id="lsBackClip"><rect x="20" y="20" width="460" height="660" rx="28"/></clipPath>
    <clipPath id="lsMedallionClip"><circle cx="250" cy="350" r="144"/></clipPath>
  </defs>
  <rect width="500" height="700" fill="url(#lsGold)"/>
  <rect x="20" y="20" width="460" height="660" rx="28" fill="#132248"/>
  <g clip-path="url(#lsBackClip)">
    ${argyle}
    ${backRays}
    <rect width="500" height="700" fill="url(#lsBackDots)"/>
    <rect width="500" height="700" fill="url(#lsBackGlow)"/>
    <path d="M0 0 L500 700 M500 0 L0 700 M0 250 L320 700 M180 0 L500 450 M500 250 L180 700 M320 0 L0 450" stroke="#e5483a" stroke-width="3" stroke-dasharray="11 11" opacity=".7"/>
  </g>
  <rect x="34" y="34" width="432" height="632" rx="22" fill="none" stroke="url(#lsGold)" stroke-width="7"/>
  <rect x="48" y="48" width="404" height="604" rx="15" fill="none" stroke="url(#lsGold)" stroke-width="2.5" stroke-dasharray="8 7" opacity=".82"/>
  ${cornerStar(64, 64)}${cornerStar(436, 64)}${cornerStar(64, 636)}${cornerStar(436, 636)}
  <circle cx="250" cy="356" r="158" fill="${INK}" opacity=".5"/>
  <g clip-path="url(#lsMedallionClip)">
    <image href="${cardUrl("sock")}" x="58" y="48" width="376" height="526" preserveAspectRatio="xMidYMid slice"/>
  </g>
  <circle cx="250" cy="350" r="146" fill="none" stroke="url(#lsGold)" stroke-width="14"/>
  <circle cx="250" cy="350" r="134" fill="none" stroke="${INK}" stroke-width="3" opacity=".7"/>
  <circle cx="250" cy="350" r="156" fill="none" stroke="${INK}" stroke-width="3.5" opacity=".75"/>
</svg>`;
