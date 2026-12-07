// Общий переключатель игр для всех проектов платформы Los Cerezos Games.
// Использование в любой игре:
//   <link rel="stylesheet" href="/platform/nav.css">
//   <script type="module" src="/platform/nav.mjs" data-game="my-slug"></script>
// Если в шапке есть <span data-platform-nav></span>, виджет встроится туда.
// Если слота нет — появится аккуратной кнопкой в левом верхнем углу.

const scriptEl = document.currentScript || document.querySelector('script[src*="/platform/nav.mjs"]');
const currentSlug =
  scriptEl?.dataset.game ||
  location.pathname.split("/").filter(Boolean)[0] ||
  "";

let cachedGames = null;
let loadingPromise = null;

function esc(s) {
  return String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}

async function fetchGames() {
  if (cachedGames) return cachedGames;
  if (!loadingPromise) {
    loadingPromise = fetch("/api/games", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : { games: [] }))
      .then((data) => {
        cachedGames = Array.isArray(data.games) ? data.games : [];
        return cachedGames;
      })
      .catch(() => []);
  }
  return loadingPromise;
}

const GRID_ICON =
  '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="1.5" y="1.5" width="5" height="5" rx="1.2"/><rect x="9.5" y="1.5" width="5" height="5" rx="1.2"/><rect x="1.5" y="9.5" width="5" height="5" rx="1.2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1.2"/></svg>';
const CARET_ICON =
  '<svg class="lc-nav-caret" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>';

function buildWidget(slug, floating = false) {
  const wrap = document.createElement("div");
  wrap.className = "lc-nav" + (floating ? " lc-nav--floating" : "");
  wrap.innerHTML =
    `<button type="button" class="lc-nav-btn" aria-haspopup="menu" aria-expanded="false" title="Переключиться на другую игру">${GRID_ICON}<span class="lc-nav-btn-text">Игры</span>${CARET_ICON}</button>` +
    `<div class="lc-nav-menu" role="menu" hidden>` +
    `<a class="lc-nav-home" href="/" role="menuitem">← Все игры (витрина)</a>` +
    `<div class="lc-nav-sep"></div>` +
    `<div class="lc-nav-label">Игры на сервере</div>` +
    `<div class="lc-nav-list"></div>` +
    `</div>`;

  const btn = wrap.querySelector(".lc-nav-btn");
  const menu = wrap.querySelector(".lc-nav-menu");
  const list = wrap.querySelector(".lc-nav-list");

  function renderList(games) {
    if (!games.length) {
      list.innerHTML = `<a class="lc-nav-item" href="/">Открыть список игр</a>`;
      return;
    }
    list.innerHTML = games
      .map((g) => {
        const isCurrent = g.slug === slug;
        const sub = [g.players, g.badge].filter(Boolean).join(" · ");
        return (
          `<a class="lc-nav-item${isCurrent ? " is-current" : ""}" href="${esc(g.href)}" role="menuitem"${isCurrent ? ' aria-current="page"' : ""}>` +
          `<span class="lc-nav-icon">${esc(g.icon || "🎮")}</span>` +
          `<span class="lc-nav-meta"><span class="lc-nav-name">${esc(g.name)}</span>` +
          (sub ? `<span class="lc-nav-sub">${esc(sub)}</span>` : "") +
          `</span>` +
          (isCurrent ? `<span class="lc-nav-dot" title="Текущая игра"></span>` : "") +
          `</a>`
        );
      })
      .join("");
  }

  function close() {
    menu.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  }

  btn.addEventListener("click", async (e) => {
    e.stopPropagation();
    const open = menu.hidden;
    if (open) {
      menu.hidden = false;
      btn.setAttribute("aria-expanded", "true");
      renderList(await fetchGames());
    } else {
      close();
    }
  });

  document.addEventListener("click", (e) => {
    if (!menu.hidden && !wrap.contains(e.target)) close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) close();
  });

  fetchGames().then(renderList);
  return wrap;
}

function mountAll() {
  const slots = document.querySelectorAll("[data-platform-nav]");
  if (slots.length > 0) {
    document.querySelectorAll(".lc-nav--floating").forEach((el) => el.remove());
    for (const slot of slots) {
      if (slot.dataset.lcMounted === "1") continue;
      slot.dataset.lcMounted = "1";
      const slug = slot.dataset.platformNav || currentSlug;
      slot.replaceChildren(buildWidget(slug, false));
    }
    return true;
  }
  return false;
}

// Запускаем при загрузке и следим за перерисовкой SPA/шапок (Слопопопия и FLIP'ОПОПИЯ перерисовывают innerHTML).
let fallbackTimer = null;
function init() {
  const mounted = mountAll();
  const observer = new MutationObserver(() => {
    mountAll();
  });
  observer.observe(document.body, { childList: true, subtree: true });

  // Если игра не добавила [data-platform-nav], через 400мс показываем компактную плавающую кнопку.
  if (!mounted) {
    fallbackTimer = setTimeout(() => {
      if (!document.querySelector("[data-platform-nav]") && !document.querySelector(".lc-nav")) {
        document.body.appendChild(buildWidget(currentSlug, true));
      }
    }, 400);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}

// Профиль игрока (аватарка, значки, достижения, друзья) — кнопка рядом с «Игры». См. /platform/profile.mjs.
import("/platform/profile.mjs").catch(() => {});
