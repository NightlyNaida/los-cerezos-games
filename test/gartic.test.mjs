import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "../server.mjs";
import { newGame, act, tick, view, ownerIndex, validImage } from "../games/gartic/public/gartic-game.mjs";
import { Rooms } from "../games/gartic/server/gartic-rooms.mjs";

const TINY_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

test("gartic-game: цепочки по кругу, валидация, таймер, показ и реакции", () => {
  const seats = [
    { id: "p1", name: "Аня", avatar: { ch: 0, color: 0 } },
    { id: "p2", name: "Боря", avatar: { ch: 1, color: 1 } },
    { id: "p3", name: "Вика", avatar: { ch: 2, color: 2 } },
  ];

  // Проверка, что в каждом раунде все 3 игрока заполняют разные альбомы
  for (let r = 0; r < 3; r++) {
    const owners = new Set([0, 1, 2].map((i) => ownerIndex(i, r, 3)));
    assert.equal(owners.size, 3);
  }

  assert.equal(validImage(TINY_PNG), true);
  assert.equal(validImage("not-an-image"), false);
  assert.equal(validImage("data:image/svg+xml;base64,PHN2Zz4="), false);

  const t0 = 1_000_000;
  const G = newGame(seats, { drawSec: 60 }, t0);
  assert.equal(G.phase, "play");
  assert.equal(G.round, 0);
  assert.equal(G.kind, "text");

  // Пустая фраза запрещена
  assert.throws(() => act(G, "p1", "submit", { text: "   " }, "p1", t0), /Напишите фразу/);

  // Раунд 0 (текст) + unsubmit
  act(G, "p1", "submit", { text: "Кот в скафандре" }, "p1", t0);
  assert.equal(view(G, "p1").doneCount, 1);
  act(G, "p1", "unsubmit", {}, "p1", t0);
  assert.equal(view(G, "p1").doneCount, 0);
  act(G, "p1", "submit", { text: "Кот в скафандре" }, "p1", t0);
  act(G, "p2", "submit", { text: "Бабушка на скейте" }, "p1", t0);
  act(G, "p3", "submit", { text: "Пингвин с шашлыком" }, "p1", t0);

  // Все сдали -> автоматически перешли в раунд 1 (рисование)
  assert.equal(G.round, 1);
  assert.equal(G.kind, "draw");
  const v1 = view(G, "p1");
  assert.equal(v1.prompt.kind, "text");
  assert.ok(v1.prompt.value.length > 0);

  // Неверный рисунок запрещён
  assert.throws(() => act(G, "p1", "submit", { image: "bad" }, "p1", t0), /Некорректный рисунок/);

  // Игрок 1 сдал рисунок, остальные не успели -> сработал таймер tick()
  act(G, "p1", "submit", { image: TINY_PNG }, "p1", t0 + 1000);
  assert.equal(tick(G, G.deadline - 100), false);
  assert.equal(tick(G, G.deadline), true);

  // Перешли в раунд 2 (угадывание текста)
  assert.equal(G.round, 2);
  assert.equal(G.kind, "text");

  // Не-хозяин не может переключать этап
  assert.throws(() => act(G, "p2", "hostNext", {}, "p1", t0), /Только хозяин/);

  // Хозяин завершает раунд принудительно -> переход в reveal
  act(G, "p1", "hostNext", {}, "p1", t0);
  assert.equal(G.phase, "reveal");
  assert.equal(G.showAlbum, 0);
  assert.equal(G.showStep, 0);

  // Реакции (добавление и снятие)
  act(G, "p2", "react", { album: 0, step: 0, emoji: "😂" }, "p1", t0);
  assert.deepEqual(G.albums[0].steps[0].reactions["😂"], ["p2"]);
  act(G, "p2", "react", { album: 0, step: 0, emoji: "😂" }, "p1", t0);
  assert.deepEqual(G.albums[0].steps[0].reactions["😂"], []);

  // Пролистать все шаги всех 3 альбомов до конца -> phase === "over"
  for (let i = 0; i < 8; i++) act(G, "p1", "hostNext", {}, "p1", t0);
  assert.equal(G.phase, "reveal");
  act(G, "p1", "hostNext", {}, "p1", t0);
  assert.equal(G.phase, "over");

  // Переключение альбомов в конце
  act(G, "p2", "selectAlbum", { album: 2 }, "p1", t0);
  assert.equal(G.showAlbum, 2);
});

test("gartic HTTP API: создание комнаты, вход, настройки, полный матч и long-poll", async (t) => {
  const dataDir = await mkdtemp(join(tmpdir(), "lc-gartic-test-"));
  const { server, close } = await createServer({ dataDir });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  t.after(async () => {
    await close();
    await rm(dataDir, { recursive: true, force: true });
  });

  const post = (qs, body, key = null) =>
    fetch(`${base}/api/gartic${qs}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(key ? { Authorization: `Bearer ${key}` } : {}),
      },
      body: JSON.stringify(body),
    });

  // 1. Создание комнаты
  const r1 = await (await post("", { action: "create", name: "Хозяин", avatar: { ch: 0, color: 0 } })).json();
  assert.ok(r1.code && r1.key);
  const code = r1.code;

  // 2. Вход второго игрока
  const r2 = await (await post(`?room=${code}`, { action: "join", name: "Гость", avatar: { ch: 0, color: 0 } })).json();
  assert.ok(r2.key);
  assert.equal(r2.seats.length, 2);
  // Аватары не совпали
  assert.notDeepEqual(r2.seats[0].avatar, r2.seats[1].avatar);

  // 3. Проверка since === rev (long-poll)
  const pollSame = await (await fetch(`${base}/api/gartic?room=${code}&since=${r2.rev}`, { headers: { Authorization: `Bearer ${r2.key}` } })).json();
  assert.equal(pollSame.same, true);

  // 4. Настройка времени и старт
  const setRes = await post(`?room=${code}`, { action: "settings", drawSec: 45 }, r1.key);
  assert.equal(setRes.status, 200);
  const stRes = await (await post(`?room=${code}`, { action: "start" }, r1.key)).json();
  assert.equal(stRes.game.phase, "play");
  assert.equal(stRes.game.rounds, 2);

  // 5. Раунд 0 (текст) -> Раунд 1 (рисунок) -> Финал (reveal)
  await post(`?room=${code}`, { action: "submit", text: "Енот с пылесосом" }, r1.key);
  const afterR0 = await (await post(`?room=${code}`, { action: "submit", text: "Кот в тапках" }, r2.key)).json();
  assert.equal(afterR0.game.round, 1);
  assert.equal(afterR0.game.kind, "draw");

  await post(`?room=${code}`, { action: "submit", image: TINY_PNG }, r1.key);
  const afterR1 = await (await post(`?room=${code}`, { action: "submit", image: TINY_PNG }, r2.key)).json();
  assert.equal(afterR1.game.phase, "reveal");
  assert.equal(afterR1.game.albums.length, 2);

  // 6. Реакция и возврат в лобби
  const reactRes = await post(`?room=${code}`, { action: "react", album: 0, step: 0, emoji: "🔥" }, r2.key);
  assert.equal(reactRes.status, 200);
  const lobbyRes = await (await post(`?room=${code}`, { action: "lobby" }, r1.key)).json();
  assert.equal(lobbyRes.game, null);
});
