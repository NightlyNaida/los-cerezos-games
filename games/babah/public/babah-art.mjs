// Рисунки карт «Носка судьбы». SVG, viewBox 0 0 200 200: комиксная манера —
// толстый контур, светотень (освещённая часть + тень снизу-справа), блики, растровые точки.
const INK = "#1c1210";
let UID = 0;
const uid = () => `ls${++UID}`;

// ---------- Формы ----------
const E = (cx, cy, rx, ry = rx) => `M${cx - rx} ${cy} A${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
const R = (x, y, w, h, r = 0) =>
  `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`;

// Закрашенная форма со светотенью: тень снизу-справа, свет сверху-слева, блик, контур.
// c = [свет, тень] или цвет-строка (тень посчитается темнее).
function cel(d, c, o = {}) {
  const [lit, dark] = Array.isArray(c) ? c : [c, shadeOf(c)];
  const id = uid();
  const dx = o.dx ?? -5;
  const dy = o.dy ?? -5;
  const sw = o.sw ?? 3;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath>
    <path d="${d}" fill="${dark}"/>
    <g clip-path="url(#${id})"><path d="${d}" fill="${lit}" transform="translate(${dx} ${dy})"/>${o.inner || ""}${
      o.hi === false ? "" : `<path d="${d}" fill="#fff" opacity="${o.hiOp ?? 0.22}" transform="translate(${dx * 2.4} ${dy * 2.4})"/>`
    }</g>
    ${sw ? `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>` : ""}`;
}
function shadeOf(hex, k = 0.72) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s) => Math.round(((n >> s) & 255) * k);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}
const line = (d, w = 3, col = INK, extra = "") => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const fillPath = (d, col, extra = "") => `<path d="${d}" fill="${col}" ${extra}/>`;
// Растровые точки внутри формы (комиксная тень).
function dots(d, col = INK, op = 0.18, step = 6, r = 1.3) {
  const id = uid();
  const pid = uid();
  return `<pattern id="${pid}" width="${step}" height="${step}" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="${step / 2}" cy="${step / 2}" r="${r}" fill="${col}"/></pattern>
    <clipPath id="${id}"><path d="${d}"/></clipPath><rect x="0" y="0" width="200" height="200" fill="url(#${pid})" opacity="${op}" clip-path="url(#${id})"/>`;
}
const shadow = (cx = 100, cy = 188, rx = 70, ry = 8) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#000" opacity=".22"/>`;
const svg = (body) => `<svg class="ham-svg" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
const g = (t, body) => `<g transform="${t}">${body}</g>`;

// ---------- Кожа, волосы, одежда ----------
const SKIN = ["#ffd9c2", "#e8a586"];
const SKIN2 = ["#f3c09c", "#cf8b66"];
const HAIR_BROWN = ["#7a4424", "#4a2512"];
const HAIR_BLOND = ["#ffd45e", "#d99a22"];
const HOODIE = ["#4d8ff0", "#2c5fb8"];

// ---------- Лицо ----------
// Глаза: тип, цвет радужки, ресницы.
function eye(x, y, type, iris = "#5a8f3a", lashes = false, flip = 1) {
  const lash = lashes ? line(`M${x - 8 * flip} ${y - 6} l${-4 * flip} -3 M${x - 5 * flip} ${y - 8} l${-2 * flip} -4 M${x - 1 * flip} ${y - 9} l0 -4`, 2) : "";
  switch (type) {
    case "shock":
      return `<path d="${E(x, y, 8.5, 10)}" fill="#fff"/><path d="M${x - 8.5} ${y} Q${x - 8} ${y - 10.5} ${x} ${y - 10.5} Q${x + 8} ${y - 10.5} ${x + 8.5} ${y} Q${x + 5} ${y - 7} ${x} ${y - 7.5} Q${x - 5} ${y - 7} ${x - 8.5} ${y} Z" fill="${INK}"/><circle cx="${x}" cy="${y + 1.5}" r="2.6" fill="${INK}"/><circle cx="${x + 0.8}" cy="${y + 0.6}" r=".9" fill="#fff"/>${line(`M${x - 6} ${y + 10} Q${x} ${y + 12} ${x + 6} ${y + 10}`, 1.4, INK, `opacity=".6"`)}${lash}`;
    case "closed":
      return `${line(`M${x - 8} ${y} Q${x} ${y + 6} ${x + 8} ${y}`, 2.8)}${lashes ? line(`M${x - 6} ${y + 3} l-2 4 M${x} ${y + 4.5} l0 4 M${x + 6} ${y + 3} l2 4`, 1.8) : ""}`;
    case "happy":
      return line(`M${x - 8} ${y + 3} Q${x} ${y - 6} ${x + 8} ${y + 3}`, 2.8) + lash;
    case "sly":
      return `<path d="${E(x, y + 1, 8, 6)}" fill="#fff" stroke="${INK}" stroke-width="2.4"/><circle cx="${x + 3 * flip}" cy="${y + 2.5}" r="4" fill="${iris}"/><circle cx="${x + 3 * flip}" cy="${y + 2.5}" r="2" fill="${INK}"/><circle cx="${x + 4 * flip}" cy="${y + 1}" r="1" fill="#fff"/>
        <path d="M${x - 10} ${y - 1} Q${x} ${y - 5} ${x + 10} ${y - 1} L${x + 10} ${y + 1.5} Q${x} ${y - 1} ${x - 10} ${y + 1.5} Z" fill="${INK}"/>${lash}`;
    case "squeeze":
      return line(`M${x - 7 * (x < 0 ? 1 : -1)} ${y - 5} L${x + 6 * (x < 0 ? 1 : -1)} ${y} L${x - 7 * (x < 0 ? 1 : -1)} ${y + 5}`, 3);
    case "blind":
      return "";
    default:
      return `<path d="${E(x, y + 1, 6.5, 7.5)}" fill="#fff"/><circle cx="${x + 1.5 * flip}" cy="${y + 2}" r="4.4" fill="${iris}"/><circle cx="${x + 1.5 * flip}" cy="${y + 2}" r="2.2" fill="${INK}"/><circle cx="${x + 3 * flip}" cy="${y}" r="1.4" fill="#fff"/>
        <path d="M${x - 7.5} ${y + 1} Q${x - 7} ${y - 7.5} ${x} ${y - 7} Q${x + 7} ${y - 7.5} ${x + 7.5} ${y + 1} Q${x + 4} ${y - 4} ${x} ${y - 4.5} Q${x - 4} ${y - 4} ${x - 7.5} ${y + 1} Z" fill="${INK}"/>
        ${line(`M${x - 5} ${y + 8} Q${x} ${y + 9.5} ${x + 5} ${y + 8}`, 1.4, INK, 'opacity=".6"')}${lash}`;
  }
}
const BROWS = {
  up: (c) => line("M-24 -22 Q-15 -30 -6 -24 M6 -24 Q15 -30 24 -22", 4, c),
  angry: (c) => line("M-25 -26 L-6 -18 M25 -26 L6 -18", 4.5, c),
  worried: (c) => line("M-24 -18 Q-15 -24 -6 -26 M6 -26 Q15 -24 24 -18", 4, c),
  flat: (c) => line("M-23 -22 H-7 M7 -22 H23", 4, c),
  smug: (c) => line("M-24 -21 Q-15 -25 -6 -21 M6 -25 Q15 -30 24 -24", 4, c),
};
const MOUTHS = {
  smile: `<path d="M-12 18 Q0 28 12 18" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
  grin: `<path d="M-15 15 Q0 34 15 15 Z" fill="#7a1f24" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M-13 16 Q0 20 13 16 L12 19 Q0 23 -12 19 Z" fill="#fff"/><path d="M-6 26 Q0 22 6 26 Q0 29 -6 26Z" fill="#e05a6a"/>`,
  shock: `<path d="${E(0, 22, 7, 9)}" fill="#7a1f24" stroke="${INK}" stroke-width="2.6"/><path d="M-4 28 Q0 24 4 28 Q0 30 -4 28Z" fill="#e05a6a"/>`,
  o: `<path d="${E(0, 21, 3.6, 4)}" fill="#7a1f24" stroke="${INK}" stroke-width="2.4"/>`,
  flat: line("M-9 20 Q0 19 9 21", 3),
  frown: line("M-11 24 Q0 15 11 24", 3),
  smirk: line("M-10 20 Q2 25 12 15", 3),
  drool: `<path d="M-6 19 Q0 22 6 19" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="M4 21 Q6 30 3 34 Q1 30 3 22 Z" fill="#bfe8ff" stroke="${INK}" stroke-width="1.4"/>`,
  tongue: `<path d="M-12 17 Q0 22 12 16" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><path d="M-3 19 Q-4 30 3 30 Q9 29 7 18 Z" fill="#ef6f80" stroke="${INK}" stroke-width="2.2"/>`,
  lips: `<path d="M-10 19 Q-5 15 0 17 Q5 15 10 19 Q5 25 0 25 Q-5 25 -10 19 Z" fill="#d81e3c" stroke="${INK}" stroke-width="2"/><path d="M-9 19.5 Q0 21 9 19.5" stroke="#7a0f1f" stroke-width="1.4" fill="none"/><path d="M-4 17.5 q2 -.8 4 0" stroke="#fff" stroke-width="1.2" opacity=".7" fill="none"/>`,
  whistle: `<path d="${E(4, 20, 3.4, 3.8)}" fill="#7a1f24" stroke="${INK}" stroke-width="2.4"/>`,
};

