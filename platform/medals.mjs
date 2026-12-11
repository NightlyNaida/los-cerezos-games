// Значки за достижения. Рисуются кодом (SVG): у каждого достижения своя фигура,
// металл — по редкости (бронза, серебро, золото, алмаз), вставки — цвета игры.

import { GAMES } from "./achievements.mjs";

const METALS = {
  1: ["#ffe1b5", "#c87d3b", "#7a3f14", "#3d1c06"],
  2: ["#ffffff", "#d2dbe4", "#7b8896", "#39424d"],
  3: ["#fff7c2", "#f5c43d", "#b5760a", "#5c3602"],
  4: ["#ffffff", "#7ef2ff", "#6e6aff", "#271b75"],
};

const pt = (r, a) => [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
const poly = (pts) => "M" + pts.map((p) => p.map((v) => v.toFixed(2)).join(" ")).join("L") + "Z";
function star(n, r1, r2, rot = -Math.PI / 2) {
  return poly(Array.from({ length: n * 2 }, (_, i) => pt(i % 2 ? r2 : r1, rot + (i * Math.PI) / n)));
}

let uid = 0;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Камни «служебных» медалей за стаж: [светлая грань, основной цвет, тёмная грань].
const GEMS = {
  1: ["#ffffff", "#d9e2ea", "#8e9aa6"],
  2: ["#b8ffcf", "#27b45a", "#0b5a2a"],
  3: ["#c4d8ff", "#3f6fe0", "#172f7a"],
  4: ["#f0c8ff", "#a347d6", "#4f1677"],
  5: ["#ffd0f1", "#e04ab8", "#7a1860"],
  6: ["#ffc8c0", "#e0392b", "#7a120b"],
};

// Медаль за стаж в стиле Service Medal (CS2): гранёная звезда, боковые крылья-шевроны и кристалл в центре.
function serviceSvg(ach, size, title) {
  const g = GEMS[ach.service] || GEMS[1];
  const id = "lcs" + ++uid;
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6 - Math.PI / 2;
    const r = i % 2 === 0 ? 48 : 39;
    return `<path d="${poly([[50, 50], pt(20, a - 0.14), pt(r, a), pt(20, a + 0.14)])}" fill="url(#${id}g)" stroke="#4a3004" stroke-width=".7"/>`;
  }).join("");
  const wings =
    `<path d="M8 46L26 38L23 50L28 60L10 56Z" fill="url(#${id}h)" stroke="#4a3004" stroke-width="1"/>` +
    `<path d="M92 46L74 38L77 50L72 60L90 56Z" fill="url(#${id}h)" stroke="#4a3004" stroke-width="1"/>`;
  const gemPts = Array.from({ length: 10 }, (_, i) => pt(i % 2 ? 11 : 24, -Math.PI / 2 + (i * Math.PI) / 5));
  const facets = gemPts
    .map((p, i) => {
      const q = gemPts[(i + 1) % 10];
      const lit = (i % 2 === 0) === (i < 5);
      return `<path d="${poly([[50, 50], p, q])}" fill="${lit ? g[0] : g[2]}" opacity="${lit ? 0.85 : 0.78}"/>`;
    })
    .join("");
  return (
    `<svg class="lc-medal lc-medal-service" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${esc(ach.name)}">` +
    (title ? `<title>${esc(ach.name)}</title>` : "") +
    `<defs>` +
    `<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c4"/><stop offset=".45" stop-color="#f2c13e"/><stop offset=".85" stop-color="#a86d0a"/><stop offset="1" stop-color="#5c3803"/></linearGradient>` +
    `<linearGradient id="${id}h" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset=".5" stop-color="#d49e22"/><stop offset="1" stop-color="#6e4806"/></linearGradient>` +
    `</defs>` +
    wings +
    rays +
    `<polygon points="50,18 76,34 76,66 50,82 24,66 24,34" fill="url(#${id}h)" stroke="#4a3004" stroke-width="1.3"/>` +
    `<path d="${poly(gemPts)}" fill="${g[1]}" stroke="${g[2]}" stroke-width=".9"/>` +
    facets +
    `<path d="M41 37L46 43" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>` +
    `</svg>`
  );
}

// ---------- Значки-фигуры ----------
// Каждый значок — своя фигура (кубок, корона, носок, ключ…), а не кружок с эмодзи:
// силуэт залит металлом редкости, обведён толстым тёмным контуром, вставки — цвета игры.
// Так значок узнаётся по форме даже размером 18–22 px в шапке и в углу аватарки.

