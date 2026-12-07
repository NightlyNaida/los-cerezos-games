// Графика «Распиздяя»: самодельные карты-«стиры» (трафаретные масти на шершавой бумаге)
// и персонажи-наколки. Всё рисуется кодом в SVG — картинок качать не нужно.
import { RANK_LABELS, RED, AVATAR_COLORS } from "./rasp-game.mjs";

// Масти (viewBox 0 0 32 32). Края «пушатся» SVG-фильтром #stencil из index.html — как от трафарета.
const SUIT_PATHS = {
  H: '<path d="M16 29C8 22 2 17 2 10.5 2 6 5.5 3 9.5 3c3 0 5.3 1.8 6.5 4 1.2-2.2 3.5-4 6.5-4C26.5 3 30 6 30 10.5 30 17 24 22 16 29z"/>',
  D: '<path d="M16 1.5 28 16 16 30.5 4 16z"/>',
  S: '<path d="M16 2c-6 7-13 11-13 17 0 4 3 6.5 6.5 6.5 2.5 0 4.5-1 5.5-3-.4 3.3-2 5.5-4.5 7.5h11c-2.5-2-4.1-4.2-4.5-7.5 1 2 3 3 5.5 3 3.5 0 6.5-2.5 6.5-6.5 0-6-7-10-13-17z"/>',
  C: '<circle cx="16" cy="9" r="6.2"/><circle cx="8.6" cy="18.2" r="6.2"/><circle cx="23.4" cy="18.2" r="6.2"/><path d="M13.6 14h4.8v4c0 5 1.3 8.4 4 12H9.6c2.7-3.6 4-7 4-12z"/>',
};

export function suitSvg(s, cls = "suit") {
  return `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true"><g fill="currentColor">${SUIT_PATHS[s]}</g></svg>`;
}

const RANK_FULL = { 11: "Валет", 12: "Дама", 13: "Король", 14: "Туз" };
const SUIT_FULL = { S: "пик", C: "треф", D: "бубен", H: "червей" };
export const cardTitle = (c) => `${RANK_FULL[c.r] || c.r} ${SUIT_FULL[c.s]}`;

// Лицо карты. opts: { cls, id, button, ok, trump }
export function cardHtml(c, { cls = "", button = false, ok = false, trump = null, attrs = "" } = {}) {
  const tag = button ? "button" : "div";
  const rank = RANK_LABELS[c.r];
  const face = c.r >= 11 && c.r <= 13;
  const center = face
    ? `<span class="big-rank">${rank}</span>${suitSvg(c.s, "suit mid-suit small")}`
    : suitSvg(c.s, `suit mid-suit ${c.r === 14 ? "ace" : ""}`);
  return `<${tag} class="card ${RED.has(c.s) ? "red" : "black"} ${ok ? "ok" : ""} ${trump && c.s === trump ? "trump" : ""} ${cls}"
    data-cid="${c.id}" title="${cardTitle(c)}" ${button ? `aria-label="${cardTitle(c)}"` : ""} ${attrs}>
    <span class="corner tl"><b>${rank}</b>${suitSvg(c.s, "suit tiny")}</span>
    <span class="cface">${center}</span>
    <span class="corner br"><b>${rank}</b>${suitSvg(c.s, "suit tiny")}</span>
  </${tag}>`;
}

// Рубашка — газетная бумага.
export function backHtml(cls = "", attrs = "") {
  return `<div class="card back ${cls}" ${attrs}><span class="paper"></span></div>`;
}