// Голова в локальных координатах: центр (0,0), высота ~90.
const FACE_D = "M-34 -8 C-36 -44 36 -44 34 -8 C34 20 20 40 0 42 C-20 40 -34 20 -34 -8 Z";
const HAIR = {
  // Сёма: взъерошенные пряди.
  messy: (c) =>
    cel("M-38 -4 C-46 -30 -30 -54 -8 -50 L-2 -62 L6 -50 L18 -60 L20 -46 Q38 -46 38 -22 L40 -6 Q34 -20 26 -26 Q14 -18 0 -28 Q-14 -18 -26 -26 Q-32 -16 -38 -4 Z", c, { sw: 3, dx: -4, dy: -4 }) +
    line("M-20 -40 Q-12 -34 -6 -40 M6 -44 Q12 -36 20 -40", 2, "#fff", 'opacity=".35"'),
  // Варя: пышные кудри.
  curls: (c) =>
    [[-34, -26, 14], [-20, -44, 15], [2, -50, 16], [24, -42, 15], [36, -22, 13], [-40, 0, 11], [40, 2, 11], [-38, 22, 10], [38, 24, 10]]
      .map(([x, y, r]) => cel(E(x, y, r), c, { sw: 2.6, dx: -3, dy: -3 }))
      .join(""),
  curlsBack: (c) => [[-40, 30, 12], [40, 32, 12], [-30, 44, 10], [30, 44, 10]].map(([x, y, r]) => cel(E(x, y, r), c, { sw: 2.6, dx: -3, dy: -3 })).join(""),
  // Пышная укладка (дама лёгкого поведения).
  big: (c) =>
    cel("M-46 30 C-60 -10 -40 -64 0 -58 C44 -64 62 -10 46 30 Q40 6 30 -6 Q20 -26 0 -24 Q-24 -26 -32 -6 Q-40 6 -46 30 Z", c, { sw: 3 }) +
    line("M-30 -40 Q-10 -52 14 -44 M-40 -10 Q-34 -30 -20 -36", 2.4, "#fff", 'opacity=".35"'),
  // Мама: бигуди и платок.
  curlers: (c) =>
    cel("M-36 -6 C-40 -40 -20 -50 0 -50 C20 -50 40 -40 36 -6 Q28 -24 0 -26 Q-28 -24 -36 -6 Z", c, { sw: 3 }) +
    [[-26, -44], [-8, -54], [10, -54], [28, -44]].map(([x, y]) => cel(R(x - 7, y - 6, 14, 12, 5), ["#ff8fc0", "#d4508e"], { sw: 2.4, dx: -2, dy: -2 })).join(""),
  // Колпак соседа.
  nightcap: () =>
    cel("M-36 -14 Q-30 -54 10 -50 Q40 -48 56 -20 Q62 -6 54 4 Q46 -16 30 -26 Q0 -30 -36 -14 Z", ["#8fb7ff", "#4f73c4"], { sw: 3 }) +
    cel(E(56, 8, 8), ["#fff", "#cfd6e4"], { sw: 2.6 }) +
    cel("M-38 -12 Q0 -32 36 -24 L36 -16 Q0 -24 -38 -4 Z", ["#fff", "#cfd6e4"], { sw: 2.6 }),
};

// Голова. o: hair, hairColor, skin, eyes, brows, mouth, stubble, iris, lashes, blush, makeup, earrings, look (1 / -1).
function head(o = {}) {
  const skin = o.skin || SKIN;
  const hc = o.hairColor || HAIR_BROWN;
  const back = o.hair === "curls" ? HAIR.curlsBack(hc) : "";
  const ears = o.hair === "big" || o.hair === "curls" ? "" : cel(E(-35, 4, 7, 10), skin, { sw: 2.6, dx: -2, dy: -2, hi: false }) + cel(E(35, 4, 7, 10), skin, { sw: 2.6, dx: -2, dy: -2, hi: false });
  const stubble = o.stubble
    ? (() => {
        const id = uid();
        const pid = uid();
        return `<pattern id="${pid}" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="#4a2512"/></pattern><clipPath id="${id}"><path d="M-30 10 Q-26 40 0 42 Q26 40 30 10 Q16 26 0 24 Q-16 26 -30 10 Z"/></clipPath><rect x="-40" y="0" width="80" height="50" fill="url(#${pid})" opacity=".5" clip-path="url(#${id})"/>`;
      })()
    : "";
  const look = o.look || 1;
  const eyes = o.eyes === "blind" ? "" : eye(-14, -4, o.eyes, o.iris, o.lashes, look) + eye(14, -4, o.eyes === "wink" ? "closed" : o.eyes, o.iris, o.lashes, look);
  const makeup = o.makeup ? `<path d="M-23 -10 Q-14 -18 -5 -10 Q-14 -14 -23 -10 Z" fill="#9b4dd6" opacity=".55"/><path d="M5 -10 Q14 -18 23 -10 Q14 -14 5 -10 Z" fill="#9b4dd6" opacity=".55"/>` : "";
  const nose = o.bigNose
    ? `<path d="M-9 15 Q-4 21 0 17 Q4 21 9 15 Q6 10 2 9" fill="${skin[1]}" opacity=".45"/>${line("M-1 0 Q-5 10 -9 14 Q-5 20 0 16 Q5 20 9 14 Q7 11 4 10", 2.6)}<circle cx="-3" cy="10" r="1.6" fill="#fff" opacity=".7"/>`
    : line("M2 4 Q6 12 1 15", 2.6);
  return `${back}${ears}${cel(FACE_D, skin, { sw: 3.2, hiOp: 0.18 })}${stubble}
    <ellipse cx="-22" cy="12" rx="7" ry="4" fill="#ff7f95" opacity="${o.blush ?? 0.35}"/><ellipse cx="22" cy="12" rx="7" ry="4" fill="#ff7f95" opacity="${o.blush ?? 0.35}"/>
    ${makeup}${eyes}${o.brows ? BROWS[o.brows](o.browColor || shadeOf(hc[1], 0.8)) : ""}${nose}${MOUTHS[o.mouth || "smile"]}
    ${o.kiss ? `<g transform="translate(22 14) rotate(-20)"><path d="M-7 0 Q-3 -5 0 -2 Q3 -5 7 0 Q3 5 0 5 Q-3 5 -7 0 Z" fill="#d81e3c"/><path d="M-6 0 H6" stroke="#8a0f22" stroke-width="1"/></g>` : ""}
    ${o.hair && o.hair !== "none" ? HAIR[o.hair](hc) : ""}
    ${o.earrings ? cel(E(-36, 22, 4.5), ["#ffd54a", "#c99112"], { sw: 2 }) + cel(E(36, 22, 4.5), ["#ffd54a", "#c99112"], { sw: 2 }) : ""}
    ${o.blindfold ? cel("M-42 -14 Q0 -22 42 -14 L42 0 Q0 -8 -42 0 Z", ["#2b2b3a", "#14141c"], { sw: 2.6 }) + line("M42 -8 Q52 -2 50 10 M42 -6 Q56 -8 58 2", 3.5, "#2b2b3a") : ""}
    ${o.sweat ? `<path d="M-40 -20 q-7 10 0 14 q7 -4 0 -14 z" fill="#8fd3ff" stroke="${INK}" stroke-width="2"/><path d="M42 -30 q-6 8 0 11 q6 -3 0 -11 z" fill="#8fd3ff" stroke="${INK}" stroke-width="2"/>` : ""}`;
}