const INK = "#1d1410";
const f2 = (v) => +v.toFixed(2);
const C = (cx, cy, r) => `M${f2(cx - r)} ${cy}a${r} ${r} 0 1 0 ${f2(2 * r)} 0a${r} ${r} 0 1 0 ${f2(-2 * r)} 0Z`;
const E = (cx, cy, rx, ry) => `M${f2(cx - rx)} ${cy}a${rx} ${ry} 0 1 0 ${f2(2 * rx)} 0a${rx} ${ry} 0 1 0 ${f2(-2 * rx)} 0Z`;
const R = (x, y, w, h, r = 0) =>
  r ? `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z` : `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
const STAR = (cx, cy, r1, r2, n = 5) =>
  "M" + Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? r2 : r1; return `${f2(cx + r * Math.cos(a))} ${f2(cy + r * Math.sin(a))}`; }).join("L") + "Z";
const SECTOR = (cx, cy, r1, r2, a1, a2) => {
  const p = (r, a) => `${f2(cx + r * Math.cos((a * Math.PI) / 180))} ${f2(cy + r * Math.sin((a * Math.PI) / 180))}`;
  return `M${p(r1, a1)}L${p(r2, a1)}A${r2} ${r2} 0 0 1 ${p(r2, a2)}L${p(r1, a2)}A${r1} ${r1} 0 0 0 ${p(r1, a1)}Z`;
};

// Части фигуры. m — металл (часть силуэта), ml — металлическая линия, e — эмаль цвета игры,
// d — тёмная заливка, k — тёмная линия, w / wl — блик, t — надпись. o — входит в общий контур, tr — поворот.
const m = (d, x = {}) => ({ k: "m", d, o: true, ...x });
const mi = (d, x = {}) => ({ k: "m", d, o: false, ...x }); // металл поверх эмали
const ml = (d, w, x = {}) => ({ k: "ml", d, w, o: true, ...x });
const e = (d, x = {}) => ({ k: "e", d, o: false, ...x });
const eo = (d, x = {}) => ({ k: "e", d, o: true, ...x });
const dk = (d, x = {}) => ({ k: "d", d, ...x });
const ln = (d, w = 3.5, x = {}) => ({ k: "k", d, w, ...x });
const wh = (d, x = {}) => ({ k: "w", d, ...x });
const wl = (d, w = 3, x = {}) => ({ k: "wl", d, w, ...x });
const tx = (x, y, s, text, fill = INK) => ({ k: "t", x, y, s, text, fill });

const card = (x, y, w, h, tr) => [m(R(x, y, w, h, 7), { tr }), e(R(x + 5, y + 5, w - 10, h - 10, 4), { tr })];
const flute = (tr) => [m("M20 8H48L45 38C44 46 40 50 34 50C28 50 24 46 23 38Z", { tr }), e("M23 20H45L43 37C42 42 39 45 34 45C29 45 26 42 25 37Z", { tr }), ml("M34 50V74", 6, { tr }), m(E(34, 78, 13, 4), { tr })];
const medalN = (n) => [
  eo("M30 6H46L56 38L40 42Z"), eo("M70 6H54L44 38L60 42Z"),
  m(C(50, 62, 28)), ln(C(50, 62, 20), 3), tx(50, 63, 30, n),
];

const GLYPHS = {
  trophy: () => [
    ml("M30 22H16C14 40 22 48 32 48", 7), ml("M70 22H84C86 40 78 48 68 48", 7),
    m("M28 12H72V32C72 50 62 60 50 60C38 60 28 50 28 32Z"), m(R(44, 58, 12, 14, 2)), m(R(32, 70, 36, 8, 3)), m(R(26, 78, 48, 10, 3)),
    e(STAR(50, 34, 13, 6)), e(R(36, 81, 28, 4, 2)),
  ],
  crown: () => [
    m("M12 72L16 30L34 50L50 22L66 50L84 30L88 72Z"), m(C(16, 27, 6)), m(C(50, 19, 6)), m(C(84, 27, 6)), m(R(12, 70, 76, 14, 3)),
    e(C(50, 77, 4.5)), e(C(30, 77, 3.5)), e(C(70, 77, 3.5)), e("M50 40L56 52L50 62L44 52Z"),
  ],
  medal1: () => medalN("1"), medal2: () => medalN("2"), medal3: () => medalN("3"),
  medalStar: () => [eo("M30 6H46L56 38L40 42Z"), eo("M70 6H54L44 38L60 42Z"), m(C(50, 62, 28)), e(STAR(50, 63, 17, 7.5))],
  flame: () => [
    m("M50 6C58 26 78 36 78 60C78 78 66 92 50 92C34 92 22 78 22 60C22 46 32 38 34 24C42 32 44 40 44 48C50 38 54 24 50 6Z"),
    e("M50 48C57 57 64 64 64 74C64 82 58 88 50 88C42 88 36 82 36 74C36 64 45 60 50 48Z"),
  ],
  volcano: () => [
    m(C(40, 22, 9)), m(C(56, 16, 11)), m(C(70, 26, 8)),
    m("M6 90L34 42H66L94 90Z"), eo("M34 42C40 52 44 48 46 58C48 66 52 60 54 52C56 46 62 48 66 42Z"),
  ],
  gamepad: () => [
    m("M30 32H70C84 32 92 46 92 62C92 76 84 82 76 82C68 82 64 72 58 70H42C36 72 32 82 24 82C16 82 8 76 8 62C8 46 16 32 30 32Z"),
    e("M22 50h7v-7h6v7h7v6h-7v7h-6v-7h-7z"), e(C(66, 52, 4.5)), e(C(77, 59, 4.5)),
  ],
  joystick: () => [ml("M50 64V32", 8), m(C(50, 24, 14)), m(R(16, 62, 68, 24, 7)), e(C(30, 74, 5)), e(R(52, 70, 22, 8, 4)), wh(C(45, 19, 4))],
  map: () => [
    m("M8 22L36 12L64 24L92 14V78L64 88L36 76L8 86Z"), ln("M36 12V76"), ln("M64 24V88"),
    ln("M18 68Q30 56 44 62T60 46", 3, { dash: "4 4" }), eo("M60 34C60 26 74 26 74 34C74 44 67 52 67 52C67 52 60 44 60 34Z"), wh(C(67, 34, 3)),
  ],
  dice: () => [m(R(14, 14, 72, 72, 16)), dk(C(32, 32, 7)), dk(C(68, 32, 7)), dk(C(50, 50, 7)), dk(C(32, 68, 7)), dk(C(68, 68, 7))],
  briefcase: () => [ml("M38 30V20H62V30", 7), m(R(8, 30, 84, 56, 9)), ln("M8 52H92"), eo(R(42, 46, 16, 13, 3))],
  bank: () => [
    m("M8 36L50 10L92 36Z"), m(R(14, 36, 72, 8, 1)), m(R(20, 44, 9, 34, 1)), m(R(37, 44, 9, 34, 1)), m(R(54, 44, 9, 34, 1)), m(R(71, 44, 9, 34, 1)), m(R(10, 76, 80, 12, 2)),
    e(C(50, 27, 5.5)),
  ],
  city: () => {
    const p = [m(R(8, 40, 24, 50, 2)), m(R(36, 16, 28, 74, 2)), ml("M50 16V4", 4), m(R(68, 30, 24, 60, 2))];
    for (let y = 24; y < 82; y += 12) p.push(e(R(42, y, 6, 7)), e(R(52, y, 6, 7)));
    for (let y = 48; y < 82; y += 12) p.push(e(R(14, y, 12, 6)));
    for (let y = 38; y < 82; y += 12) p.push(e(R(74, y, 12, 6)));
    return p;
  },
  houses: () => [
    m("M6 90V56L28 36L50 56V90Z"), m("M40 90V46L66 22L94 46V90Z"),
    e(R(20, 70, 14, 20, 2)), e(R(58, 66, 16, 24, 2)), e(R(60, 42, 12, 12, 2)),
  ],
  house: () => [m(R(64, 20, 12, 22, 1)), m("M12 90V48L50 14L88 48V90Z"), e(R(41, 58, 18, 32, 2)), e(R(20, 54, 14, 14, 2)), e(R(66, 54, 14, 14, 2))],
  hotel: () => {
    const p = [m(R(20, 10, 60, 80, 4)), e(C(50, 30, 13)), tx(50, 31, 18, "H", "#fff"), e(R(42, 70, 16, 20, 2))];
    for (const y of [50, 60]) for (const x of [28, 42, 56, 66]) p.push(e(R(x, y, 6, 6)));
    return p;
  },
  scroll: () => [m(R(22, 16, 56, 66, 3)), m(R(12, 8, 76, 14, 7)), m(R(12, 76, 76, 14, 7)), ln("M32 34H68"), ln("M32 46H68"), ln("M32 58H56"), eo(C(70, 64, 7))],
  moneybag: () => [
    m("M36 28L40 14C46 18 54 18 60 14L64 28Z"),
    m("M38 30C20 44 12 60 16 74C20 86 34 92 50 92C66 92 80 86 84 74C88 60 80 44 62 30Z"),
    eo(R(34, 25, 32, 9, 4.5)), tx(50, 64, 34, "₽"),
  ],
  gem: () => [m("M26 16H74L92 40L50 90L8 40Z"), wh("M26 16L38 40H8Z"), e("M38 40L50 16L62 40Z"), ln("M8 40H92"), ln("M26 16L38 40L50 90L62 40L74 16"), ln("M38 40L50 16L62 40", 2.5)],
  bars: () => [m(R(12, 12, 76, 76, 7)), e(R(21, 21, 58, 58, 3)), mi(R(30, 21, 7, 58)), mi(R(46.5, 21, 7, 58)), mi(R(63, 21, 7, 58)), mi(R(21, 45, 58, 7))],
  gavel: () => [
    ml("M48 44L84 82", 9), m(R(24, 22, 44, 24, 5), { tr: "rotate(-40 46 34)" }),
    eo(R(30, 22, 6, 24), { tr: "rotate(-40 46 34)" }), eo(R(56, 22, 6, 24), { tr: "rotate(-40 46 34)" }), m(R(8, 80, 44, 10, 3)),
  ],
  slot: () => [
    ml("M84 34V60H76", 5), m(C(84, 28, 7)), m("M22 26C22 12 66 12 66 26Z"), m(R(12, 24, 64, 66, 8)),
    e(R(20, 36, 48, 26, 4)), tx(44, 50, 17, "777", "#fff"), dk(R(28, 72, 32, 7, 3)),
  ],
  chartDown: () => [ln("M10 10V90H92", 4.5), ml("M16 22L40 48L56 36L78 66", 10), m("M64 74H90V48Z")],
  card: () => [...card(20, 8, 60, 84), mi("M50 28C58 40 68 44 68 56C68 64 60 68 53 62L56 72H44L47 62C40 68 32 64 32 56C32 44 42 40 50 28Z")],
  cards2: () => [...card(10, 16, 46, 66, "rotate(-12 33 49)"), ...card(42, 16, 46, 66, "rotate(10 65 49)"), tx(65, 50, 30, "2", "#fff")],
  cards3: () => [...card(6, 20, 40, 60, "rotate(-20 26 50)"), ...card(30, 12, 40, 62, ""), ...card(54, 20, 40, 60, "rotate(20 74 50)"), tx(50, 44, 28, "3", "#fff")],
  coffee: () => [
    ml("M70 46C88 46 88 70 68 70", 7), m("M16 38H72V60C72 78 60 88 44 88C28 88 16 78 16 60Z"), e(E(44, 39, 26, 5)),
    ln("M32 28C28 22 36 18 32 10", 4), ln("M50 28C46 22 54 18 50 10", 4), m(E(44, 90, 36, 5)),
  ],
  tophat: () => [m(R(28, 10, 44, 58, 4)), m(E(50, 70, 44, 11)), e(R(28, 52, 44, 11))],
  loop: () => [
    ml("M18 50A32 32 0 0 1 70 25", 10), m("M60 10L88 26L62 40Z"),
    ml("M82 50A32 32 0 0 1 30 75", 10), m("M40 90L12 74L38 60Z"), e(C(50, 50, 8)),
  ],
  sunmoon: () => {
    const p = [];
    for (let a = 110; a <= 250; a += 35) { const r = (a * Math.PI) / 180; p.push(ml(`M${f2(50 + 34 * Math.cos(r))} ${f2(50 + 34 * Math.sin(r))}L${f2(50 + 46 * Math.cos(r))} ${f2(50 + 46 * Math.sin(r))}`, 7)); }
    p.push(m(C(50, 50, 30)), e("M50 20A30 30 0 0 1 50 80Z"), wh("M62 34A14 14 0 1 0 66 62A11 11 0 1 1 62 34Z"));
    return p;
  },
  eyes: () => [m(E(29, 50, 20, 25)), m(E(71, 50, 20, 25)), e(C(33, 55, 10)), e(C(75, 55, 10)), dk(C(33, 55, 5)), dk(C(75, 55, 5)), wh(C(37, 50, 3)), wh(C(79, 50, 3))],
  zipped: () => [
    m(C(50, 50, 42)), dk(C(35, 36, 5)), dk(C(65, 36, 5)), ln("M24 62H76", 5),
    ln("M30 56V68M38 56V68M46 56V68M54 56V68M62 56V68M70 56V68", 2.5), eo(R(74, 54, 12, 18, 4)),
  ],
  snowman: () => [
    m(C(50, 68, 25)), m(C(50, 36, 18)), m(R(36, 4, 28, 16, 2)), m(R(30, 18, 40, 6, 3)),
    eo(R(32, 48, 36, 8, 4)), eo("M50 37L66 41L50 43Z"), dk(C(43, 32, 3)), dk(C(57, 32, 3)), dk(C(50, 64, 3)), dk(C(50, 76, 3)),
  ],
  people: () => [
    m(C(68, 30, 13)), m("M46 82C46 62 56 50 68 50C80 50 92 62 92 82Z"),
    m(C(34, 36, 15)), m("M8 92C8 68 20 56 34 56C48 56 60 68 60 92Z"), e("M24 92C24 76 30 70 34 70C38 70 44 76 44 92Z"),
  ],
  ice: () => [m("M50 8L90 28V72L50 92L10 72V28Z"), wh("M50 8L90 28L50 48L10 28Z"), e("M50 48L90 28V72L50 92Z", { op: 0.55 }), ln("M50 48V92"), ln("M10 28L50 48L90 28")],
  cocktail: () => [
    ln("M56 8L68 34", 3), m("M10 16H90L50 56Z"), ml("M50 54V82", 6), m(E(50, 86, 22, 5)), e("M22 24H78L50 50Z"), eo(C(62, 32, 7)),
  ],
  cigarette: () => [ln("M84 34C78 26 90 20 84 10", 4), ln("M72 34C68 28 76 22 72 14", 3), m(R(6, 46, 74, 16, 4)), e(R(6, 46, 22, 16, 4)), eo(R(78, 46, 14, 16, 3))],
  whiskey: () => [m("M18 22H82L74 88H26Z"), e("M22 50H78L74 86H26Z"), wh(R(34, 36, 18, 18, 3), { tr: "rotate(-14 43 45)" }), wh(R(52, 42, 14, 14, 3), { tr: "rotate(12 59 49)" })],
  flutes: () => [...flute("translate(-6 6) rotate(-16 34 50)"), ...flute("translate(38 6) rotate(16 34 50)"), wh(STAR(50, 8, 8, 2.5, 4))],
  pistol: () => [
    m(R(8, 24, 80, 20, 5)), m("M58 38H86L78 88H52Z"), ml("M48 44C48 60 58 60 58 52", 4),
    e(R(12, 29, 42, 5, 2.5)), e("M62 50H78L73 80H57Z"), dk(C(14, 34, 3)),
  ],
  rose: () => [
    ml("M50 54C48 68 52 80 50 94", 6), m("M50 72C38 62 26 66 20 74C32 80 44 80 50 72Z"), m("M51 64C60 54 72 56 80 62C70 70 58 72 51 64Z"),
    eo(C(50, 32, 24)), ln("M38 30C42 18 58 18 62 30C64 42 48 48 42 38C38 30 48 26 54 34", 3.5),
  ],
  magnifier: () => [ml("M64 64L88 88", 13), m(C(40, 40, 32)), e(C(40, 40, 22)), wl("M26 34A16 16 0 0 1 40 22", 4)],
  medcross: () => [m("M36 8H64V36H92V64H64V92H36V64H8V36H36Z"), e("M43 15H57V43H85V57H57V85H43V57H15V43H43Z")],
  lips: () => [
    m("M6 50C18 30 34 26 42 32C46 35 54 35 58 32C66 26 82 30 94 50C76 53 62 54 50 54C38 54 24 53 6 50Z"),
    eo("M6 50C24 54 38 56 50 56C62 56 76 54 94 50C82 74 66 82 50 82C34 82 18 74 6 50Z"), wh(E(64, 66, 10, 4)),
  ],
  knife: () => [m("M30 70L76 14C82 8 90 12 86 22L40 78Z"), wh("M74 20L82 16L42 66L36 66Z"), ml("M20 62L44 84", 7), eo("M30 76L40 86L22 98C14 102 6 94 10 88Z")],
  shield: () => [m("M50 6L88 20C88 58 74 80 50 94C26 80 12 58 12 20Z"), e("M50 17L78 27C78 56 68 72 50 83C32 72 22 56 22 27Z"), mi(STAR(50, 50, 18, 8))],
  coffin: () => [m("M36 6H64L80 30L66 94H34L20 30Z"), e("M45 28H55V42H66V51H55V76H45V51H34V42H45Z")],
  bubble: () => [m("M14 14H86C90 14 94 18 94 22V62C94 66 90 70 86 70H46L22 90V70H14C10 70 6 66 6 62V22C6 18 10 14 14 14Z"), e(C(30, 42, 7)), e(C(50, 42, 7)), e(C(70, 42, 7))],
  soap: () => [m(C(74, 22, 10)), m(C(88, 10, 6)), m(C(58, 14, 6)), m(R(8, 38, 84, 48, 20)), e(R(22, 50, 56, 24, 12)), wh(E(30, 44, 14, 3))],
  sunglasses: () => [
    ml("M4 36H96", 6), ml("M40 44Q50 36 60 44", 6),
    eo("M8 36H42C44 36 45 38 45 41C45 58 38 66 26 66C14 66 8 58 8 44Z"), eo("M92 36H58C56 36 55 38 55 41C55 58 62 66 74 66C86 66 92 58 92 44Z"),
    wl("M16 44L24 52", 4), wl("M64 44L72 52", 4),
  ],
  clown: () => [eo(C(20, 46, 14)), eo(C(80, 46, 14)), m("M36 32L50 4L64 32Z"), m(C(50, 58, 31)), eo(C(50, 60, 9)), dk(C(39, 48, 4)), dk(C(61, 48, 4)), ln("M34 72Q50 86 66 72", 4.5)],
  hideface: () => [
    m(C(16, 54, 10)), m(C(84, 54, 10)), m(C(50, 54, 36)), ln("M40 76Q50 82 60 76", 4),
    eo(E(32, 46, 18, 13)), eo(E(68, 46, 18, 13)), ln("M24 40V52M32 38V52M40 40V52M60 40V52M68 38V52M76 40V52", 2.5),
  ],
  scales: () => [
    ln("M20 28L8 58M20 28L32 58M80 28L68 58M80 28L92 58", 2.5),
    ml("M50 18V80", 7), ml("M14 28H86", 6), m(C(50, 15, 7)), m(R(28, 80, 44, 10, 4)),
    m("M4 58H36C36 68 30 74 20 74C10 74 4 68 4 58Z"), m("M64 58H96C96 68 90 74 80 74C70 74 64 68 64 58Z"), e(C(50, 15, 3)),
  ],
  hushface: () => [m(C(50, 48, 38)), dk(C(37, 40, 5)), dk(C(63, 40, 5)), eo(E(50, 70, 24, 14)), ln("M36 62V76M44 60V78M52 60V78M60 62V76", 2.5)],
  padlock: () => [ml("M30 46V32C30 18 40 10 50 10C60 10 70 18 70 32V46", 10), m(R(16, 42, 68, 50, 9)), e("M50 54C56 54 59 59 57 64L60 80H40L43 64C41 59 44 54 50 54Z")],
  glove: () => [
    m("M28 16C30 8 40 4 56 4C76 4 88 16 88 36C88 54 80 64 72 68V74H32V64C22 60 14 52 14 42C14 34 20 28 28 28Z"),
    m(R(28, 72, 48, 20, 5)), e(R(28, 79, 48, 6)), ln("M28 30C34 40 44 44 54 42", 4),
  ],
  basket: () => [ml("M26 44C26 12 74 12 74 44", 7), m("M12 44H88L78 90H22Z"), eo(R(6, 38, 88, 12, 5)), ln("M32 50L35 90M50 50V90M68 50L65 90M16 64H84M20 78H80", 3)],
  brain: () => [
    m("M50 14C42 8 28 10 24 20C12 22 8 34 12 44C6 52 8 66 18 70C20 82 34 88 44 82C48 86 52 86 56 82C66 88 80 82 82 70C92 66 94 52 88 44C92 34 88 22 76 20C72 10 58 8 50 14Z"),
    ln("M50 14V84"), ln("M24 34C32 32 36 38 34 46M20 56C28 54 34 60 32 68M76 34C68 32 64 38 66 46M80 56C72 54 66 60 68 68M40 22C44 28 42 32 40 34M60 22C56 28 58 32 60 34"),
  ],
  stadium: () => [
    ml("M16 40V8", 3.5), eo("M16 8L32 13L16 19Z"), ml("M84 40V8", 3.5), eo("M84 8L100 13L84 19Z"),
    m("M4 44L22 30H78L96 44V84H4Z"), e(R(14, 50, 72, 26, 3)), wl("M50 50V76", 2.5), wl(C(50, 63, 6), 2.5), wl(R(14, 56, 10, 14), 2.5), wl(R(76, 56, 10, 14), 2.5),
    ln("M22 30L14 44M36 30L32 44M50 30V44M64 30L68 44M78 30L86 44", 2.5),
  ],
  sock: () => [
    m("M28 6H62V48C62 56 66 60 72 64L86 73C94 79 93 91 83 93H56C43 93 33 85 31 74L28 62Z"),
    eo(R(26, 6, 38, 14, 3)), e(R(28, 30, 34, 7)), e("M66 62C70 70 78 74 88 75C88 70 86 67 82 64Z"),
  ],
  gradcap: () => [m("M26 48V68C26 76 38 82 50 82C62 82 74 76 74 68V48L50 60Z"), m("M4 38L50 16L96 38L50 60Z"), ml("M84 42V68", 3.5), eo(R(80, 66, 8, 16, 3)), e(C(50, 38, 5))],
  bed: () => [m(R(6, 22, 14, 66, 3)), m(R(84, 46, 10, 42, 3)), m(R(6, 54, 88, 22, 4)), m(R(10, 74, 8, 16)), m(R(82, 74, 8, 16)), eo(R(38, 46, 52, 28, 6)), m(E(30, 50, 12, 7))],
  books: () => [
    m(R(8, 24, 22, 66, 3)), m(R(32, 12, 24, 78, 3)), m(R(58, 18, 22, 70, 3), { tr: "rotate(12 69 53)" }),
    e(R(8, 34, 22, 7)), e(R(32, 24, 24, 7)), e(R(58, 30, 22, 7), { tr: "rotate(12 69 53)" }), e(R(32, 72, 24, 7)),
  ],
  sneaker: () => [
    m("M10 50C10 38 18 32 26 34L44 40C52 42 60 42 66 46L86 58C94 64 94 78 86 80H16C12 80 10 76 10 72Z"), m(R(6, 76, 90, 14, 6)),
    ln("M30 38L36 50M39 40L45 52M48 42L54 54", 3), e("M56 54Q70 66 88 68L86 74Q68 72 54 60Z"),
  ],
  boot: () => [m("M26 6H58V54L82 66C92 72 92 84 82 86H26Z"), m(R(20, 82, 72, 10, 4)), eo(R(22, 6, 40, 12, 3)), ln("M58 58L66 50M58 66L70 58", 3)],
  zzz: () => [m("M60 10C36 12 18 32 18 54C18 76 36 94 58 94C70 94 80 88 86 80C80 82 74 84 68 84C46 84 30 68 30 48C30 30 42 16 60 10Z"), ml("M56 22H76L56 42H76", 5), ml("M70 52H84L70 66H84", 4)],
  stophand: () => [
    m(R(24, 14, 11, 44, 5.5)), m(R(37, 6, 11, 48, 5.5)), m(R(50, 8, 11, 46, 5.5)), m(R(63, 16, 11, 40, 5.5)),
    m(R(6, 46, 14, 34, 7), { tr: "rotate(-34 13 63)" }), m(R(22, 38, 54, 54, 20)), e(R(34, 54, 30, 24, 10)),
  ],
  givecard: () => [
    m(R(40, 6, 34, 46, 5), { tr: "rotate(12 57 29)" }), e(R(46, 12, 22, 34, 3), { tr: "rotate(12 57 29)" }),
    m("M4 60C14 56 26 54 36 58L62 62C71 63 71 75 62 75H44L64 77C74 78 84 72 94 62V86C80 93 64 95 50 93L4 86Z"), ln("M44 75H36", 3),
  ],
  key: () => [m(C(28, 50, 22)), m(R(46, 43, 48, 14, 3)), m(R(70, 55, 9, 16, 1)), m(R(83, 55, 9, 12, 1)), e(C(28, 50, 9))],
  bubbles: () => [
    m(C(40, 60, 32)), m(C(76, 26, 18)), m(C(82, 74, 13)),
    e(C(40, 60, 22)), e(C(76, 26, 10)), e(C(82, 74, 6)), wl("M24 52A18 18 0 0 1 38 38", 4.5), wl("M68 22A9 9 0 0 1 75 16", 3.5),
  ],
  tent: () => [
    ml("M50 14V4", 3), eo("M50 3L64 8L50 13Z"), m("M8 86L16 46L50 14L84 46L92 86Z"),
    e("M50 14L28 86H42Z"), e("M50 14L58 86H72Z"), dk("M40 86L50 62L60 86Z"),
  ],
  radiation: () => [m(C(50, 50, 42)), e(SECTOR(50, 50, 11, 36, -120, -60)), e(SECTOR(50, 50, 11, 36, 0, 60)), e(SECTOR(50, 50, 11, 36, 120, 180)), e(C(50, 50, 7))],
  radio: () => [ml("M22 34L70 8", 4), m(R(6, 32, 88, 56, 9)), e(C(32, 60, 16)), ln(C(32, 60, 8), 3), e(R(56, 44, 30, 14, 3)), ln("M64 44V58", 2.5), mi(C(62, 74, 5)), mi(C(80, 74, 5))],
  backpack: () => [
    ml("M38 14C38 4 62 4 62 14", 5), m("M20 32C20 18 32 12 50 12C68 12 80 18 80 32V86C80 90 76 92 72 92H28C24 92 20 90 20 86Z"),
    ln("M20 42H80", 3), e(R(30, 56, 40, 28, 7)), ln("M38 56V62M62 56V62", 3),
  ],
  biohazard: () => [m(C(50, 30, 21)), m(C(31, 63, 21)), m(C(69, 63, 21)), e(C(50, 28, 11)), e(C(29, 65, 11)), e(C(71, 65, 11)), mi(C(50, 52, 9)), e(C(50, 52, 4))],
  rocket: () => [
    eo("M38 72H62L50 98Z"), m("M32 50L14 72V86L32 74Z"), m("M68 50L86 72V86L68 74Z"),
    m("M50 4C67 16 74 40 69 70H31C26 40 33 16 50 4Z"), e(C(50, 36, 10)), wh(C(47, 33, 3.5)),
  ],
  door: () => [m(R(18, 6, 64, 88, 4)), e(R(27, 14, 46, 80, 2)), ln(R(34, 22, 32, 24, 2), 2.5), ln(R(34, 54, 32, 30, 2), 2.5), mi(C(64, 56, 4.5))],
  devil: () => [m("M24 38L12 4L42 26Z"), m("M76 38L88 4L58 26Z"), m(C(50, 58, 33)), eo("M32 46L47 53L32 57Z"), eo("M68 46L53 53L68 57Z"), ln("M32 70Q50 86 68 70", 4.5)],
  folder: () => [eo("M6 18H38L46 26H94V86H6Z"), m("M6 38H94L88 86H12Z"), e(R(36, 52, 28, 14, 3)), ln("M42 59H58", 2.5)],
  ruin: () => [m("M10 90V48L50 12L68 28L58 40L70 50L90 44V90Z"), ln("M50 50L44 62L54 70L48 90", 3.5), e(R(22, 58, 14, 14, 1)), e(R(66, 64, 12, 12, 1)), dk("M60 40L70 50L66 54Z")],
  // Объяснялово
  pencil: () => [m("M66 8L92 34L36 90L10 92L10 66Z"), eo("M58 16L84 42L76 50L50 24Z"), e("M10 66L36 90L10 92Z"), dk("M10 80L22 92H10Z"), wl("M24 66L62 28", 3)],
  mask: () => [
    m("M12 14C36 6 64 6 88 14C92 54 76 84 50 92C24 84 8 54 12 14Z"),
    dk("M24 40C30 32 40 32 44 42C38 48 30 48 24 40Z"), dk("M76 40C70 32 60 32 56 42C62 48 70 48 76 40Z"),
    ln("M30 64Q50 80 70 64", 5), e(E(30, 56, 7, 4)), e(E(70, 56, 7, 4)),
  ],
  smiley: () => [m(C(50, 50, 42)), e(E(26, 58, 8, 5)), e(E(74, 58, 8, 5)), dk("M30 40C30 30 42 30 42 40Z"), dk("M58 40C58 30 70 30 70 40Z"), dk("M28 58H72C70 76 60 84 50 84C40 84 30 76 28 58Z"), wh(E(36, 20, 12, 5))],
  bulb: () => [
    m("M50 6C29 6 16 22 16 40C16 54 26 61 31 72H69C74 61 84 54 84 40C84 22 71 6 50 6Z"), m(R(32, 74, 36, 9, 3)), m(R(36, 85, 28, 9, 4)),
    e("M50 15C34 15 25 27 25 40C25 50 33 56 37 64H63C67 56 75 50 75 40C75 27 66 15 50 15Z"), ln("M41 64L44 44L50 52L56 44L59 64", 3), wh(E(38, 28, 5, 9), { tr: "rotate(30 38 28)" }),
  ],
  megaphone: () => [ml("M32 64L40 90", 10), m("M8 36H28L76 10V90L28 64H8Z"), e(R(13, 41, 13, 18, 2)), e("M34 40L70 21V79L34 60Z"), ln("M84 36Q92 50 84 64", 4), ln("M90 26Q102 50 90 74", 3)],
  bubble3: () => [m("M14 10H86C90 10 94 14 94 18V64C94 68 90 72 86 72H48L24 92V72H14C10 72 6 68 6 64V18C6 14 10 10 14 10Z"), e(R(14, 18, 72, 46, 6)), tx(50, 42, 40, "3")],
  skip: () => [m("M8 18L46 50L8 82Z"), m("M44 18L82 50L44 82Z"), m(R(80, 18, 12, 64, 3)), e("M16 34L34 50L16 66Z"), e("M52 34L70 50L52 66Z")],
};

// Какое достижение — какой фигурой.
const GLYPH_OF = {
  "all.tried6": "map", "all.played10": "gamepad", "all.played50": "joystick", "all.played100": "flame", "all.played500": "volcano",
  "all.won10": "medal3", "all.won50": "medal2", "all.won100": "medal1", "all.won250": "crown",
  "monopoly.first": "dice", "monopoly.win": "trophy", "monopoly.played10": "briefcase", "monopoly.win10": "bank", "monopoly.win25": "city",
  "monopoly.set": "houses", "monopoly.sets3": "map", "monopoly.hotel": "hotel", "monopoly.props": "scroll", "monopoly.cash": "moneybag",
  "monopoly.cash2": "gem", "monopoly.jail": "bars", "monopoly.auction": "gavel", "monopoly.upgrader": "slot", "monopoly.bankrupt": "chartDown",
  "flip.first": "card", "flip.win": "trophy", "flip.played25": "coffee", "flip.win10": "tophat", "flip.win50": "crown", "flip.rounds50": "loop",
  "flip.double": "cards2", "flip.triple": "cards3", "flip.flips": "sunmoon", "flip.catch": "eyes", "flip.caught": "zipped", "flip.big": "moneybag",
  "flip.snow": "snowman", "flip.crowd": "people", "flip.dry": "ice",
  "mafia.first": "cocktail", "mafia.win": "trophy", "mafia.played25": "cigarette", "mafia.win10": "whiskey", "mafia.win50": "tophat",
  "mafia.mafia": "pistol", "mafia.don": "rose", "mafia.citizen": "flutes", "mafia.sheriff": "magnifier", "mafia.doctor": "medcross",
  "mafia.beauty": "lips", "mafia.maniac": "knife", "mafia.alive": "shield", "mafia.firstnight": "coffin", "mafia.chat": "bubble",
  "rasp.first": "card", "rasp.win": "medal1", "rasp.win10": "soap", "rasp.win50": "crown", "rasp.safe25": "sunglasses", "rasp.loser": "clown",
  "rasp.loser10": "hideface", "rasp.accuse": "magnifier", "rasp.accuse10": "scales", "rasp.false": "hushface", "rasp.close": "padlock",
  "rasp.beat": "glove", "rasp.take": "basket", "rasp.hard": "brain", "rasp.six": "stadium",
  "babah.first": "sock", "babah.win": "gradcap", "babah.played25": "bed", "babah.win10": "books", "babah.win50": "medalStar",
  "babah.safe25": "sneaker", "babah.lost": "sock", "babah.lost10": "zzz", "babah.drop": "hideface", "babah.nope": "stophand",
  "babah.dump": "givecard", "babah.keys": "key", "babah.wash": "bubbles", "babah.adult": "lips", "babah.big": "tent",
  "podval.first": "radiation", "podval.win": "trophy", "podval.played25": "radio", "podval.win10": "backpack", "podval.win30": "biohazard",
  "podval.inside": "house", "podval.inside10": "bed", "podval.ark": "rocket", "podval.out": "door", "podval.revenge": "devil",
  "podval.firstout": "boot", "podval.lot": "dice", "podval.special": "card", "podval.expose": "folder", "podval.crowd": "ruin",
  "obyasnyalovo.first": "bubble", "obyasnyalovo.win": "trophy", "obyasnyalovo.played25": "people", "obyasnyalovo.win10": "medalStar",
  "obyasnyalovo.win50": "crown", "obyasnyalovo.guess50": "bulb", "obyasnyalovo.guess300": "brain", "obyasnyalovo.explain100": "megaphone",
  "obyasnyalovo.streak5": "flame", "obyasnyalovo.streak8": "rocket", "obyasnyalovo.draw": "pencil", "obyasnyalovo.gest": "mask",
  "obyasnyalovo.emoji": "smiley", "obyasnyalovo.three": "bubble3", "obyasnyalovo.skip": "skip",
};

// Эмаль чуть светлее цвета игры — чтобы вставки не тонули в тёмном контуре.
function lighten(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * k));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}
function darken(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - k)));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}

// Оправа в стиле значков и медалей Counter-Strike 2 (гранёные щиты, крылья, шевроны и звёздные лучи).
function cs2Frame(tier, id) {
  const m = `url(#${id}m)`;
  const m2 = `url(#${id}d)`;
  const g = `url(#${id}e)`;
  const edge = "#101318";

  if (tier === 1) {
    // Бронза: тактический шестиугольный жетон с фасками и нижним шевроном.
    return (
      `<polygon points="50,6 88,24 88,64 50,94 12,64 12,24" fill="${edge}" transform="translate(0 2.5)" opacity=".38"/>` +
      `<polygon points="50,6 88,24 88,64 50,94 12,64 12,24" fill="${m}" stroke="${edge}" stroke-width="2.4" stroke-linejoin="round"/>` +
      `<polygon points="50,6 88,24 50,50 12,24" fill="#fff" opacity=".16"/>` +
      `<polygon points="50,94 88,64 50,50 12,64" fill="#000" opacity=".2"/>` +
      `<polygon points="50,15 79,29 79,61 50,84 21,61 21,29" fill="${g}" stroke="${edge}" stroke-width="1.8" stroke-linejoin="round"/>` +
      `<path d="M32 82L50 93L68 82L64 76L50 85L36 76Z" fill="${m2}" stroke="${edge}" stroke-width="1.6"/>`
    );
  }

  if (tier === 2) {
    // Серебро: крылатый пин с острым щитом и верхним гребнем (в духе пинов/рангов CS2).
    const wings =
      `<path d="M3 34L26 30L24 41L6 44Z M7 47L25 44L23 54L11 56Z M13 59L26 56L26 65L18 67Z" fill="${m}" stroke="${edge}" stroke-width="1.7" stroke-linejoin="round"/>` +
      `<path d="M97 34L74 30L76 41L94 44Z M93 47L75 44L77 54L89 56Z M87 59L74 56L74 65L82 67Z" fill="${m}" stroke="${edge}" stroke-width="1.7" stroke-linejoin="round"/>`;
    const shield = "M50 10L82 22L78 62L50 90L22 62L18 22Z";
    const inner = "M50 18L73 27L70 58L50 80L30 58L27 27Z";
    return (
      wings +
      `<path d="${shield}" transform="translate(0 2.5)" fill="${edge}" opacity=".35"/>` +
      `<path d="${shield}" fill="${m}" stroke="${edge}" stroke-width="2.2" stroke-linejoin="round"/>` +
      `<path d="M50 10L82 22L50 50L18 22Z" fill="#fff" opacity=".2"/>` +
      `<path d="${inner}" fill="${g}" stroke="${edge}" stroke-width="1.8" stroke-linejoin="round"/>` +
      `<polygon points="50,6 57,14 50,18 43,14" fill="#fff" stroke="${edge}" stroke-width="1.4"/>`
    );
  }

  if (tier === 3) {
    // Золото: золотой орден CS2 с распахнутыми крыльями, звездой-подложкой и шевронами.
    const wings =
      `<path d="M2 24L30 28L27 38L5 34Z M5 38L28 40L26 49L9 47Z M11 51L28 52L27 60L16 59Z M18 63L30 62L32 70L24 71Z" fill="${m}" stroke="${edge}" stroke-width="1.7" stroke-linejoin="round"/>` +
      `<path d="M98 24L70 28L73 38L95 34Z M95 38L72 40L74 49L91 47Z M89 51L72 52L73 60L84 59Z M82 63L70 62L68 70L76 71Z" fill="${m}" stroke="${edge}" stroke-width="1.7" stroke-linejoin="round"/>`;
    const starBack = STAR(50, 50, 40, 25, 8);
    return (
      wings +
      `<path d="${starBack}" fill="${m2}" stroke="${edge}" stroke-width="2" stroke-linejoin="round"/>` +
      `<circle cx="50" cy="50" r="30" fill="${m}" stroke="${edge}" stroke-width="2.2"/>` +
      `<circle cx="50" cy="50" r="23" fill="${g}" stroke="${edge}" stroke-width="1.8"/>` +
      `<path d="M35 84L50 95L65 84L61 78L50 86L39 78Z" fill="${m}" stroke="${edge}" stroke-width="1.6"/>`
    );
  }

  // Алмаз (tier 4): 12-лучевой бриллиантовый орден Service Medal / Global Elite с острыми крыльями.
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6 - Math.PI / 2;
    const r = i % 2 === 0 ? 48 : 40;
    return `<path d="${poly([[50, 50], pt(22, a - 0.16), pt(r, a), pt(22, a + 0.16)])}" fill="${i % 2 ? m2 : m}" stroke="${edge}" stroke-width="1.3" stroke-linejoin="round"/>`;
  }).join("");
  const wings =
    `<path d="M2 22L28 30L24 41L4 34Z M5 41L26 45L24 55L10 52Z" fill="${m}" stroke="${edge}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M98 22L72 30L76 41L96 34Z M95 41L74 45L76 55L90 52Z" fill="${m}" stroke="${edge}" stroke-width="1.6" stroke-linejoin="round"/>`;
  return (
    wings +
    rays +
    `<polygon points="50,17 77,33 77,67 50,83 23,67 23,33" fill="${m}" stroke="${edge}" stroke-width="2.2" stroke-linejoin="round"/>` +
    `<polygon points="50,23 71,36 71,64 50,77 29,64 29,36" fill="${g}" stroke="${edge}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<polygon points="50,23 71,36 50,50 29,36" fill="#fff" opacity=".2"/>`
  );
}

