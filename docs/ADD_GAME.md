# Как добавить новую игру на платформу

Платформа устроена так, чтобы каждую новую игру можно было разрабатывать **полностью изолированно в своей папке** `games/<slug>/` — без правок общего сервера и без конфликтов при слиянии веток.

---

## Шаг 1. Скопируйте шаблон

```bash
cp -r templates/game-starter games/my-game
```

Или на Windows PowerShell:
```powershell
Copy-Item -Recurse templates/game-starter games/my-game
```

## Шаг 2. Заполните манифест `games/my-game/game.mjs`

Сервер автоматически находит все папки `games/*/game.mjs`. Пример полного манифеста:

```js
export default {
  slug: "my-game",              // Адрес будет /my-game/ (только a-z, 0-9, -)
  order: 30,                    // Порядок на главной витрине
  name: "Моя игра",             // Заголовок карточки и меню
  tagline: "Короткий слоган",
  description: "Описание для карточки на главной странице.",
  players: "2–6 игроков",
  modes: ["Онлайн", "С ботами"],
  badge: "Карты",
  accent: "#2d5a88",            // Цвет полосы и кнопки карточки
  icon: "🔥",                   // Эмодзи для карточки и переключателя игр
  publicDir: new URL("./public/", import.meta.url),

  // Опционально: если игре нужен серверный API (онлайн-комнаты, лидерборд и т.д.)
  apiPrefixes: ["/api/my-game"],
  async createApi({ dataDir }) {
    // dataDir — постоянная папка на сервере, которая переживает рестарты и деплои!
    // Сохраняйте состояние в path.join(dataDir, "my-game.json") или SQLite.
    return async function handleApi(req, res, url) {
      if (url.pathname !== "/api/my-game") return false;
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true }));
      return true;
    };
  },
};
```

Если игра работает **полностью в браузере** (без сервера), просто не указывайте `apiPrefixes` и `createApi`.

## Шаг 3. Подключите общий переключатель игр и тему

Чтобы из вашей игры можно было вернуться на витрину или переключиться в другую игру, добавьте в `<head>` вашего `public/index.html`:

```html
<link rel="stylesheet" href="/platform/nav.css" />
<script src="/platform/theme.mjs"></script>
```

В шапку игры добавьте пустой слот (виджет сам встроится туда, даже если ваш код перерисовывает `innerHTML`):

```html
<span data-platform-nav="my-game"></span>
```

И перед закрывающим `</body>`:

```html
<script type="module" src="/platform/nav.mjs" data-game="my-game"></script>
```

> Если слот `<span data-platform-nav>` не добавлять, кнопка **«Игры ▾»** всё равно появится в левом верхнем углу экрана автоматически.

## Достижения, профиль и личные аватарки (по желанию)

В шапке рядом с «Игры» есть кнопка профиля (`/platform/profile.mjs`, грузится из `nav.mjs`): аватарка, значки, достижения, друзья.
Чтобы игра давала достижения и показывала личные аватарки, на каждой перерисовке стола сообщите платформе, что видит игрок:

```js
window.dispatchEvent(new CustomEvent("lc:game", { detail: { game: "my-game", key: roomCode || "practice", you: myId, view } }));
```

Правила (какие события что засчитывают) — в `platform/ach-rules.mjs`, сами достижения и значки — в `platform/achievements.mjs`.
Фото игроков: `window.lcFaces[id места]` (а у наших игр ещё `av:персонаж:цвет` и `col:цвет`) — адрес картинки, если у игрока есть аватарка.

## Правила изоляции (чтобы игры никогда не ломали друг друга)

| Что | Правило |
| --- | --- |
| **URL игры** | Только `/<slug>/` — все ссылки на CSS, JS, картинки внутри игры делайте **относительными** (`style.css`, `app.mjs`, `assets/card.png`) или с префиксом `/<slug>/`. |
| **API** | Только `/api/<slug>` (или `/api/<slug>/...`). Заняты: `/api/games`, `/api/health`, `/api/table`, `/api/account`, `/api/flip`, `/api/profile`. |
| **localStorage** | Используйте префикс `<slug>:*` (например `poker:name`). Единственный общий ключ — `msc:theme` (`"light"` / `"dark"`). |
| **Данные на диске** | Сохраняйте только внутрь переданного `dataDir` (например `join(dataDir, "<slug>-rooms.json")`), никогда не пишите внутрь папки кода игры! |
| **Зависимости** | Предпочитайте чистый JS / ESM (Node.js ≥ 22.13 уже имеет встроенные `node:sqlite`, `fetch`, `crypto`, `node:test`). Так деплой остаётся мгновенным. |
| **Тёмная тема** | Скрипт `/platform/theme.mjs` выставляет `<html data-theme="dark">` и переключает тему по клику на любую кнопку с `id="themeToggle"`. |

## Шаг 4. Проверьте и задеплойте

```bash
npm run check   # проверка манифеста, уникальности slug и API
npm start       # запуск локально на http://localhost:4173/
```

После проверки:
```bash
git checkout -b feat/my-game
git add games/my-game
git commit -m "Add my-game"
git push -u origin feat/my-game
```

Откройте Pull Request в `main` на GitHub — автоматическая проверка прогонит `npm run check` и `npm test`. После мержа в `main` игра сама задеплоится на `https://slopopopiya.fun/my-game/`.

---

## Готовый промпт для генерации новой игры через ИИ

Если вы делаете игру с помощью ChatGPT, Claude, Gemini или Cursor — скопируйте этот блок и вставьте в начало запроса:

```text
Создай новую браузерную игру для платформы Los Cerezos Games в папке games/<SLUG>/.

Обязательные требования платформы:
1. Стек: чистый HTML + CSS + ES-модули (.mjs), без npm-зависимостей и без шага сборки. Node.js >= 22.13.
2. В games/<SLUG>/game.mjs экспортируй default-объект манифеста:
   { slug, order, name, tagline, description, players, modes, badge, accent, icon, publicDir: new URL("./public/", import.meta.url), apiPrefixes?, createApi? }
3. Все файлы фронтенда лежат в games/<SLUG>/public/ (точка входа index.html). Все пути к ресурсам внутри игры — относительные (style.css, app.mjs и т.д.).
4. В public/index.html подключи общие файлы платформы:
   - <link rel="stylesheet" href="/platform/nav.css" />
   - <script src="/platform/theme.mjs"></script>
   - <script type="module" src="/platform/nav.mjs" data-game="<SLUG>"></script>
   - В шапку добавь <span data-platform-nav="<SLUG>"></span> и кнопку смены темы с id="themeToggle".
   - Поддержи светлую и тёмную тему через :root[data-theme="dark"].
5. localStorage ключи называй с префиксом "<SLUG>:*".
6. Если игре нужен онлайн-мультиплеер, реализуй createApi({ dataDir }) с маршрутом /api/<SLUG> и сохраняй комнаты в path.join(dataDir, "<SLUG>-rooms.json") (переживает перезапуск).
7. После создания проверь игру командой `npm run check` и запусти `npm start`.

Идея игры: <ОПИШИТЕ ИГРУ ЗДЕСЬ>
```
