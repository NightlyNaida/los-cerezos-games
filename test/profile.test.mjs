import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "../server.mjs";
import { ACHIEVEMENTS, STATS, GAMES, unlockedBy, withDerived } from "../platform/achievements.mjs";
import { createProfileService } from "../profile/profile-service.mjs";
import { RULES, fresh } from "../platform/ach-rules.mjs";

// Маленькая PNG 1×1 для проверки аватарки.
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

test("каталог достижений: по 15 на каждую игру, id уникальны, счётчики известны", () => {
  const ids = new Set();
  for (const a of ACHIEVEMENTS) {
    assert.ok(!ids.has(a.id), "дубль " + a.id);
    ids.add(a.id);
    assert.ok(STATS[a.stat], "неизвестный счётчик " + a.stat);
    assert.ok([1, 2, 3, 4].includes(a.tier));
  }
  for (const g of Object.keys(GAMES)) {
    assert.equal(ACHIEVEMENTS.filter((a) => a.game === g).length, 15, "игра " + g);
  }
  const s = withDerived({ "flip.played": 3, "flip.won": 2, "rasp.played": 1 }, Date.now() - 8 * 86400000);
  assert.equal(s["all.played"], 4);
  assert.equal(s["all.won"], 2);
  assert.equal(s["all.tried"], 2);
  assert.equal(s["all.days"], 8);
  const u = unlockedBy(s);
  assert.ok(u.includes("all.welcome") && u.includes("all.week") && !u.includes("all.month"));
});

test("правила: журнал не считается дважды, новая партия за тем же столом считается заново", () => {
  const mem = {};
  const log = [
    { id: 1, text: "Раунд 1. Первая карта — 5" },
    { id: 2, text: "Я кладёт 2× синяя 5" },
    { id: 3, text: "Я выигрывает раунд (+120) и весь матч — 520 очков!" },
  ];
  const players = [{ id: "me", name: "Я", score: 520 }, { id: "b", name: "Бот", score: 0 }];
  const run = (l) => {
    const d = { add: {}, max: {} };
    RULES.flip({ players, log: l }, "me", mem, {
      add: (k, n = 1) => (d.add[k] = (d.add[k] || 0) + n),
      max: (k, v) => (d.max[k] = Math.max(d.max[k] || 0, v)),
    });
    return d;
  };
  const first = run(log);
  assert.deepEqual(first.add, { double: 1, rounds: 1, played: 1, won: 1, dry: 1 });
  assert.equal(first.max.big, 120);
  assert.deepEqual(run(log).add, {}); // та же перерисовка — ничего нового
  assert.deepEqual(run(log.slice(0, 2)).add.played, undefined); // новая партия (номера пошли заново), до конца ещё не дошла
  assert.equal(fresh({}, [], (e) => e.id, (e) => e.text).length, 0);
});

test("сервис профилей: заявки в друзья, приглашения и проверка значков", async () => {
  const rows = new Map();
  const accounts = new Map([
    ["a", { id: "A", login: "Аня" }],
    ["b", { id: "B", login: "Боря" }],
  ]);
  const store = {
    get: (id) => (rows.has(id) ? structuredClone(rows.get(id)) : null),
    put: (id, p) => rows.set(id, structuredClone(p)),
    byPub: (pub) => [...rows].find(([, p]) => p.pub === pub)?.[0] || null,
    account: (h) => ({ "аня": accounts.get("a"), "боря": accounts.get("b") })[h] || null,
    loginOf: (id) => [...accounts.values()].find((x) => x.id === id)?.login || null,
  };
  const s = createProfileService(store);
  const A = { id: "A", login: "Аня" };
  const B = { id: "B", login: "Боря" };
  assert.equal((await s.friendAdd(A, "БОРЯ")).status, "outgoing");
  await assert.rejects(s.invite(A, "Боря", "/flip/?room=ABCD"), /только друзей/);
  assert.equal((await s.friendAdd(B, "аня")).status, "friend"); // встречная заявка = сразу дружба
  await s.invite(A, "Боря", "/flip/?room=ABCD");
  await assert.rejects(s.invite(A, "Боря", "https://example.com/"), /ссылка/);
  const me = await s.me(B);
  assert.equal(me.friends[0].login, "Аня");
  assert.equal(me.invites[0].url, "/flip/?room=ABCD");
  await assert.rejects(s.setBadges(B, ["flip.win"]), /не получен/);
  const r = await s.track(B, { game: "flip", add: { played: 1, won: 1 } });
  assert.ok(r.fresh.includes("flip.win"));
  assert.deepEqual((await s.setBadges(B, ["flip.win"])).badges, ["flip.win"]);
  await assert.rejects(s.track(B, { game: "flip", add: { hack: 1 } }), /Неизвестный счётчик/);
  await assert.rejects(s.track(B, { game: "flip", max: { played: 5 } }), /Неизвестный счётчик/);
  await s.friendRemove(A, "Боря");
  assert.equal((await s.me(B)).friends.length, 0);
});