// ---------- Персонажи-наколки (viewBox 0 0 48 48, линии синими «чернилами») ----------
export const CHARACTERS = [
  { name: "Кот", svg: '<path d="M10 38c-2-12 0-22 2-28l7 8c3-1 7-1 10 0l7-8c2 6 4 16 2 28-5 5-23 5-28 0z"/><path d="M17 27q2-3 4 0M27 27q2-3 4 0"/><path d="M23 32l1 1.6 1-1.6z" fill="currentColor"/><path d="M15 33H7M15 35.5l-7 2.5M33 33h8M33 35.5l7 2.5"/>' },
  { name: "Ворон", svg: '<path d="M7 31c6-8 14-12 22-12 4-4 10-4 12-1l5 1-5 2c-1 6-6 12-15 14l-8 6 1-6c-5 0-10-1-12-4z"/><circle cx="37" cy="19" r="1.3" fill="currentColor"/><path d="M15 31c6-2 12-3 18-7M24 37l-2 6M28 36l1 6"/>' },
  { name: "Якорь", svg: '<circle cx="24" cy="8.5" r="3.5"/><path d="M24 12v30M16 18h16M9 29c0 8 8 13 15 13s15-5 15-13M9 29l-3 4M9 29l4 3M39 29l3 4M39 29l-4 3"/>' },
  { name: "Роза", svg: '<path d="M24 22c-6 0-9-5-7-10 3 2 5 0 7-3 2 3 4 5 7 3 2 5-1 10-7 10z"/><path d="M21 15c2 2 4 2 6 0M24 22v20M24 33c-4-3-8-2-10 1 4 2 7 1 10-1M24 28c4-3 8-2 10 1-4 2-7 1-10-1"/><path d="M24 38l-2-2M24 25l2-2"/>' },
  { name: "Ключ", svg: '<circle cx="14" cy="24" r="7.5"/><circle cx="14" cy="24" r="2.6"/><path d="M21.5 24H43M36 24v6M41 24v5M31 24v4"/>' },
  { name: "Чифир", svg: '<path d="M11 20h21v17c0 3-2 5-5 5H16c-3 0-5-2-5-5z"/><path d="M32 24c7 0 7 10 0 10"/><path d="M16 15c-2-3 2-5 0-9M22 15c-2-3 2-5 0-9M28 15c-2-3 2-5 0-9"/><path d="M11 26h21"/>' },
  { name: "Голубь", svg: '<path d="M5 27c8-2 12 0 16 2-2-10 2-18 10-22-2 8-2 14 0 20 4-2 8-4 12-4l-4 4c-2 6-10 10-18 10l-8 6 2-7c-5-2-8-5-10-9z"/><circle cx="12" cy="27" r="1" fill="currentColor"/><path d="M24 30c3-6 4-12 7-20"/>' },
  { name: "Паук", svg: '<path d="M24 4v11"/><circle cx="24" cy="18" r="3"/><ellipse cx="24" cy="27" rx="5" ry="6"/><path d="M20 22l-8-7-4 4M19.5 26H10l-4 4M20 30l-8 4-2 7M28 22l8-7 4 4M28.5 26H38l4 4M28 30l8 4 2 7"/>' },
  { name: "Воля", svg: '<rect x="7" y="7" width="34" height="34" rx="1.5"/><path d="M12 34a12 12 0 0 1 24 0M7 34h34M24 14v4M14 20l3 3M34 20l-3 3"/><path d="M16 7v34M24 7v34M32 7v34" stroke-width="2.6"/>' },
  { name: "Парусник", svg: '<path d="M8 33h32l-5 7H13z"/><path d="M24 5v28M24 8l12 21H24M24 12L13 29h11"/><path d="M4 44c4-2 8 2 12 0s8 2 12 0 8 2 12 0"/>' },
];

export function avatarSvg(avatar) {
  const ch = CHARACTERS[avatar?.ch] || CHARACTERS[0];
  return `<svg class="tattoo" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ch.svg}</svg>`;
}

const attr = (s) => String(s).replace(/[&"<>]/g, (c) => ({ "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;" })[c]);

export function avatarHtml(avatar, cls = "") {
  // Личная аватарка и значки игрока из профиля платформы (если есть) — см. /platform/profile.mjs.
  const key = `av:${avatar?.ch}:${avatar?.color}`;
  const face = globalThis.lcFaces?.[key];
  const html = face ? `<span class="ava ${cls}"><img src="${attr(face)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block"></span>` : gameAvatarHtml(avatar, cls);
  return globalThis.lcMedals ? globalThis.lcMedals(key, html) : html;
}

function gameAvatarHtml(avatar, cls = "") {
  const col = AVATAR_COLORS[avatar?.color] || AVATAR_COLORS[0];
  return `<span class="ava ${cls}" style="--ac:${col.hex}" title="${CHARACTERS[avatar?.ch]?.name || ""}">${avatarSvg(avatar)}</span>`;
}