// 3D-медали в стиле CS2 (нарезанные PNG из ./medals/).
const MEDAL_IMG = {
  "all.tried6": "all-map", "all.tried7": "all-tried7", "all.played10": "all-gamepad", "all.played50": "all-joystick",
  "all.played100": "all-flame", "all.played500": "all-volcano", "all.played1000": "all-played1000",
  "all.won10": "all-medal3", "all.won50": "all-medal2", "all.won100": "all-medal1", "all.won250": "all-crown", "all.won500": "all-won500",
  "all.dev": "dev-diamond",

  "monopoly.first": "monopoly-dice", "monopoly.win": "trophy-blue", "monopoly.played10": "monopoly-briefcase", "monopoly.played50": "monopoly-played50",
  "monopoly.win10": "monopoly-bank", "monopoly.win25": "monopoly-city", "monopoly.set": "monopoly-houses",
  "monopoly.sets3": "all-map", "monopoly.hotel": "monopoly-hotel", "monopoly.props": "monopoly-scroll",
  "monopoly.cash": "monopoly-moneybag", "monopoly.cash2": "monopoly-gem", "monopoly.cash3": "monopoly-cash3", "monopoly.jail": "monopoly-bars", "monopoly.jail5": "monopoly-jail5",
  "monopoly.auction": "monopoly-gavel", "monopoly.upgrader": "monopoly-upgrader", "monopoly.bankrupt": "monopoly-bankrupt",

  "flip.first": "flip-card", "flip.win": "flip-trophy", "flip.played25": "flip-coffee",
  "flip.win10": "flip-tophat", "flip.win50": "flip-crown", "flip.rounds50": "flip-loop",
  "flip.double": "flip-cards2", "flip.triple": "flip-cards3", "flip.flips": "flip-sunmoon", "flip.flips100": "flip-flips100",
  "flip.catch": "flip-eyes", "flip.catch10": "flip-catch10", "flip.caught": "flip-zipped", "flip.big": "flip-moneybag",
  "flip.snow": "flip-snowman", "flip.crowd": "flip-people", "flip.dry": "flip-ice",

  "mafia.first": "mafia-cocktail", "mafia.win": "trophy-blue", "mafia.played25": "mafia-detective",
  "mafia.win10": "mafia-cocktail", "mafia.win50": "flip-tophat", "mafia.mafia": "mafia-pistol", "mafia.mafia10": "mafia-mafia10",
  "mafia.don": "mafia-rose", "mafia.citizen": "mafia-flutes", "mafia.sheriff": "monopoly-magnifier",
  "mafia.doctor": "mafia-medcross", "mafia.beauty": "babah-adult", "mafia.maniac": "mafia-knife",
  "mafia.alive": "mafia-detective", "mafia.firstnight": "mafia-coffin", "mafia.chat": "alias-megaphone", "mafia.chat500": "mafia-chat500",

  "rasp.first": "flip-card", "rasp.win": "all-medal1", "rasp.win10": "babah-wash",
  "rasp.win50": "all-crown", "rasp.safe25": "mafia-detective", "rasp.loser": "flip-eyes",
  "rasp.loser10": "babah-drop", "rasp.accuse": "monopoly-magnifier", "rasp.accuse10": "monopoly-scales",
  "rasp.false": "flip-zipped", "rasp.close": "monopoly-padlock", "rasp.beat": "babah-nope",
  "rasp.take": "podval-backpack", "rasp.hard": "alias-bulbbrain", "rasp.six": "flip-people",

  "babah.first": "babah-sock", "babah.win": "babah-gradcap", "babah.played25": "babah-bed",
  "babah.win10": "babah-books", "babah.win50": "babah-medalstar", "babah.safe25": "babah-sneaker",
  "babah.lost": "babah-lost", "babah.lost10": "babah-zzz", "babah.drop": "babah-drop",
  "babah.nope": "babah-nope", "babah.nope50": "babah-nope50", "babah.dump": "babah-dump", "babah.dump100": "babah-dump100", "babah.keys": "babah-keys",
  "babah.wash": "babah-wash", "babah.wash30": "babah-wash30", "babah.adult": "babah-adult", "babah.big": "babah-big",

  "podval.first": "podval-radiation", "podval.win": "trophy-blue", "podval.played25": "podval-radio",
  "podval.win10": "podval-backpack", "podval.win30": "podval-biohazard", "podval.inside": "monopoly-houses",
  "podval.inside10": "babah-bed", "podval.ark": "podval-rocket", "podval.out": "podval-vault",
  "podval.revenge": "mafia-knife", "podval.firstout": "babah-sneaker", "podval.lot": "monopoly-dice",
  "podval.special": "cards-gold", "podval.special25": "podval-special25", "podval.expose": "monopoly-scroll", "podval.crowd": "podval-radiation",

  "obyasnyalovo.first": "alias-megaphone", "obyasnyalovo.win": "flip-trophy", "obyasnyalovo.played25": "flip-people",
  "obyasnyalovo.win10": "babah-medalstar", "obyasnyalovo.win50": "flip-crown", "obyasnyalovo.guess50": "alias-bulbbrain",
  "obyasnyalovo.guess300": "alias-bulbbrain", "obyasnyalovo.explain100": "alias-megaphone", "obyasnyalovo.explain500": "alias-explain500", "obyasnyalovo.streak5": "all-flame",
  "obyasnyalovo.streak8": "podval-rocket", "obyasnyalovo.draw": "monopoly-scroll", "obyasnyalovo.gest": "alias-megaphone",
  "obyasnyalovo.emoji": "flip-bolt", "obyasnyalovo.three": "flip-cards3", "obyasnyalovo.skip": "flip-bolt",
};

