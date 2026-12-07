// Значки-медали за достижения. Рисуются кодом (SVG): у каждой игры свой силуэт и цвет эмали,
// металл каймы зависит от редкости — бронза, серебро, золото, алмаз. В центре — эмодзи достижения.

import { GAMES } from "./achievements.mjs";

const METALS = {
  1: ["#ffd9ad", "#c07a3c", "#6e3915", "#3b1c08"],
  2: ["#ffffff", "#c9d1da", "#79838f", "#3a4048"],
  3: ["#fff6c2", "#f1c346", "#a66f10", "#5a3a05"],
  4: ["#f2fdff", "#8fe3ff", "#8a6bff", "#2c1f6e"],
};

const pt = (r, a) => [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
const poly = (pts) => "M" + pts.map((p) => p.map((v) => v.toFixed(2)).join(" ")).join("L") + "Z";
function regular(n, r, rot = -Math.PI / 2) {
  return poly(Array.from({ length: n }, (_, i) => pt(r, rot + (i * 2 * Math.PI) / n)));
}
function star(n, r1, r2, rot = -Math.PI / 2) {
  return poly(Array.from({ length: n * 2 }, (_, i) => pt(i % 2 ? r2 : r1, rot + (i * Math.PI) / n)));
}

// Силуэт медали: путь при «радиусе» r (внешняя кайма r=47, эмаль поменьше).
const SHAPES = {
  coin: (r) => `M50 ${50 - r}A${r} ${r} 0 1 1 49.99 ${50 - r}Z`,
  hex: (r) => regular(6, r, 0),
  diamond: (r) => poly([[50, 50 - r], [50 + r * 0.86, 50], [50, 50 + r], [50 - r * 0.86, 50]]),
  shield: (r) => {
    const k = r / 47;
    const x = (v) => (50 + (v - 50) * k).toFixed(2);
    const y = (v) => (50 + (v - 50) * k).toFixed(2);
    return `M${x(50)} ${y(3)}L${x(91)} ${y(17)}C${x(91)} ${y(58)} ${x(75)} ${y(83)} ${x(50)} ${y(97)}C${x(25)} ${y(83)} ${x(9)} ${y(58)} ${x(9)} ${y(17)}Z`;
  },
  burst: (r) => star(12, r, r * 0.8),
  octagon: (r) => regular(8, r, -Math.PI / 8),
  star: (r) => star(8, r, r * 0.76),
};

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

// Медаль за стаж: золотые лучи, золотая звезда-оправа и гранёная звезда-камень.
function serviceSvg(ach, size, title) {
  const g = GEMS[ach.service] || GEMS[1];
  const id = "lcs" + ++uid;
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const long = i % 2 === 0;
    const r = long ? 49 : 43;
    const w = long ? 0.2 : 0.16;
    return `<path d="${poly([pt(18, a - w), pt(r - 3, a - 0.02), pt(r, a), pt(r - 3, a + 0.02), pt(18, a + w)])}"/>`;
  }).join("");
  const outer = star(5, 36, 17);
  const frame = star(5, 30, 14);
  // Грани камня: от центра к каждой вершине звезды, через одну светлая и тёмная.
  const gemPts = Array.from({ length: 10 }, (_, i) => pt(i % 2 ? 10.5 : 23.5, -Math.PI / 2 + (i * Math.PI) / 5));
  const facets = gemPts
    .map((p, i) => {
      const q = gemPts[(i + 1) % 10];
      const lit = (i % 2 === 0) === (i < 5);
      return `<path d="${poly([[50, 51], p, q])}" fill="${lit ? g[0] : g[2]}" opacity="${lit ? 0.85 : 0.75}"/>`;
    })
    .join("");
  return (
    `<svg class="lc-medal lc-medal-service" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${esc(ach.name)}">` +
    (title ? `<title>${esc(ach.name)}</title>` : "") +
    `<defs>` +
    `<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset=".4" stop-color="#f0c040"/><stop offset=".75" stop-color="#b8820f"/><stop offset="1" stop-color="#6e4a05"/></linearGradient>` +
    `<linearGradient id="${id}h" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff4b8"/><stop offset=".5" stop-color="#d9a72a"/><stop offset="1" stop-color="#7a5208"/></linearGradient>` +
    `</defs>` +
    `<g fill="url(#${id}g)" stroke="#6e4a05" stroke-width=".5" stroke-linejoin="round">${rays}</g>` +
    `<circle cx="50" cy="51" r="17" fill="url(#${id}h)" stroke="#6e4a05" stroke-width=".6"/>` +
    `<path d="${outer}" fill="url(#${id}g)" stroke="#5a3c04" stroke-width="1.2" stroke-linejoin="round" transform="translate(0 1)"/>` +
    `<path d="${frame}" fill="url(#${id}h)" stroke="#5a3c04" stroke-width=".8" stroke-linejoin="round" transform="translate(0 1)"/>` +
    `<path d="${poly(gemPts)}" fill="${g[1]}" stroke="${g[2]}" stroke-width=".8" stroke-linejoin="round" transform="translate(0 1)"/>` +
    `<g transform="translate(0 1)">${facets}</g>` +
    `<path d="M44 36l3 6" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>` +
    `<circle cx="50" cy="51" r="2.2" fill="#fff" opacity=".7"/>` +
    `</svg>`
  );
}

// ach — запись из ACHIEVEMENTS. Возвращает строку <svg>.
export function medalSvg(ach, { size = 64, title = true } = {}) {
  if (ach.service) return serviceSvg(ach, size, title);
  const game = GAMES[ach.game] || GAMES.all;
  const shape = SHAPES[game.shape] || SHAPES.coin;
  const m = METALS[ach.tier] || METALS[1];
  const id = "lcm" + ++uid;
  const studs = Array.from({ length: ach.tier }, (_, i) => {
    const x = 50 + (i - (ach.tier - 1) / 2) * 7;
    return `<circle cx="${x}" cy="88.5" r="2.3" fill="url(#${id}m)" stroke="${m[3]}" stroke-width=".6"/>`;
  }).join("");
  const sparkle =
    ach.tier === 4
      ? `<path d="M80 14l1.6 4.4 4.4 1.6-4.4 1.6L80 26l-1.6-4.4L74 20l4.4-1.6z" fill="#fff" opacity=".95"/><path d="M20 72l1 2.8 2.8 1-2.8 1-1 2.8-1-2.8-2.8-1 2.8-1z" fill="#fff" opacity=".8"/>`
      : "";
  return (
    `<svg class="lc-medal" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${esc(ach.name)}">` +
    (title ? `<title>${esc(ach.name)}</title>` : "") +
    `<defs>` +
    `<linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m[0]}"/><stop offset=".45" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[2]}"/></linearGradient>` +
    `<linearGradient id="${id}r" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${m[0]}"/><stop offset=".5" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[3]}"/></linearGradient>` +
    `<radialGradient id="${id}e" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient>` +
    `</defs>` +
    `<path d="${shape(47)}" fill="url(#${id}m)" stroke="${m[3]}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="${shape(41)}" fill="url(#${id}r)" stroke-linejoin="round"/>` +
    `<path d="${shape(36)}" fill="${game.enamel}" stroke="${m[3]}" stroke-width="1" stroke-linejoin="round"/>` +
    `<path d="${shape(36)}" fill="url(#${id}e)"/>` +
    `<text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-size="34" font-family="'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif">${esc(ach.icon)}</text>` +
    `<path d="M24 30Q50 8 76 30" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round"/>` +
    studs +
    sparkle +
    `</svg>`
  );
}