test("/api/profile end-to-end: вход через аккаунт Слопопопии, достижения, аватарка, друзья", async (t) => {
  const dataDir = await mkdtemp(join(tmpdir(), "lc-profile-test-"));
  const { server, close } = await createServer({ dataDir });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await close();
    await rm(dataDir, { recursive: true, force: true });
  });

  const post = (path, body, cookie = "") =>
    fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json", Origin: base, ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body) });
  async function register(login) {
    const r = await post("/api/account", { action: "register", login, password: "test-pass-" + login });
    assert.equal(r.status, 201);
    return r.headers.get("set-cookie").split(";")[0];
  }

  // Без входа — гость.
  assert.deepEqual(await (await fetch(base + "/api/profile")).json(), { user: null });
  assert.equal((await post("/api/profile", { action: "track", game: "flip", add: { played: 1 } })).status, 401);

  const anya = await register("Аня");
  const borya = await register("Боря");

  const me = await (await fetch(base + "/api/profile", { headers: { Cookie: anya } })).json();
  assert.equal(me.user.login, "Аня");
  assert.ok(me.profile.unlocked["all.welcome"], "медаль за регистрацию");

  const tr = await (await post("/api/profile", { action: "track", game: "babah", add: { played: 1, won: 1, drop: 1 } }, anya)).json();
  assert.ok(tr.fresh.includes("babah.win") && tr.fresh.includes("babah.drop"));
  assert.equal((await post("/api/profile", { action: "badges", badges: ["babah.win", "all.welcome"] }, anya)).status, 400); // на показ — только один значок
  assert.equal((await post("/api/profile", { action: "badges", badges: ["babah.win"] }, anya)).status, 200);
  assert.equal((await post("/api/profile", { action: "badges", badges: ["mafia.win"] }, anya)).status, 400);

  const av = await (await post("/api/profile", { action: "avatar", avatar: PNG }, anya)).json();
  assert.match(av.avatar, /^\/api\/profile\/avatar\/[0-9a-f]{18}\?v=1$/);
  const img = await fetch(base + av.avatar);
  assert.equal(img.status, 200);
  assert.equal(img.headers.get("content-type"), "image/png");
  assert.equal((await post("/api/profile", { action: "avatar", avatar: "data:image/png;base64,PHN2Zz4=" }, anya)).status, 400);

  // Друзья и приглашение.
  assert.equal((await post("/api/profile", { action: "friend-add", login: "боря" }, anya)).status, 200);
  assert.equal((await post("/api/profile", { action: "friend-accept", login: "Аня" }, borya)).status, 200);
  assert.equal((await post("/api/profile", { action: "invite", login: "Боря", url: "/babah/?room=ABCD" }, anya)).status, 200);
  const bor = await (await fetch(base + "/api/profile", { headers: { Cookie: borya } })).json();
  assert.equal(bor.friends[0].login, "Аня");
  assert.equal(bor.invites[0].from.login, "Аня");

  // Чужой профиль виден по нику.
  const pub = await (await fetch(base + "/api/profile?user=" + encodeURIComponent("аня"))).json();
  assert.equal(pub.profile.login, "Аня");
  assert.deepEqual(pub.profile.badges, ["babah.win"]);
  assert.equal(pub.profile.games.babah.won, 1);
  assert.equal((await fetch(base + "/api/profile?user=nobody")).status, 404);

  // Чужой сайт не может менять профиль.
  const cross = await fetch(base + "/api/profile", { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://evil.example", Cookie: anya }, body: "{}" });
  assert.equal(cross.status, 403);

  // Общие файлы профиля раздаются.
  for (const p of ["/platform/profile.mjs", "/platform/profile.css", "/platform/achievements.mjs", "/platform/medals.mjs", "/platform/ach-rules.mjs"]) {
    assert.equal((await fetch(base + p)).status, 200, p);
  }
});