// ach — запись из ACHIEVEMENTS. Возвращает строку <img> (3D CS2 PNG) или <svg> (резерв).
export function medalSvg(ach, { size = 64, title = true } = {}) {
  const imgKey = ach.service ? `service-${ach.service}` : MEDAL_IMG[ach.id];
  if (imgKey) {
    const src = new URL(`./medals/${imgKey}.png`, import.meta.url).href;
    const alt = esc(ach.name || "");
    const ttl = title ? ` title="${alt}"` : "";
    return `<img class="lc-medal lc-tier-${ach.tier || 1}" src="${src}" width="${size}" height="${size}" alt="${alt}"${ttl} style="object-fit:contain;display:inline-block;vertical-align:middle" loading="lazy" decoding="async" />`;
  }
  if (ach.service) return serviceSvg(ach, size, title);
  const game = GAMES[ach.game] || GAMES.all;
  const met = METALS[ach.tier] || METALS[1];
  const parts = (GLYPHS[GLYPH_OF[ach.id]] || GLYPHS.medalStar)();
  const id = "lcm" + ++uid;
  const enamelTop = lighten(game.enamel, 0.34);
  const enamelMid = lighten(game.enamel, 0.08);
  const enamelBot = darken(game.enamel, 0.32);
  const tr = (p) => (p.tr ? ` transform="${p.tr}"` : "");
  const OUT = 3.2; // тонкий чёткий тактический контур вместо жирного мультяшного
  let outline = "";
  let body = "";
  for (const p of parts) {
    if (p.o) {
      outline += p.k === "ml"
        ? `<path d="${p.d}"${tr(p)} fill="none" stroke-width="${p.w + OUT}"/>`
        : `<path d="${p.d}"${tr(p)} stroke-width="${OUT}"/>`;
    }
    if (p.k === "m") {
      body += `<path d="${p.d}"${tr(p)} fill="url(#${id}m)"${p.o ? "" : ` stroke="#101318" stroke-width="1.6"`}/>`;
    } else if (p.k === "ml") body += `<path d="${p.d}"${tr(p)} fill="none" stroke="url(#${id}m)" stroke-width="${p.w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    else if (p.k === "e") body += `<path d="${p.d}"${tr(p)} fill="url(#${id}e)"${p.op ? ` opacity="${p.op}"` : ""}${p.o ? "" : ` stroke="#101318" stroke-width="1.6" stroke-linejoin="round"`}/>`;
    else if (p.k === "d") body += `<path d="${p.d}"${tr(p)} fill="#101318"/>`;
    else if (p.k === "k") body += `<path d="${p.d}"${tr(p)} fill="none" stroke="#101318" stroke-width="${p.w}" stroke-linecap="round" stroke-linejoin="round"${p.dash ? ` stroke-dasharray="${p.dash}"` : ""}/>`;
    else if (p.k === "w") body += `<path d="${p.d}"${tr(p)} fill="#fff" opacity=".7"/>`;
    else if (p.k === "wl") body += `<path d="${p.d}"${tr(p)} fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="${p.w}" stroke-linecap="round"/>`;
    else if (p.k === "t")
      body += `<text x="${p.x}" y="${p.y}" text-anchor="middle" dominant-baseline="central" font-size="${p.s}" font-weight="900" font-family="'Arial Black','Segoe UI',system-ui,sans-serif" fill="${p.fill}" stroke="#101318" stroke-width="${p.fill === INK ? 0 : 1.2}" paint-order="stroke">${esc(p.text)}</text>`;
  }
  const sparkle =
    ach.tier === 4
      ? `<g fill="#fff" stroke="#101318" stroke-width=".9"><path d="${STAR(87, 13, 8, 2.2, 4)}"/><path d="${STAR(13, 86, 6, 1.8, 4)}"/></g>`
      : "";
  const sc = ach.tier === 4 ? 0.42 : ach.tier === 3 ? 0.44 : 0.48;
  return (
    `<svg class="lc-medal lc-tier-${ach.tier}" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${esc(ach.name)}">` +
    (title ? `<title>${esc(ach.name)}</title>` : "") +
    `<defs>` +
    `<linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${met[0]}"/><stop offset=".35" stop-color="${met[1]}"/><stop offset=".75" stop-color="${met[2]}"/><stop offset="1" stop-color="${met[3]}"/></linearGradient>` +
    `<linearGradient id="${id}d" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${met[1]}"/><stop offset=".6" stop-color="${met[2]}"/><stop offset="1" stop-color="${met[3]}"/></linearGradient>` +
    `<radialGradient id="${id}e" cx="45%" cy="35%" r="65%"><stop offset="0" stop-color="${enamelTop}"/><stop offset=".55" stop-color="${enamelMid}"/><stop offset="1" stop-color="${enamelBot}"/></radialGradient>` +
    `</defs>` +
    cs2Frame(ach.tier, id) +
    `<g transform="translate(50 50) scale(${sc}) translate(-50 -50)">` +
    `<g fill="#101318" stroke="#101318" stroke-linejoin="round" stroke-linecap="round">${outline}</g>` +
    body +
    `</g>` +
    sparkle +
    `</svg>`
  );
}