// Торс в толстовке (локально: шея у (0,40), ширина ~110).
function hoodie(c = HOODIE, o = {}) {
  const d = "M-56 130 Q-60 74 -30 58 Q-14 50 0 52 Q14 50 30 58 Q60 74 56 130 Z";
  return `${cel(d, c, { sw: 3.2 })}
    ${cel("M-28 58 Q0 78 28 58 Q18 52 0 52 Q-18 52 -28 58 Z", [shadeOf(c[0], 0.85), c[1]], { sw: 2.6, hi: false })}
    ${line("M-8 66 Q-10 80 -12 88 M8 66 Q10 80 12 88", 2.4)}${cel(E(-12, 90, 2.6), ["#fff", "#ccc"], { sw: 1.6, hi: false })}${cel(E(12, 90, 2.6), ["#fff", "#ccc"], { sw: 1.6, hi: false })}
    ${line("M-36 100 Q-30 112 -38 124 M36 96 Q30 108 38 120", 2, INK, 'opacity=".5"')}
    ${o.hole ? cel(E(30, 108, 6, 4), SKIN, { sw: 2, hi: false }) : ""}`;
}
// Халат мамы.
function robe() {
  const d = "M-56 130 Q-60 74 -30 58 Q-14 50 0 52 Q14 50 30 58 Q60 74 56 130 Z";
  return `${cel(d, ["#ff9ec7", "#d6609a"], { sw: 3.2, inner: [20, 40, 60, 80, 100, 120].map((y) => `<circle cx="-30" cy="${y}" r="4" fill="#fff" opacity=".5"/><circle cx="10" cy="${y + 10}" r="4" fill="#fff" opacity=".5"/><circle cx="40" cy="${y - 6}" r="4" fill="#fff" opacity=".5"/>`).join("") })}
    ${line("M-26 58 L0 100 L26 58", 3)}${cel("M-30 96 H30 V106 H-30 Z", ["#d6609a", "#a3406f"], { sw: 2.4, hi: false })}`;
}
const neck = (skin = SKIN) => cel("M-12 30 H12 V58 Q0 64 -12 58 Z", skin, { sw: 2.8, hi: false });

// Рука: от плеча (x1,y1) к кисти (x2,y2), рукав цвета c, кисть — ладонь/кулак/указатель.
function arm(x1, y1, x2, y2, c = HOODIE, hand = "palm", rot = 0, s = 1) {
  const mx = (x1 + x2) / 2 + (y2 - y1) * 0.12;
  const my = (y1 + y2) / 2 - (x2 - x1) * 0.12;
  const d = `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`;
  return `${line(d, 22, INK)}${line(d, 16.5, c[0])}${line(d, 6, c[1], `opacity=".5" transform="translate(2 3)"`)}${handShape(x2, y2, hand, rot, s)}`;
}
function handShape(x, y, type = "palm", rot = 0, s = 1) {
  const f = (d) => cel(d, SKIN, { sw: 2.4, dx: -1.5, dy: -1.5, hi: false });
  let body;
  if (type === "fist") body = f(E(0, 0, 10, 9)) + line("M-6 -3 q2 -3 4 0 q2 -3 4 0 q2 -3 4 0", 1.8);
  else if (type === "point")
    body = f(E(0, 0, 10, 9)) + f(R(4, -4, 20, 7, 3.5)) + line("M-6 -2 q2 -3 4 0 q2 -3 4 0", 1.8);
  else if (type === "hold") body = f(E(0, 0, 10, 9)) + line("M-7 -4 Q0 -8 7 -4", 2);
  else
    body =
      [-7, -2.5, 2.5, 7].map((dx, i) => f(R(dx - 2.4, -18 + (i % 3 ? -2 : 0), 4.8, 14, 2.4))).join("") +
      f(R(-12, -8, 6, 12, 3)) +
      f(E(0, 0, 10.5, 9.5));
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${body}</g>`;
}

// Сёма и Варя — по умолчанию.
const sema = (o = {}) => `${o.body === false ? "" : hoodie(o.hoodie || HOODIE, o)}${neck()}${head({ hair: "messy", stubble: true, bigNose: true, iris: "#6a8f3a", ...o })}`;
const varya = (o = {}) =>
  `${o.body === false ? "" : hoodie(o.top || ["#ff6f91", "#c8406a"])}${neck()}${head({ hair: "curls", hairColor: HAIR_BLOND, iris: "#3a8fd0", lashes: true, mouth: "lips", earrings: true, browColor: "#a86a12", ...o })}`;

// ---------- Предметы ----------
function playingCard(x, y, rot = 0, s = 1, face = null) {
  const d = R(-14, -20, 28, 40, 4);
  const inner = face
    ? `<path d="${R(-10, -16, 20, 32, 2)}" fill="none" stroke="#d6c7a0" stroke-width="1.5"/>${face}`
    : `<path d="${R(-10, -16, 20, 32, 2.5)}" fill="none" stroke="#f3cf63" stroke-width="2"/><path d="M-4 -8 h8 v10 q0 5 6 6 v4 h-14 z" fill="#f3cf63" transform="scale(.8)"/>`;
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${cel(d, face ? ["#fffdf4", "#e0d6bb"] : ["#2f5fb0", "#1d3c78"], { sw: 2.6, dx: -2, dy: -2 })}${inner}</g>`;
}
// Полосатый носок с дыркой (локально ~ 0..100 по ширине, носок смотрит вправо).
function sockItem(o = {}) {
  const d = "M20 0 H64 V70 Q64 82 76 86 L104 94 Q126 102 118 122 Q110 140 88 134 L34 120 Q12 114 16 92 Z";
  const id = uid();
  const knit = Array.from({ length: 12 }, (_, i) => line(`M${24 + i * 8} 4 V140`, 1.2, "#000", 'opacity=".06"')).join("");
  return `${cel(d, o.c || ["#fbfbf6", "#cfcfc4"], { sw: 3.4, inner: `${knit}<path d="M14 10 H70 V20 H14 Z" fill="#e5483a"/><path d="M14 28 H70 V38 H14 Z" fill="#3a7be0"/><path d="M14 10 H70 V14 H14 Z" fill="#fff" opacity=".3"/>` })}
    ${line("M20 0 H64", 4)}${cel(R(17, -6, 50, 10, 4), ["#fbfbf6", "#cfcfc4"], { sw: 3, hi: false })}
    <clipPath id="${id}"><path d="${d}"/></clipPath>
    <g clip-path="url(#${id})"><path d="M40 112 Q36 98 52 96 Q66 98 62 114 Z" fill="#b8b0a0" opacity=".55"/><path d="M84 118 Q82 108 92 108" stroke="#9c9484" stroke-width="2" fill="none"/></g>
    ${cel(E(104, 116, 12, 9), SKIN, { sw: 2.6, dx: -2, dy: -2 })}
    ${cel(E(110, 112, 4.5, 3.5), ["#fff3ea", "#e9c2ad"], { sw: 1.6, hi: false })}
    ${line("M96 108 l-2 -5 M100 107 l-1 -6 M106 106 l1 -5", 1.6)}
    ${line("M93 116 l-6 -3 M94 122 l-7 1", 1.6, INK, 'opacity=".7"')}`;
}
const stinkCloud = (x, y, s = 1) =>
  g(`translate(${x} ${y}) scale(${s})`, `${line("M0 0 q-10 -12 0 -24 q10 -12 0 -26", 6, "#6fb33a")}${line("M18 4 q-10 -12 0 -24 q10 -12 0 -26", 6, "#8fd14f")}${line("M0 0 q-10 -12 0 -24 q10 -12 0 -26", 2, "#d8f5a8")}`);
