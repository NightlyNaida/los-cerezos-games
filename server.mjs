import http from "node:http";
import { readFile, mkdir, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { networkInterfaces } from "node:os";
import { loadGames, publicGameInfo } from "./games/registry.mjs";
import { createProfileApi } from "./profile/profile-api.mjs";

const ROOT = fileURLToPath(new URL("./", import.meta.url));
const PLATFORM_DIR = join(ROOT, "platform");
const HUB_INDEX = join(PLATFORM_DIR, "hub", "index.html");
const DATA_DIR = process.env.DATA_DIR || join(ROOT, "data");
const PUBLIC_ORIGIN = process.env.PUBLIC_ORIGIN || "";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
};

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload));
}

async function serveFile(req, res, baseDir, relPath, { cacheControl = "no-cache" } = {}) {
  const safeBase = resolve(baseDir);
  const cleaned = relPath.replace(/^\/+/, "");
  const filePath = resolve(safeBase, cleaned);
  if (filePath !== safeBase && !filePath.startsWith(safeBase + sep)) {
    res.writeHead(403).end("Forbidden");
    return true;
  }
  try {
    const info = await stat(filePath);
    if (!info.isFile()) return false;
    const body = await readFile(filePath);
    const type = MIME_TYPES[extname(filePath).toLowerCase()] || "application/octet-stream";
    const total = body.length;
    const range = req.headers.range;
    if (range && /^bytes=\d*-\d*$/.test(range)) {
      const [startStr, endStr] = range.slice(6).split("-");
      const start = startStr ? Number(startStr) : Math.max(0, total - Number(endStr));
      const end = endStr ? Math.min(total - 1, Number(endStr)) : total - 1;
      if (start > end || start >= total) {
        res.writeHead(416, { "Content-Range": `bytes */${total}` }).end();
        return true;
      }
      const chunk = body.subarray(start, end + 1);
      res
        .writeHead(206, {
          "Content-Type": type,
          "Content-Range": `bytes ${start}-${end}/${total}`,
          "Accept-Ranges": "bytes",
          "Content-Length": String(chunk.length),
          "Cache-Control": cacheControl,
        })
        .end(req.method === "HEAD" ? undefined : chunk);
      return true;
    }
    res
      .writeHead(200, {
        "Content-Type": type,
        "Accept-Ranges": "bytes",
        "Content-Length": String(total),
        "Cache-Control": cacheControl,
      })
      .end(req.method === "HEAD" ? undefined : body);
    return true;
  } catch {
    return false;
  }
}

