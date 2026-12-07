// /api/profile — общий профиль игрока на всей платформе: аватарка, значки, достижения, друзья.
//
// Аккаунты (логин и пароль) — те же, что в «Слопопопии»: вход и регистрация идут через её
// /api/account, а здесь мы только узнаём, кто вошёл, по её cookie slopo_session.
// Профили лежат отдельно, в dataDir/profiles.sqlite.
//
//   GET  /api/profile                 → свой профиль, друзья, заявки, приглашения ({ user: null }, если не вошли)
//   GET  /api/profile?user=<ник>      → чужой профиль
//   GET  /api/profile/catalog         → список игр и достижений
//   GET  /api/profile/avatar/<pub>    → картинка аватарки
//   GET  /api/profile/faces?game=&room= → { faces: { место: адрес аватарки } } — фото игроков за столом
//   POST /api/profile  { action, ... } → track | avatar | badges | friend-add | friend-accept |
//                                        friend-remove | invite | dismiss | sit

import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { CATALOG, UserError, createProfileService, dispatch } from "./profile-service.mjs";

const MAX_BODY = 120 * 1024;
const COOKIE = "slopo_session";

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" });
  res.end(JSON.stringify(payload));
}

function tokenOf(req) {
  const part = (req.headers.cookie || "").split(/;\s*/).find((p) => p.startsWith(COOKIE + "="));
  return part ? part.slice(COOKIE.length + 1) : "";
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (req.headers["sec-fetch-site"] === "cross-site") return false;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

async function readBody(req) {
  const chunks = [];
  let len = 0;
  for await (const chunk of req) {
    len += chunk.length;
    if (len > MAX_BODY) throw new UserError("Слишком большой запрос", 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export function sqliteStore(dataDir) {
  const db = new DatabaseSync(join(dataDir, "profiles.sqlite"));
  db.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000");
  db.exec("CREATE TABLE IF NOT EXISTS profiles(account_id TEXT PRIMARY KEY, pub TEXT NOT NULL UNIQUE, data TEXT NOT NULL)");

  // База аккаунтов «Слопопопии» — только читаем. Открываем лениво: её создаёт игра monopoly.
  let accounts = null;
  const accountsDb = () => {
    if (accounts) return accounts;
    const path = join(dataDir, "rooms.sqlite");
    if (!existsSync(path)) return null;
    accounts = new DatabaseSync(path);
    accounts.exec("PRAGMA busy_timeout=5000");
    return accounts;
  };
  const q = (sql, ...args) => {
    try {
      return accountsDb()?.prepare(sql).get(...args) || null;
    } catch {
      return null; // таблиц ещё нет — значит, и аккаунтов нет
    }
  };

  const getStmt = db.prepare("SELECT data FROM profiles WHERE account_id=?");
  const putStmt = db.prepare("INSERT INTO profiles(account_id,pub,data) VALUES(?,?,?) ON CONFLICT(account_id) DO UPDATE SET data=excluded.data");
  const pubStmt = db.prepare("SELECT account_id FROM profiles WHERE pub=?");

  return {
    get(id) {
      const row = getStmt.get(id);
      return row ? JSON.parse(row.data) : null;
    },
    put(id, p) {
      putStmt.run(id, p.pub, JSON.stringify(p));
    },
    byPub(pub) {
      return pubStmt.get(pub)?.account_id || null;
    },
    account(handle) {
      return q("SELECT id, login FROM accounts WHERE handle=?", handle);
    },
    loginOf(id) {
      return q("SELECT login FROM accounts WHERE id=?", id)?.login || null;
    },
    signedIn(token) {
      if (!/^[0-9a-f]{64}$/.test(token)) return null;
      const digest = createHash("sha256").update(token).digest("hex");
      return q(
        "SELECT a.id AS id, a.login AS login FROM account_sessions s JOIN accounts a ON a.id=s.account_id WHERE s.digest=? AND s.expires>?",
        digest,
        Math.floor(Date.now() / 1000),
      );
    },
    close() {
      db.close();
      accounts?.close();
    },
  };
}

export async function createProfileApi({ dataDir }) {
  const store = sqliteStore(dataDir);
  const service = createProfileService(store);

  // Все изменения идут по очереди, чтобы два запроса не перезаписали профиль друг друга.
  let queue = Promise.resolve();
  const serial = (fn) => {
    const run = queue.then(fn, fn);
    queue = run.catch(() => {});
    return run;
  };

  async function handleProfileApi(req, res, url) {
    const path = url.pathname;
    if (path !== "/api/profile" && !path.startsWith("/api/profile/")) return false;
    try {
      if (path === "/api/profile/catalog") {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-cache" });
        res.end(JSON.stringify(CATALOG));
        return true;
      }
      const avatarMatch = /^\/api\/profile\/avatar\/([0-9a-f]{18})$/.exec(path);
      if (avatarMatch && (req.method === "GET" || req.method === "HEAD")) {
        const dataUrl = await service.avatar(avatarMatch[1]);
        const m = dataUrl && /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(dataUrl);
        if (!m) {
          res.writeHead(404).end();
          return true;
        }
        const body = Buffer.from(m[2], "base64");
        res.writeHead(200, {
          "Content-Type": m[1],
          "Content-Length": String(body.length),
          "Cache-Control": "public, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
        });
        res.end(req.method === "HEAD" ? undefined : body);
        return true;
      }
      if (path === "/api/profile/faces" && req.method === "GET") {
        sendJson(res, 200, await serial(() => service.faces(url.searchParams.get("game"), url.searchParams.get("room"))));
        return true;
      }
      if (path !== "/api/profile") {
        sendJson(res, 404, { error: "Не найдено" });
        return true;
      }

      const user = store.signedIn(tokenOf(req));
      if (req.method === "GET") {
        const who = url.searchParams.get("user");
        if (who) sendJson(res, 200, await serial(() => service.show(who, user)));
        else if (!user) sendJson(res, 200, { user: null });
        else sendJson(res, 200, await serial(() => service.me(user, { touch: url.searchParams.get("quiet") !== "1" })));
        return true;
      }
      if (req.method !== "POST" || !sameOrigin(req)) {
        sendJson(res, 403, { error: "Запрос отклонён" });
        return true;
      }
      if (!String(req.headers["content-type"] || "").startsWith("application/json")) {
        sendJson(res, 415, { error: "Нужен JSON" });
        return true;
      }
      let input;
      try {
        input = JSON.parse(await readBody(req));
      } catch (e) {
        if (e instanceof UserError) throw e;
        throw new UserError("Некорректные данные");
      }
      sendJson(res, 200, await serial(() => dispatch(service, user, input)));
    } catch (e) {
      if (e instanceof UserError) sendJson(res, e.status, { error: e.message });
      else {
        console.error("[profile]", e);
        sendJson(res, 500, { error: "Ошибка сервера" });
      }
    }
    return true;
  }
  handleProfileApi.close = () => store.close();
  return handleProfileApi;
}