const fly = (x, y, r = 0) =>
  g(`translate(${x} ${y}) rotate(${r})`, `<ellipse cx="-4" cy="-5" rx="5" ry="3.5" fill="#dff3ff" stroke="${INK}" stroke-width="1.4" opacity=".9"/><ellipse cx="4" cy="-5" rx="5" ry="3.5" fill="#dff3ff" stroke="${INK}" stroke-width="1.4" opacity=".9"/>${cel(E(0, 0, 4, 5.5), ["#3a3a46", "#14141c"], { sw: 1.6, hi: false })}<circle cx="-1.5" cy="-3" r="1.4" fill="#e5483a"/><circle cx="1.5" cy="-3" r="1.4" fill="#e5483a"/>`);
const heartD = "M0 10 C-18 -2 -14 -20 -4 -20 C0 -20 0 -16 0 -14 C0 -16 0 -20 4 -20 C14 -20 18 -2 0 10 Z";
const heartIcon = (x, y, s = 1, c = ["#ff4d6d", "#c21e3f"]) => g(`translate(${x} ${y}) scale(${s})`, cel(heartD, c, { sw: 2.6, dx: -2, dy: -2 }));
const speed = (d, w = 3) => line(d, w, "#fff") ;
const sparkle = (x, y, s = 1) => g(`translate(${x} ${y}) scale(${s})`, `<path d="M0 -10 L2.5 -2.5 L10 0 L2.5 2.5 L0 10 L-2.5 2.5 L-10 0 L-2.5 -2.5 Z" fill="#fff" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`);
const bubble = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e8f7ff" stroke="${INK}" stroke-width="1.8" opacity=".95"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.25}" fill="#fff"/>`;
const zz = (x, y, s = 1) =>
  g(`translate(${x} ${y}) scale(${s})`, `<path d="M0 0 h14 l-14 16 h14" fill="none" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M0 0 h14 l-14 16 h14" fill="none" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/>`);
const motion = (x, y, r = 0) => g(`translate(${x} ${y}) rotate(${r})`, line("M0 0 h-12 M2 8 h-16 M0 16 h-10", 3, INK, 'opacity=".6"'));

// Бутылка.
const bottle = (x, y, r = 0, c = ["#6fc36b", "#2f7a35"]) =>
  g(`translate(${x} ${y}) rotate(${r})`, `${cel("M-9 0 Q-10 -14 -4 -20 V-34 H4 V-20 Q10 -14 9 0 V36 Q9 42 3 42 H-3 Q-9 42 -9 36 Z", c, { sw: 2.6, hiOp: 0.35 })}${cel(R(-5, -40, 10, 7, 2), ["#ffd54a", "#c99112"], { sw: 2, hi: false })}${cel(R(-9, 8, 18, 16, 2), ["#f7e7c0", "#cdb98a"], { sw: 2, hi: false })}`);

// Кровать (изголовье + матрас + одеяло рисуются отдельно).
const headboard = (x = 14, y = 70, w = 172, h = 46) => cel(R(x, y, w, h, 14), ["#a0683c", "#6e4222"], { sw: 3.4, inner: line(`M${x + 10} ${y + 12} H${x + w - 10}`, 4, "#c58a55", 'opacity=".6"') });
const pillow = (x, y, w = 70, h = 32) => cel(`M${x} ${y + h / 2} Q${x - 2} ${y} ${x + 16} ${y} H${x + w - 16} Q${x + w + 2} ${y} ${x + w} ${y + h / 2} Q${x + w + 2} ${y + h} ${x + w - 16} ${y + h} H${x + 16} Q${x - 2} ${y + h} ${x} ${y + h / 2} Z`, ["#ffffff", "#c9c3dc"], { sw: 3 });