export async function createServer({ dataDir = DATA_DIR, publicOrigin = PUBLIC_ORIGIN } = {}) {
  await mkdir(dataDir, { recursive: true });
  const games = await loadGames();
  const gamesBySlug = new Map();
  const apiHandlers = [];

  for (const game of games) {
    gamesBySlug.set(game.slug, game);
    if (typeof game.createApi === "function") {
      const handler = await game.createApi({ dataDir, publicOrigin });
      if (typeof handler === "function") {
        apiHandlers.push({ slug: game.slug, prefixes: game.apiPrefixes, handler });
      }
    }
  }

  const gamesManifest = games.map(publicGameInfo);
  // Профиль игрока на всей платформе: аватарка, значки, достижения, друзья (аккаунты — из Слопопопии).
  const profileApi = await createProfileApi({ dataDir });

  const server = http.createServer(async (req, res) => {
    try {
      const base = publicOrigin || "http://" + (req.headers.host || "localhost");
      const url = new URL(req.url || "/", base);
      const pathname = decodeURIComponent(url.pathname);

      // 1. Platform API endpoints
      if (pathname === "/api/games") {
        sendJson(res, 200, { games: gamesManifest });
        return;
      }
      if (pathname === "/api/health") {
        sendJson(res, 200, { ok: true, games: games.map((g) => g.slug) });
        return;
      }

      // 2. Game API endpoints
      if (pathname.startsWith("/api/")) {
        if (pathname === "/api/profile" || pathname.startsWith("/api/profile/")) {
          if (await profileApi(req, res, url)) return;
        }
        for (const entry of apiHandlers) {
          const matches =
            entry.prefixes.length === 0 ||
            entry.prefixes.some((p) => pathname === p || pathname.startsWith(p + "/"));
          if (!matches) continue;
          if (await entry.handler(req, res, url)) return;
        }
        sendJson(res, 404, { error: "API route not found" });
        return;
      }

      // Only GET / HEAD for pages and static files
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405).end("Method Not Allowed");
        return;
      }

      // 3. Root route: backwards-compatible redirects for legacy Слопопопия links + Hub page
      if (pathname === "/") {
        if (url.searchParams.has("room") || url.searchParams.has("lab")) {
          res
            .writeHead(302, {
              Location: "/monopoly/" + url.search,
              "Cache-Control": "no-store",
            })
            .end();
          return;
        }
        const returning =
          !url.search &&
          /(?:^|;\s*)awardReturn=([A-Z2-9]{8})(?:;|$)/.exec(req.headers.cookie || "");
        if (returning) {
          res
            .writeHead(302, {
              Location: "/monopoly/?room=" + returning[1],
              "Cache-Control": "no-store",
              "Set-Cookie": "awardReturn=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict",
            })
            .end();
          return;
        }
        const body = await readFile(HUB_INDEX);
        res
          .writeHead(200, {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-cache",
          })
          .end(body);
        return;
      }

      // 4. Shared platform files (/platform/*)
      if (pathname.startsWith("/platform/")) {
        const rel = pathname.slice("/platform/".length);
        if (await serveFile(req, res, PLATFORM_DIR, rel)) return;
        res.writeHead(404).end("Not found");
        return;
      }

      // 5. Game routes (/<slug> and /<slug>/*)
      const parts = pathname.split("/").filter(Boolean);
      const slug = parts[0];
      const game = slug ? gamesBySlug.get(slug) : null;
      if (game) {
        // Redirect /<slug> -> /<slug>/ so relative paths inside games always work
        if (pathname === `/${slug}`) {
          res
            .writeHead(302, { Location: `/${slug}/${url.search}` })
            .end();
          return;
        }
        const rel = pathname.slice(slug.length + 2); // strip "/<slug>/"
        if (!rel || rel === "index.html") {
          if (typeof game.renderIndex === "function") {
            await game.renderIndex(req, res, url);
            return;
          }
          if (await serveFile(req, res, game.publicDirPath, "index.html", { cacheControl: "no-cache" })) {
            return;
          }
        }
        if (await serveFile(req, res, game.publicDirPath, rel)) return;
      }

      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
    } catch (err) {
      console.error("[server]", err);
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" }).end("Internal Server Error");
      }
    }
  });

  async function close() {
    await new Promise((resolve) => server.close(resolve));
    profileApi.close();
    for (const entry of apiHandlers) {
      await entry.handler.close?.();
    }
  }

  return { server, games, close };
}

const isMain =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const port = Number(process.env.PORT || 4173);
  const host = process.env.HOST || "0.0.0.0";
  const { server, games, close } = await createServer();
  server.listen(port, host, () => {
    console.log(`Los Cerezos Games — запущено игр: ${games.length}`);
    console.log(`  Витрина: http://localhost:${port}/`);
    for (const g of games) {
      console.log(`  ${g.icon} ${g.name}: http://localhost:${port}${g.href}`);
    }
    for (const net of Object.values(networkInterfaces()).flat()) {
      if (net?.family === "IPv4" && !net.internal) {
        console.log(`  LAN:     http://${net.address}:${port}/`);
      }
    }
  });
  for (const sig of ["SIGINT", "SIGTERM"]) {
    process.on(sig, () => {
      close().finally(() => process.exit(0));
    });
  }
}