// ---------- Карты ----------
export const CARD_ART = {
  // Дырявый носок.
  sock: svg(`${shadow(100, 186, 64, 8)}
    ${g("translate(36 28) rotate(-6 60 70)", sockItem())}
    ${stinkCloud(48, 70, 1)}${stinkCloud(150, 64, 0.8)}
    ${fly(40, 30, -20)}${fly(160, 26, 15)}${fly(176, 120, 30)}
    ${line("M40 30 q14 -10 28 4 q10 10 24 -2", 1.6, INK, 'stroke-dasharray="3 4" opacity=".6"')}
    ${line("M160 26 q-10 20 6 34 q12 10 10 30", 1.6, INK, 'stroke-dasharray="3 4" opacity=".6"')}`),

  // Не моё!
  dump: svg(`${shadow(90, 190, 62, 7)}
    ${g("translate(80 72)", sema({ eyes: "closed", brows: "up", mouth: "whistle", look: -1 }))}
    ${arm(118, 140, 160, 104, HOODIE, "palm", 70)}
    ${playingCard(170, 82, 24, 1.15)}
    ${speed("M150 46 l10 -12 M168 44 l4 -16 M186 54 l10 -10")}
    ${g("translate(30 44) rotate(-12)", `<path d="M0 0 V-18 L12 -22 V-4" fill="none" stroke="${INK}" stroke-width="3"/><ellipse cx="-4" cy="0" rx="5" ry="4" fill="${INK}"/><ellipse cx="8" cy="-4" rx="5" ry="4" fill="${INK}"/>`)}`),

  // Сгоняй за пивом.
  beer: svg(`
    ${cel(R(118, 30, 72, 120, 6), ["#5b6f8f", "#3a4a63"], { sw: 3 })}
    ${cel(R(126, 46, 56, 42, 4), ["#fff3b0", "#ffcf4a"], { sw: 3, hiOp: 0.4 })}
    <path d="M126 46 H182 V88 H126 Z" fill="none"/>${[136, 150, 164].map((x) => bottle(x, 74, 0, ["#a26b2a", "#6a4219"]).replace(/scale\(1\)/, "")).join("").replace(/translate\((\d+) 74\)/g, "translate($1 74) scale(.45)")}
    ${cel("M112 30 H196 L190 18 H118 Z", ["#e5483a", "#a8291e"], { sw: 3 })}
    <ellipse cx="154" cy="96" rx="44" ry="18" fill="#ffe680" opacity=".35"/>
    ${[[20, 20], [60, 12], [100, 26], [186, 170], [30, 120], [8, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#fff" stroke="${INK}" stroke-width="1.2"/>`).join("")}
    ${shadow(70, 192, 60, 7)}
    ${g("translate(70 74)", sema({ eyes: "shock", brows: "worried", mouth: "shock", sweat: true }))}
    ${arm(26, 140, 18, 108, HOODIE, "hold", 0)}${bottle(18, 92, -14)}
    ${arm(112, 142, 128, 116, HOODIE, "hold", 0)}${bottle(130, 98, 18)}`),

  // Ты забыл ключи!
  keys: svg(`${shadow(80, 190, 60, 7)}
    ${g("translate(76 76)", sema({ eyes: "shock", brows: "worried", mouth: "grin", sweat: true }))}
    ${arm(36, 150, 62, 36, HOODIE, "palm", -10)}
    ${line("M150 0 V40", 3)}${cel(E(150, 52, 12), ["#d9dee6", "#9aa3b0"], { sw: 3 })}
    ${g("translate(150 64) rotate(18)", `${cel(E(0, 12, 11), ["#ffd54a", "#c99112"], { sw: 3 })}<circle cx="0" cy="12" r="4" fill="#fff6c9" stroke="${INK}" stroke-width="2"/>${cel("M-4 22 H4 V64 H-4 Z", ["#ffd54a", "#c99112"], { sw: 2.6, hi: false })}${cel("M4 46 H12 V52 H4 Z M4 56 H14 V62 H4 Z", ["#ffd54a", "#c99112"], { sw: 2.2, hi: false })}`)}
    ${g("translate(150 64) rotate(-22)", `${cel(E(0, 14, 10), ["#e6ebf2", "#a6afbd"], { sw: 3 })}${cel("M-3.5 24 H3.5 V58 H-3.5 Z", ["#e6ebf2", "#a6afbd"], { sw: 2.6, hi: false })}${cel("M3.5 44 H11 V49 H3.5 Z M3.5 52 H9 V57 H3.5 Z", ["#e6ebf2", "#a6afbd"], { sw: 2.2, hi: false })}`)}
    ${g("translate(166 92) rotate(28) scale(.28)", sockItem())}
    ${speed("M176 40 l12 -6 M178 54 l14 0 M124 30 l-10 -6")}`),

  // Проспал.
  sleep: svg(`
    ${cel(R(130, 8, 62, 52, 4), ["#bfe8ff", "#7cc3ee"], { sw: 3, inner: `<path d="M130 8 L192 60" stroke="#fff" stroke-width="10" opacity=".5"/>` })}${line("M161 8 V60 M130 34 H192", 3)}
    ${[0, 1, 2, 3, 4].map((i) => line(`M${140 - i * 8} ${66 + i * 6} L${110 - i * 18} ${96 + i * 14}`, 5, "#fff6a8", 'opacity=".55"')).join("")}
    ${headboard(8, 86, 184, 40)}
    ${pillow(20, 110, 96, 40)}
    ${g("translate(70 122) rotate(-78) scale(.82)", head({ hair: "messy", stubble: true, bigNose: true, eyes: "closed", mouth: "drool", brows: "flat" }))}
    ${cel("M8 146 Q60 128 120 140 Q160 128 194 142 L196 196 H4 Z", ["#7d8ae6", "#4f5bb8"], { sw: 3.2, inner: line("M30 162 Q80 150 130 164 M60 182 Q110 170 170 184", 3, "#fff", 'opacity=".35"') })}
    ${g("translate(156 128) rotate(14)", `${cel(E(0, 0, 18), ["#ff5a4a", "#b42a20"], { sw: 3 })}${cel(E(0, 0, 12.5), ["#fff", "#d9d9d9"], { sw: 2.4, hi: false })}${line("M0 0 V-8 M0 0 L6 3", 2.6)}${cel(E(-13, -15, 6), ["#ffd54a", "#c99112"], { sw: 2.4, hi: false })}${cel(E(13, -15, 6), ["#ffd54a", "#c99112"], { sw: 2.4, hi: false })}${line("M-10 18 l-4 6 M10 18 l4 6", 3)}`)}
    ${speed("M178 108 l10 -6 M184 122 l12 0 M134 104 l-8 -8")}
    ${zz(92, 56, 1)}${zz(112, 34, 0.7)}`),

  // Не в ту дверь.
  door: svg(`
    ${cel(R(66, 10, 96, 176, 4), ["#3a2a22", "#20160f"], { sw: 3.4, hi: false })}
    ${[[88, 60], [116, 54], [140, 70], [96, 100], [130, 104], [112, 136]].map(([x, y]) => `<ellipse cx="${x - 5}" cy="${y}" rx="4.5" ry="5.5" fill="#fff"/><ellipse cx="${x + 5}" cy="${y}" rx="4.5" ry="5.5" fill="#fff"/><circle cx="${x - 5}" cy="${y + 1}" r="2" fill="${INK}"/><circle cx="${x + 5}" cy="${y + 1}" r="2" fill="${INK}"/>`).join("")}
    ${cel("M162 10 L196 20 V196 L162 186 Z", ["#c88a52", "#8a5a33"], { sw: 3.4 })}${cel(E(170, 104, 4.5), ["#ffd54a", "#c99112"], { sw: 2.4 })}
    ${shadow(54, 192, 50, 6)}
    ${g("translate(50 80) scale(.92)", sema({ eyes: "shock", brows: "up", mouth: "grin", sweat: true, look: 1 }))}
    ${line("M18 40 Q20 6 52 8 Q84 10 84 36", 9)}${line("M18 40 Q20 6 52 8 Q84 10 84 36", 5, "#ffd54a")}
    ${cel("M74 34 L92 34 L84 48 Z", ["#ffd54a", "#c99112"], { sw: 2.6, hi: false })}`),

  // Перепутали рюкзаки.
  bags: svg(`
    ${[[58, 92, -14, ["#e5483a", "#a12a20"]], [142, 92, 14, ["#3fae5a", "#257a3a"]]].map(([x, y, r, c]) =>
      g(`translate(${x} ${y}) rotate(${r})`, `${line("M-14 -40 Q-14 -58 0 -58 Q14 -58 14 -40", 6)}${line("M-14 -40 Q-14 -58 0 -58 Q14 -58 14 -40", 3, c[1])}
        ${cel(R(-34, -42, 68, 86, 22), c, { sw: 3.4 })}
        ${cel(R(-22, 2, 44, 32, 9), [shadeOf(c[0], 0.9), c[1]], { sw: 2.8 })}${line("M-22 12 H22", 2.6)}
        ${line("M-26 -30 V30 M26 -30 V30", 2.4, INK, 'opacity=".4"')}`),
    ).join("")}
    ${g("translate(84 150) rotate(-20)", `${cel("M-16 0 Q-16 -12 -4 -12 Q0 -6 0 0 Q0 -6 4 -12 Q16 -12 16 0 Q8 8 0 4 Q-8 8 -16 0 Z", ["#ff6fae", "#c33a7a"], { sw: 2.4 })}${line("M-16 -2 L-26 -12 M16 -2 L26 -12", 2.4)}`)}
    ${g("translate(112 168) rotate(30)", cel(R(-5, -14, 10, 28, 3), ["#d81e3c", "#8a0f22"], { sw: 2.4 }) + cel(R(-5, -20, 10, 8, 2), ["#ffd54a", "#c99112"], { sw: 2.2, hi: false }))}
    ${g("translate(140 160) rotate(-25)", cel(R(-10, -16, 20, 32, 5), ["#c9cfd8", "#8a93a2"], { sw: 2.6, inner: '<rect x="-10" y="-6" width="20" height="10" fill="#3a7be0"/>' }))}
    ${g("translate(46 150) rotate(20) scale(.26)", sockItem())}
    ${line("M64 26 Q100 6 136 26", 9)}${line("M64 26 Q100 6 136 26", 5, "#ffd54a")}${cel("M128 16 L142 30 L124 32 Z", ["#ffd54a", "#c99112"], { sw: 2.4, hi: false })}
    ${line("M136 192 Q100 200 64 186", 9)}${line("M136 192 Q100 200 64 186", 5, "#ffd54a")}${cel("M72 196 L58 182 L76 180 Z", ["#ffd54a", "#c99112"], { sw: 2.4, hi: false })}`),

  // Передай соседу: вид сверху, руки передают карты по кругу.
  pass: svg(`
    ${cel(E(100, 100, 46), ["#9b6a3f", "#6e4527"], { sw: 3.2, inner: line("M70 90 Q100 80 130 92 M66 114 Q100 106 134 118", 2.4, "#c58a55", 'opacity=".5"') })}
    ${[[0, HOODIE], [120, ["#ff6f91", "#c8406a"]], [240, ["#3fae5a", "#257a3a"]]].map(([a, c]) => {
      const rad = (a * Math.PI) / 180;
      const x1 = 100 + Math.cos(rad) * 98, y1 = 100 + Math.sin(rad) * 98;
      const x2 = 100 + Math.cos(rad + 0.7) * 56, y2 = 100 + Math.sin(rad + 0.7) * 56;
      return arm(x1, y1, x2, y2, c, "hold", a + 120) + playingCard(x2 + Math.cos(rad + 1.2) * 14, y2 + Math.sin(rad + 1.2) * 14, a + 60, 0.8);
    }).join("")}
    ${[0, 120, 240].map((a) => g(`rotate(${a} 100 100)`, `${line("M150 60 Q166 80 164 104", 7)}${line("M150 60 Q166 80 164 104", 3.5, "#fff")}<path d="M156 100 L164 114 L172 100 Z" fill="#fff" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`)).join("")}`),

  // Подсмотреть.
  peek: svg(`
    ${g("translate(118 74)", varya({ eyes: "sly", mouth: "smirk", brows: "smug", look: -1 }))}
    ${arm(166, 160, 150, 98, ["#ff6f91", "#c8406a"], "point", -100, 0.9)}
    ${cel("M-10 200 Q-6 150 30 140 Q70 132 92 150 Q104 170 102 200 Z", ["#5b6475", "#3a4150"], { sw: 3.2 })}
    ${cel(E(46, 132, 30, 28), HAIR_BROWN, { sw: 3 })}
    ${[-30, -12, 6, 24].map((r, i) => g(`translate(60 168) rotate(${r})`, playingCard(0, -36, 0, 1, `<text x="0" y="5" text-anchor="middle" font-size="16">${["🧦", "🍺", "🔑", "💋"][i]}</text>`))).join("")}
    ${sparkle(150, 30, 0.8)}${sparkle(178, 60, 0.6)}`),

  // Сквозняк.
  draft: svg(`
    ${cel(R(8, 14, 84, 110, 4), ["#cfeeff", "#8ccbf0"], { sw: 3.4, inner: '<path d="M8 14 L92 124" stroke="#fff" stroke-width="14" opacity=".5"/>' })}${line("M50 14 V124 M8 66 H92", 3.4)}
    ${cel("M92 14 Q124 30 120 70 Q130 100 112 134 L92 124 Z", ["#ffd96a", "#d9a42a"], { sw: 3.2 })}
    ${cel("M8 14 Q-10 60 4 130 L8 124 Z", ["#ffd96a", "#d9a42a"], { sw: 3, hi: false })}
    ${[["M40 50 Q90 30 130 56 Q160 76 196 60", 0], ["M30 96 Q80 84 120 104 Q160 124 196 108", 0]].map(([d]) => line(d, 9) + line(d, 5, "#eaf7ff")).join("")}
    ${playingCard(150, 38, 30, 0.9)}${playingCard(178, 140, -24, 0.8)}
    ${g("translate(118 120) rotate(-40) scale(.3)", sockItem())}
    ${g("translate(60 150) rotate(16)", `${cel("M-16 0 Q-16 -10 -6 -10 L0 -4 L6 -10 Q16 -10 16 0 L10 12 H-10 Z", ["#7d8ae6", "#4f5bb8"], { sw: 2.4 })}`)}
    ${[[150, 80], [176, 90], [130, 170]].map(([x, y]) => line(`M${x} ${y} l14 -4`, 3, "#fff")).join("")}`),

  // Отмазка.
  nope: svg(`${shadow(100, 190, 62, 7)}
    <ellipse cx="100" cy="16" rx="30" ry="8" fill="none" stroke="${INK}" stroke-width="7"/><ellipse cx="100" cy="16" rx="30" ry="8" fill="none" stroke="#ffe066" stroke-width="4"/>
    ${g("translate(100 78)", sema({ hoodie: ["#9b6af0", "#6a3fc0"], eyes: "open", brows: "up", mouth: "flat" }))}
    ${arm(52, 154, 132, 118, ["#9b6af0", "#6a3fc0"], "palm", 70)}
    ${arm(148, 154, 68, 118, ["#9b6af0", "#6a3fc0"], "palm", -70)}
    ${sparkle(34, 50)}${sparkle(170, 44, 0.8)}`),

  // Постирушка.
  wash: svg(`${shadow(100, 192, 66, 7)}
    ${g("translate(100 102) rotate(-4)", `
      ${cel(R(-60, -84, 120, 170, 12), ["#f4f7fb", "#c3cad6"], { sw: 3.4 })}
      ${line("M-60 -52 H60", 3.2)}
      ${cel(E(-42, -68, 6), ["#ff5a4a", "#b42a20"], { sw: 2.4, hi: false })}${cel(R(4, -74, 42, 12, 6), ["#8fa0f0", "#5566c4"], { sw: 2.4, hi: false })}
      ${cel(E(0, 18, 46), ["#d6dbe3", "#9aa3b0"], { sw: 3.4 })}
      ${cel(E(0, 18, 34), ["#6cc7f0", "#2f8fc4"], { sw: 3, inner: line("M-30 10 Q0 -10 30 14 M-26 34 Q0 18 28 38", 4, "#fff", 'opacity=".45"') })}
      ${g("translate(-24 -6) rotate(30) scale(.42)", sockItem())}
      <path d="M-24 -6 A34 34 0 0 1 26 -4" fill="none" stroke="#fff" stroke-width="5" opacity=".6"/>`)}
    ${speed("M30 40 l-10 -6 M28 60 l-14 0 M172 50 l12 -6 M174 70 l14 0")}
    ${[[30, 176, 12], [52, 186, 9], [160, 178, 13], [182, 160, 8], [146, 192, 7], [20, 150, 7], [176, 24, 9], [24, 22, 7]].map(([x, y, r]) => bubble(x, y, r)).join("")}`),

  // ---------- 18+ ----------
  // Проснулся не один.
  lady: svg(`
    ${headboard(6, 54, 188, 42)}
    ${g("translate(184 50) rotate(14) scale(.8)", `${line("M-14 0 Q-8 -12 0 0 Q8 -12 14 0", 4, INK)}${cel("M-16 0 Q-14 12 -4 10 Q0 6 0 2 Q0 6 4 10 Q14 12 16 0 Q8 -8 0 0 Q-8 -8 -16 0 Z", ["#2b2b3a", "#0c0c12"], { sw: 2.4 })}`)}
    ${pillow(14, 90, 82, 34)}${pillow(104, 90, 82, 34)}
    ${g("translate(56 70) scale(.78)", `${hoodie(["#ffffff", "#c9c9c9"])}${neck()}${head({ hair: "messy", stubble: true, bigNose: true, eyes: "shock", brows: "up", mouth: "shock", kiss: true, sweat: true })}`)}
    ${g("translate(146 104) rotate(-8) scale(.74)", `${neck(SKIN2)}${head({ hair: "big", hairColor: ["#b0203f", "#6e0f24"], skin: SKIN2, eyes: "closed", lashes: true, mouth: "lips", makeup: true, earrings: true, blush: 0.5 })}`)}
    ${cel("M4 132 Q60 118 112 130 Q160 118 196 134 L198 200 H2 Z", ["#ff63a8", "#c22a6e"], { sw: 3.4, inner: line("M24 150 Q70 138 112 152 M120 150 Q160 140 190 152", 3, "#fff", 'opacity=".4"') + [30, 70, 110, 150, 180].map((x, i) => heartIcon(x, 172 + (i % 2) * 12, 0.45, ["#ff9ccb", "#e86aa6"])).join("") })}
    ${g("translate(104 152) rotate(-10)", `${cel(R(-22, -14, 44, 28, 4), ["#8a5a33", "#5a3618"], { sw: 3 })}${cel("M-22 -14 L0 2 L22 -14 Z", ["#a8703f", "#7a4a22"], { sw: 2.6, hi: false })}`)}
    ${g("translate(124 120) rotate(-15)", `<path d="M-2 -2 Q-14 -14 -12 2 Z M2 -2 Q14 -14 12 2 Z" fill="#e8dfd2" stroke="${INK}" stroke-width="2"/>${cel(E(0, 0, 3.5, 6), ["#9a8d80", "#6a5f55"], { sw: 1.8, hi: false })}`)}
    ${line("M112 138 q6 -6 10 -12", 2, "#fff", 'stroke-dasharray="3 3"')}`),

  // Утренняя бодрость.
  morning: svg(`
    <circle cx="100" cy="170" r="74" fill="#ffd54a" opacity=".55"/>
    ${Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i * Math.PI) / 8; return line(`M${100 + Math.cos(a) * 82} ${170 + Math.sin(a) * 82} L${100 + Math.cos(a) * 98} ${170 + Math.sin(a) * 98}`, 6, "#ffd54a"); }).join("")}
    ${cel("M0 168 Q100 150 200 168 V200 H0 Z", ["#ffffff", "#c9c3dc"], { sw: 3.2 })}
    ${g("translate(100 96) rotate(-10)", `
      ${cel("M0 -64 C30 -64 34 -30 28 4 C22 42 12 62 -2 60 C-22 58 -30 32 -26 2 C-22 -30 -26 -64 0 -64 Z", ["#8e4fd6", "#55238f"], { sw: 3.4, hiOp: 0.3 })}
      ${cel("M-18 -60 Q0 -82 18 -60 Q10 -66 4 -56 Q-2 -70 -8 -56 Q-12 -66 -18 -60 Z", ["#5fc35a", "#2f8a2f"], { sw: 2.8, hi: false })}${line("M0 -70 V-86", 6, INK)}${line("M0 -70 V-86", 3, "#5fc35a")}
      ${cel(R(-22, -32, 20, 13, 4), ["#2b2b3a", "#0c0c12"], { sw: 2.4 })}${cel(R(4, -32, 20, 13, 4), ["#2b2b3a", "#0c0c12"], { sw: 2.4 })}${line("M-2 -26 H4", 3)}
      <path d="M-18 -30 l6 -0" stroke="#fff" stroke-width="2" opacity=".7"/>
      <g transform="translate(0 -8)">${MOUTHS.grin}</g>
      ${arm(-24, -6, -52, -34, ["#8e4fd6", "#55238f"], "fist", 0, 0.9)}${arm(26, -6, 54, -34, ["#8e4fd6", "#55238f"], "fist", 0, 0.9)}`)}
    ${sparkle(34, 40)}${sparkle(166, 30, 0.8)}${sparkle(176, 92, 0.6)}`),

  // Душ вдвоём.
  shower: svg(`
    ${line("M150 0 V22 Q150 30 140 30 H120", 7)}${line("M150 0 V22 Q150 30 140 30 H120", 3.5, "#c9cfd8")}
    ${cel("M100 28 Q110 18 124 28 Z", ["#d6dbe3", "#9aa3b0"], { sw: 3 })}
    ${[100, 106, 112, 118, 124].map((x, i) => line(`M${x} 34 l${-6 + i * 3} 22`, 2.6, "#8fd3ff")).join("")}
    ${line("M6 44 H194", 5)}${[16, 52, 88, 124, 160, 188].map((x) => cel(E(x, 44, 4), ["#c9cfd8", "#8a93a2"], { sw: 2, hi: false })).join("")}
    ${cel("M10 46 Q26 100 12 166 H188 Q174 100 190 46 Z", ["#8fdcf2", "#4fa8c8"], { sw: 3.4, inner: [30, 56, 82, 108, 134, 160].map((x) => line(`M${x} 48 Q${x + 8} 110 ${x} 166`, 3, "#fff", 'opacity=".35"')).join("") })}
    <g opacity=".35">${cel(E(76, 84, 16, 18), ["#3a6f86", "#3a6f86"], { sw: 0, hi: false })}${cel("M58 160 Q56 110 76 104 Q96 110 94 160 Z", ["#3a6f86", "#3a6f86"], { sw: 0, hi: false })}${cel(E(120, 88, 15, 17), ["#3a6f86", "#3a6f86"], { sw: 0, hi: false })}${cel("M104 160 Q100 112 120 106 Q140 112 136 160 Z", ["#3a6f86", "#3a6f86"], { sw: 0, hi: false })}</g>
    ${heartIcon(100, 70, 1.2, ["#ffffff", "#d6f1ff"])}
    ${[[68, SKIN], [84, SKIN], [110, SKIN2], [126, SKIN2]].map(([x, c]) => cel(`M${x - 6} 166 V176 Q${x - 6} 184 ${x + 4} 184 H${x + 12} Q${x + 14} 178 ${x + 6} 176 V166 Z`, c, { sw: 2.6, dx: -2, dy: -2 })).join("")}
    ${shadow(100, 186, 80, 5)}
    ${g("translate(166 180)", `${cel(E(0, 0, 14, 10), ["#ffd54a", "#c99112"], { sw: 2.6 })}${cel(E(10, -12, 8), ["#ffd54a", "#c99112"], { sw: 2.6 })}${cel("M16 -12 L26 -10 L16 -7 Z", ["#ff8a3a", "#c2561a"], { sw: 2, hi: false })}<circle cx="12" cy="-14" r="1.6" fill="${INK}"/>`)}
    ${[[30, 186, 7], [48, 192, 5], [144, 192, 5]].map(([x, y, r]) => bubble(x, y, r)).join("")}`),

  // Чужие трусы.
  undies: svg(`${shadow(96, 192, 66, 7)}
    ${g("translate(70 90)", sema({ eyes: "squeeze", brows: "angry", mouth: "tongue" }))}
    ${arm(108, 160, 140, 74, HOODIE, "hold", -30)}
    ${line("M140 74 L158 28", 5, "#8a5a33")}
    ${g("translate(164 52) rotate(14)", `${cel("M-34 -16 H34 L30 2 Q18 4 10 26 H-10 Q-18 4 -30 2 Z", ["#f2c14a", "#c48a1c"], { sw: 3.2, inner: [[-20, -8], [0, -6], [18, -8], [-10, 6], [10, 6], [0, 16], [-24, 0], [24, 0]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="3" fill="none" stroke="#5a3a12" stroke-width="2"/><circle cx="${x}" cy="${y}" r="1.4" fill="#5a3a12"/>`).join("") })}${cel(R(-34, -20, 68, 8, 3), ["#fff", "#cfcfcf"], { sw: 2.6, hi: false })}`)}
    ${[[24, 176], [164, 180], [140, 170]].map(([x, y]) => cel(E(x, y, 9, 6), ["#b8b0a8", "#8a8078"], { sw: 2, hi: false })).join("")}
    ${fly(186, 108, 20)}${stinkCloud(176, 132, 0.5)}`),

  // Свидание вслепую.
  blind: svg(`
    ${cel(R(30, 150, 140, 14, 4), ["#ffffff", "#d0c8b8"], { sw: 3 })}
    ${g("translate(100 132)", `${cel(R(-6, -2, 12, 20, 3), ["#fff6d6", "#d6c79a"], { sw: 2.4, hi: false })}${line("M0 -2 V-8", 2)}<path d="M0 -24 Q8 -14 0 -8 Q-8 -14 0 -24 Z" fill="#ffb03a" stroke="${INK}" stroke-width="2"/>`)}
    ${g("translate(54 78) scale(.84)", sema({ eyes: "blind", blindfold: true, mouth: "smile", brows: "up" }))}
    ${g("translate(148 80) scale(.84)", varya({ eyes: "blind", blindfold: true, mouth: "lips" }))}
    ${arm(84, 152, 98, 126, HOODIE, "palm", 70, 0.85)}${arm(120, 152, 106, 126, ["#ff6f91", "#c8406a"], "palm", -70, 0.85)}
    ${heartIcon(100, 34, 1.5)}${sparkle(76, 22, 0.6)}${sparkle(126, 18, 0.7)}`),

  // Порвался.
  oops: svg(`
    ${[[60, 50, "#ff63a8"], [150, 40, "#ffd54a"], [40, 120, "#4d8ff0"], [170, 110, "#3fae5a"], [120, 20, "#9b6af0"], [26, 70, "#ff8a3a"]].map(([x, y, c], i) => g(`translate(${x} ${y}) rotate(${i * 37})`, `<rect x="-5" y="-2.5" width="10" height="5" rx="1" fill="${c}" stroke="${INK}" stroke-width="1.4"/>`)).join("")}
    ${g("translate(100 52)", `${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => g(`rotate(${a})`, cel("M-6 -10 L0 -34 L6 -10 Z", ["#ff9ccb", "#e0558f"], { sw: 2.4, hi: false }))).join("")}${line("M-4 30 Q4 44 -2 56", 2)}`)}
    ${shadow(90, 192, 60, 7)}
    ${g("translate(84 112) scale(.9)", sema({ eyes: "shock", brows: "worried", mouth: "shock", sweat: true }))}
    ${g("translate(166 158) rotate(-20)", `${cel(E(0, 0, 14, 10), ["#8fd3ff", "#4fa0d0"], { sw: 2.8 })}${line("M0 -10 V-14", 3)}<circle cx="0" cy="-22" r="8" fill="none" stroke="${INK}" stroke-width="6"/><circle cx="0" cy="-22" r="8" fill="none" stroke="#8fd3ff" stroke-width="3"/>${cel(E(0, 12, 6, 7), ["#ffd54a", "#c99112"], { sw: 2.4, hi: false })}`)}
    ${g("translate(26 168) rotate(20) scale(.18)", sockItem({ c: ["#bfe8ff", "#7cbfe0"] }))}${g("translate(170 70) rotate(-30) scale(.16)", sockItem({ c: ["#ffd0e6", "#e090b8"] }))}`),

  // Мама зашла не вовремя.
  mom: svg(`
    ${cel(R(60, 6, 120, 190, 3), ["#3a2a22", "#20160f"], { sw: 3.4, hi: false })}
    ${cel("M60 6 L22 18 V196 L60 192 Z", ["#c88a52", "#8a5a33"], { sw: 3.4 })}${cel(E(30, 104, 4.5), ["#ffd54a", "#c99112"], { sw: 2.4 })}
    ${g("translate(122 64) scale(.92)", `${robe()}${neck(SKIN2)}${head({ hair: "curlers", hairColor: ["#9a6a3a", "#6a4422"], skin: SKIN2, eyes: "shock", brows: "angry", mouth: "shock", lashes: true })}`)}
    ${arm(170, 160, 186, 112, ["#ff9ec7", "#d6609a"], "hold", 0)}
    ${line("M186 112 L190 70", 7)}${line("M186 112 L190 70", 3.5, "#3a3a46")}${cel(E(192, 54, 16, 18), ["#4a4a58", "#24242e"], { sw: 3 })}
    ${cel("M0 150 Q60 128 120 146 Q170 136 200 150 V200 H0 Z", ["#7d8ae6", "#4f5bb8"], { sw: 3.4 })}
    ${g("translate(70 152)", `<ellipse cx="-9" cy="0" rx="7" ry="8" fill="#fff" stroke="${INK}" stroke-width="2.4"/><ellipse cx="9" cy="0" rx="7" ry="8" fill="#fff" stroke="${INK}" stroke-width="2.4"/><circle cx="-8" cy="1" r="2.6" fill="${INK}"/><circle cx="10" cy="1" r="2.6" fill="${INK}"/>${line("M-16 -10 l12 4 M16 -10 l-12 4", 3)}`)}
    ${g("translate(36 20)", `${line("M0 0 V14", 2.4)}${cel("M-16 14 H16 L10 30 H-10 Z", ["#ffd54a", "#c99112"], { sw: 2.6 })}${g("translate(0 36)", `${line("M-14 0 Q-8 -10 0 0 Q8 -10 14 0", 3.2)}${cel("M-16 0 Q-14 12 -4 10 Q0 6 0 2 Q0 6 4 10 Q14 12 16 0 Q8 -8 0 0 Q-8 -8 -16 0 Z", ["#ff4d6d", "#b81e3f"], { sw: 2.2 })}`)}`)}`),

  // Соседи стучат в стену.
  walls: svg(`
    ${cel(R(78, 0, 44, 200, 0), ["#e07b4f", "#a84f2c"], { sw: 3.4, hi: false, inner: Array.from({ length: 11 }, (_, r) => line(`M78 ${r * 19} H122`, 2, "#7a3518") + (r % 2 ? line(`M100 ${r * 19} v19`, 2, "#7a3518") : line(`M89 ${r * 19} v19 M111 ${r * 19} v19`, 2, "#7a3518"))).join("") })}
    ${line("M96 60 L104 74 L94 86 L106 98", 2.6)}
    ${g("translate(40 108) scale(.62)", `${hoodie(["#c9d4e8", "#8f9cb8"])}${neck()}${head({ hair: "nightcap", eyes: "squeeze", brows: "angry", mouth: "frown", stubble: true, bigNose: true })}`)}
    ${arm(56, 140, 66, 70, ["#c9d4e8", "#8f9cb8"], "fist", 0, 0.8)}
    ${g("translate(68 64) rotate(-40)", `${cel(R(-3, -2, 7, 30, 3), ["#c88a52", "#8a5a33"], { sw: 2.4, hi: false })}${cel(R(-12, -12, 26, 12, 3), ["#a6afbd", "#6a7384"], { sw: 2.6 })}`)}
    ${speed("M74 44 l6 -8 M70 58 l-10 -2")}
    ${cel(R(130, 120, 66, 40, 6), ["#ffffff", "#c9c3dc"], { sw: 3 })}${cel(R(128, 100, 10, 70, 3), ["#a0683c", "#6e4222"], { sw: 3 })}
    ${cel("M136 136 Q166 124 198 136 V170 H136 Z", ["#ff63a8", "#c22a6e"], { sw: 3 })}
    ${line("M140 176 l-6 8 M190 176 l6 8 M134 110 l-8 -4", 3)}
    ${heartIcon(160, 84, 0.9)}${heartIcon(184, 58, 0.7)}${heartIcon(146, 40, 0.55)}
    ${g("translate(176 104) rotate(20)", pillow(-16, -10, 32, 20))}`),
};

// Рубашка: тёмно-синий «аргайл», носок в золотом кольце.
const argyle = Array.from({ length: 6 }, (_, r) =>
  Array.from({ length: 5 }, (_, c) => {
    const x = c * 25 + (r % 2 ? 12.5 : 0);
    const y = r * 28;
    return `<path d="M${x} ${y - 14} L${x + 12.5} ${y} L${x} ${y + 14} L${x - 12.5} ${y} Z" fill="${(r + c) % 2 ? "#2a467f" : "#1c3164"}"/>`;
  }).join(""),
).join("");
export const CARD_BACK = `<svg class="back-svg" viewBox="0 0 100 140" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs><linearGradient id="lsGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a6"/><stop offset=".4" stop-color="#e9b43c"/><stop offset=".7" stop-color="#a86f17"/><stop offset="1" stop-color="#f3cf63"/></linearGradient>
  <clipPath id="lsBackClip"><rect x="5" y="5" width="90" height="130" rx="6"/></clipPath></defs>
  <rect width="100" height="140" fill="url(#lsGold)"/>
  <rect x="5" y="5" width="90" height="130" rx="6" fill="#15254d"/>
  <g clip-path="url(#lsBackClip)">${argyle}<path d="M0 0 L100 140 M100 0 L0 140 M0 50 L64 140 M36 0 L100 90 M100 50 L36 140 M64 0 L0 90" stroke="#e5483a" stroke-width=".7" stroke-dasharray="2.5 2.5" opacity=".8"/></g>
  <rect x="9" y="9" width="82" height="122" rx="4" fill="none" stroke="url(#lsGold)" stroke-width="1.8"/>
  <circle cx="50" cy="66" r="27" fill="#15254d" stroke="url(#lsGold)" stroke-width="3.5"/>
  <circle cx="50" cy="66" r="22" fill="none" stroke="url(#lsGold)" stroke-width=".8" stroke-dasharray="1.5 2"/>
  <g transform="translate(31 47) scale(.29)">${sockItem()}</g>
</svg>`;
