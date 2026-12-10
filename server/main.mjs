import { createServer } from "node:http";
import {
  createHash,
  randomBytes,
  scrypt as derive,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { readFile, mkdir } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";

const port = Number(process.env.PORT ?? 4190);
const host = process.env.HOST ?? "127.0.0.1";
const origin = process.env.CAMPUS_ORIGIN ?? "http://localhost:" + port;
const secure = new URL(origin).protocol === "https:";
if (
  !secure &&
  !["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname)
)
  throw Error("Use an HTTPS origin");
const dataDir = resolve(process.env.CAMPUS_DATA ?? ".campus-data");
const dist = resolve("dist");
await mkdir(dataDir, { recursive: true });
const db = new DatabaseSync(resolve(dataDir, "campus.sqlite"));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON;
  CREATE TABLE IF NOT EXISTS accounts (name TEXT PRIMARY KEY, digest TEXT NOT NULL, revision INTEGER DEFAULT 0, save TEXT, backup TEXT);
  CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, name TEXT REFERENCES accounts(name) ON DELETE CASCADE, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS releases (id TEXT, version TEXT, manifest TEXT NOT NULL, files TEXT NOT NULL, state TEXT NOT NULL, PRIMARY KEY(id,version));
  CREATE TABLE IF NOT EXISTS publications (id TEXT PRIMARY KEY, version TEXT NOT NULL, prior TEXT);
  CREATE TABLE IF NOT EXISTS scores (category TEXT, run TEXT PRIMARY KEY, nickname TEXT, seconds REAL, deaths INTEGER);`);
const scrypt = promisify(derive);
const hash = (value) => createHash("sha256").update(value).digest("hex");
const validId = /^[a-z][a-z0-9-]{0,79}$/;
const saveKey =
  /^(save|track-[a-z0-9-]+|new-[a-z0-9-]+|content-progress|player-profile|field-records|settings|personal-bests)(\.[a-z0-9-]+)?$/;
const publishVersion = /^1\.\d{1,6}\.\d{1,6}$/;
const inspect = new Map();
const bundled = JSON.parse(
  await readFile(resolve(dist, "content/releases.json"), "utf8"),
);
const mime = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".json": "application/json",
  ".webp": "image/webp",
  ".png": "image/png",
  ".ogg": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
};
function answer(res, code, body, headers = {}) {
  res.writeHead(code, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    ...headers,
  });
  res.end(JSON.stringify(body));
}
function fail(status, msg) {
  throw Object.assign(Error(msg), { status });
}
function rate(key, max) {
  const now = Date.now();
  if (inspect.size > 3000) {
    for (const [id, row] of inspect) if (row.until < now) inspect.delete(id);
    if (inspect.size > 3000 && !inspect.has(key))
      fail(429, "Try again shortly");
  }
  let row = inspect.get(key);
  if (!row || row.until < now)
    inspect.set(key, (row = { count: 0, until: now + 60000 }));
  if (++row.count > max) fail(429, "Try again in a minute");
}
async function body(req, limit = 350000) {
  if (!req.headers["content-type"]?.startsWith("application/json"))
    fail(415, "JSON required");
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > limit) fail(413, "Request too large");
    chunks.push(chunk);
  }
  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks));
  } catch {
    fail(400, "Invalid JSON");
  }
  if (!data || typeof data !== "object" || Array.isArray(data))
    fail(400, "Expected an object");
  return data;
}
function bearer(req, secret) {
  return Boolean(
    secret &&
      secret.length >= 24 &&
      timingSafeEqual(
        Buffer.from(hash(req.headers.authorization ?? "")),
        Buffer.from(hash("Bearer " + secret)),
      ),
  );
}
function cookie(value, maxAge) {
  return {
    "Set-Cookie":
      "campus_session=" +
      value +
      "; Path=/api; HttpOnly; SameSite=Strict; Max-Age=" +
      maxAge +
      (secure ? "; Secure" : ""),
  };
}
function session(req) {
  const token = req.headers.cookie?.match(
    /(?:^|; )campus_session=([a-f0-9]{64})(?:;|$)/,
  )?.[1];
  return (
    token &&
    db
      .prepare("SELECT token,name FROM sessions WHERE token=? AND expires>?")
      .get(hash(token), Date.now())
  );
}
const cloud = (row) => ({
  revision: row.revision,
  save: JSON.parse(row.save ?? "null"),
  hasBackup: Boolean(row.backup),
});
function published() {
  const rows = db
    .prepare(
      `SELECT r.manifest, prior.manifest AS previous FROM publications p
    JOIN releases r ON r.id=p.id AND r.version=p.version
    LEFT JOIN releases prior ON prior.id=p.id AND prior.version=p.prior`,
    )
    .all();
  const all = [
    ...bundled,
    ...rows.flatMap((row) => {
      const next = JSON.parse(row.manifest);
      if (!next.publishAt || Date.parse(next.publishAt) <= Date.now())
        return [next];
      return row.previous ? [JSON.parse(row.previous)] : [];
    }),
  ];
  const ready = new Map(
    all
      .filter(
        (r) =>
          r.enabled && (!r.publishAt || Date.parse(r.publishAt) <= Date.now()),
      )
      .map((r) => [r.id, r]),
  );
  for (let n = 0; n < all.length; n++)
    for (const [id, release] of ready)
      if (release.depends.some((dep) => !ready.has(dep))) ready.delete(id);
  return [...ready.values()];
}
let validator;
async function verifyPack(manifest, uploaded) {
  if (
    !manifest ||
    !validId.test(manifest.id) ||
    !publishVersion.test(manifest.version) ||
    bundled.some((p) => p.id === manifest.id) ||
    !Array.isArray(manifest.files) ||
    !manifest.files.length ||
    manifest.files.length > 100 ||
    !uploaded ||
    typeof uploaded !== "object" ||
    typeof manifest.description !== "string" ||
    typeof manifest.changelog !== "string" ||
    typeof manifest.enabled !== "boolean" ||
    (manifest.publishAt &&
      (typeof manifest.publishAt !== "string" ||
        !Number.isFinite(Date.parse(manifest.publishAt))))
  )
    fail(400, "Invalid release metadata");
  const prefix =
    "content/packs/" +
    manifest.id +
    "/" +
    manifest.version.replaceAll(".", "-") +
    "/";
  const files = {};
  manifest.files = manifest.files.map(({ path }) => {
    if (
      typeof path !== "string" ||
      !path.startsWith(prefix) ||
      !/^[a-z0-9-]+\.(json|webp|png|ogg)$/.test(path.slice(prefix.length)) ||
      typeof uploaded[path] !== "string" ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(uploaded[path])
    )
      fail(400, "Invalid release file");
    const bytes = Buffer.from(uploaded[path], "base64");
    const ext = extname(path);
    if (
      bytes.length > 1500000 ||
      (ext === ".png" &&
        bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") ||
      (ext === ".webp" &&
        (bytes.toString("ascii", 0, 4) !== "RIFF" ||
          bytes.toString("ascii", 8, 12) !== "WEBP")) ||
      (ext === ".ogg" && bytes.toString("ascii", 0, 4) !== "OggS")
    )
      fail(400, "Unsupported asset file");
    files[path] = bytes.toString("base64");
    return { path, sha256: hash(bytes) };
  });
  validator ??= import("vite").then(async ({ createServer }) => {
    const vite = await createServer({
      server: { middlewareMode: true, watch: null, ws: false },
      configFile: false,
    });
    return {
      releases: await vite.ssrLoadModule("/src/live/releases.ts"),
      level: await vite.ssrLoadModule("/src/content/validation.ts"),
    };
  });
  const check = await validator;
  try {
    const others = published().filter((p) => p.id !== manifest.id);
    const catalog = check.releases.validateRelease(
      { ...manifest, enabled: true, publishAt: undefined },
      others,
    );
    const gather = (id, seen) => {
      if (seen.has(id)) throw Error("Circular content dependency");
      const pack =
        id === manifest.id ? manifest : others.find((p) => p.id === id);
      for (const dep of pack?.depends ?? [])
        gather(dep, new Set([...seen, id]));
    };
    gather(manifest.id, new Set());
    for (const item of manifest.levels) {
      const entry = check.releases.levelFile(manifest, item.id);
      const level = check.level.checked(
        JSON.parse(Buffer.from(files[entry.path], "base64")),
        catalog,
      );
      if (
        item.id !== level.id ||
        item.version !== level.version ||
        item.chapter !== level.chapter
      )
        throw Error("Level metadata mismatch");
    }
    for (const f of manifest.files)
      if (
        f.path.endsWith(".json") &&
        !manifest.levels.some(
          (l) => check.releases.levelFile(manifest, l.id)?.path === f.path,
        )
      )
        throw Error("Unregistered level JSON");
  } catch (error) {
    fail(400, error.message);
  }
  return files;
}

createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (secure) res.setHeader("Strict-Transport-Security", "max-age=31536000");
  let url;
  try { url = new URL(req.url, origin); } catch { return answer(res, 400, { error: "Invalid URL" }); }
  const path = url.pathname;
  const method = req.method;
  const ip = req.socket.remoteAddress;
  try {
    if (path === "/healthz" && method === "GET") {
      db.prepare("SELECT 1").get();
      return answer(res, 200, { status: "ready" });
    }
    if (path.startsWith("/api/")) {
      rate("api:" + ip, 150);
      if (method !== "GET" && req.headers.origin !== origin)
        fail(403, "Request origin denied");
      if (path === "/api/releases" && method === "GET")
        return answer(res, 200, published());
      if (path === "/api/account" && method === "GET")
        return answer(res, 200, { name: session(req)?.name ?? null });
      if (
        ["/api/account/register", "/api/account/login"].includes(path) &&
        method === "POST"
      ) {
        rate("login:" + ip, 10);
        const { name, password } = await body(req, 1024);
        if (
          typeof name !== "string" ||
          !/^[a-z0-9_-]{3,32}$/.test(name) ||
          typeof password !== "string" ||
          password.length < 12 ||
          password.length > 128
        )
          fail(
            400,
            "Use a lowercase nickname and a password of 12 to 128 characters",
          );
        if (path.endsWith("/register")) {
          const salt = randomBytes(16).toString("hex");
          const digest = Buffer.from(await scrypt(password, salt, 64)).toString(
            "hex",
          );
          if (
            !db
              .prepare(
                "INSERT OR IGNORE INTO accounts(name,digest) VALUES(?,?)",
              )
              .run(name, salt + ":" + digest).changes
          )
            fail(409, "Nickname unavailable");
        } else {
          const row = db
            .prepare("SELECT digest FROM accounts WHERE name=?")
            .get(name);
          const [salt, digest] = (
            row?.digest ?? "0".repeat(32) + ":" + "0".repeat(128)
          ).split(":");
          const candidate = await scrypt(password, salt, 64);
          if (!row || !timingSafeEqual(candidate, Buffer.from(digest, "hex")))
            fail(401, "Invalid login");
        }
        const value = randomBytes(32).toString("hex");
        db.prepare("DELETE FROM sessions WHERE expires < ?").run(Date.now());
        db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
          hash(value),
          name,
          Date.now() + 604800000,
        );
        return answer(res, 200, { name }, cookie(value, 604800));
      }
      if (path === "/api/account/logout" && method === "POST") {
        const current = session(req);
        if (current)
          db.prepare("DELETE FROM sessions WHERE token=?").run(current.token);
        return answer(res, 200, {}, cookie("", 0));
      }
      if (path.startsWith("/api/save") || path === "/api/account/delete") {
        const current = session(req);
        if (!current) fail(401, "Sign in first");
        const row = db
          .prepare("SELECT * FROM accounts WHERE name=?")
          .get(current.name);
        if (path === "/api/save" && method === "GET")
          return answer(res, 200, cloud(row));
        if (path === "/api/save" && method === "PUT") {
          const { revision, save } = await body(req);
          if (
            !Number.isSafeInteger(revision) ||
            revision < 0 ||
            save?.version !== 1 ||
            !publishVersion.test(save?.contentVersion) ||
            !save?.entries ||
            typeof save.entries !== "object" ||
            Array.isArray(save.entries) ||
            Object.keys(save.entries).some((key) => !saveKey.test(key))
          )
            fail(400, "Invalid save");
          if (
            !db
              .prepare(
                "UPDATE accounts SET backup=save, save=?, revision=revision+1 WHERE name=? AND revision=?",
              )
              .run(JSON.stringify(save), current.name, revision).changes
          )
            return answer(res, 409, {
              ...cloud(
                db
                  .prepare("SELECT * FROM accounts WHERE name=?")
                  .get(current.name),
              ),
              conflict: true,
            });
          return answer(
            res,
            200,
            cloud(
              db
                .prepare("SELECT * FROM accounts WHERE name=?")
                .get(current.name),
            ),
          );
        }
        if (path === "/api/save/backup" && method === "GET")
          return answer(res, 200, { save: JSON.parse(row.backup ?? "null") });
        if (path === "/api/account/delete" && method === "POST") {
          db.prepare("DELETE FROM accounts WHERE name=?").run(current.name);
          return answer(res, 200, {}, cookie("", 0));
        }
      }
      if (path === "/api/leaderboard" && method === "GET") {
        return answer(
          res,
          200,
          db
            .prepare(
              "SELECT nickname,seconds,deaths FROM scores WHERE category=? ORDER BY seconds LIMIT 50",
            )
            .all(url.searchParams.get("category")?.slice(0, 4096) ?? ""),
        );
      }
      if (path === "/api/leaderboard/verified" && method === "POST") {
        if (!bearer(req, process.env.CAMPUS_VERIFIER_TOKEN))
          fail(403, "A trusted verifier is required");
        const { category, run, nickname, seconds, deaths } = await body(
          req,
          8192,
        );
        if (
          typeof category !== "string" ||
          !/^speed-v1\/(level|chapter|campaign)\/(standard|events)\/\d+\//.test(
            category,
          ) ||
          category.length > 4096 ||
          typeof run !== "string" ||
          !/^[a-z0-9-]{16,80}$/.test(run) ||
          typeof nickname !== "string" ||
          !/^[a-z0-9 _-]{1,32}$/i.test(nickname) ||
          !Number.isFinite(seconds) ||
          seconds <= 0 ||
          !Number.isInteger(deaths) ||
          deaths < 0
        )
          fail(400, "Invalid verified result");
        if (
          !db
            .prepare("INSERT OR IGNORE INTO scores VALUES(?,?,?,?,?)")
            .run(category, run, nickname, seconds, deaths).changes
        )
          fail(409, "Verification ID already used");
        return answer(res, 201, {});
      }
      if (path.startsWith("/api/publishing/")) {
        res.once("finish", () => console.info(JSON.stringify({ at: new Date().toISOString(), area: "publishing", operation: path.slice(16, 80), status: res.statusCode })));
        if (!bearer(req, process.env.CAMPUS_PUBLISH_TOKEN))
          fail(403, "Publisher authorization required");
        if (path.endsWith("/releases") && method === "GET")
          return answer(res, 200, {
            drafts: db
              .prepare(
                "SELECT manifest,state FROM releases ORDER BY id,version",
              )
              .all()
              .map((r) => ({ ...r, manifest: JSON.parse(r.manifest) })),
            active: db.prepare("SELECT * FROM publications").all(),
          });
        if (path.endsWith("/draft") && method === "POST") {
          const { manifest, files } = await body(req, 6000000);
          const validated = await verifyPack(manifest, files);
          const old = db
            .prepare("SELECT state FROM releases WHERE id=? AND version=?")
            .get(manifest.id, manifest.version);
          if (old?.state === "published")
            fail(409, "Published versions are immutable");
          db.prepare("INSERT OR REPLACE INTO releases VALUES(?,?,?,?,?)").run(
            manifest.id,
            manifest.version,
            JSON.stringify(manifest),
            JSON.stringify(validated),
            "draft",
          );
          return answer(res, 200, manifest);
        }
        if (path.endsWith("/preview") && method === "POST") {
          const { id, version, level } = await body(req, 1024);
          const row = db
            .prepare("SELECT * FROM releases WHERE id=? AND version=?")
            .get(id, version);
          if (!row) fail(404, "Draft not found");
          const manifest = JSON.parse(row.manifest);
          const files = JSON.parse(row.files);
          await verifyPack(manifest, files);
          const check = await validator;
          const entry = check.releases.levelFile(manifest, level);
          if (!entry || !manifest.levels.some((item) => item.id === level))
            fail(404, "Draft level is missing");
          const catalog = check.releases.validateRelease(
            { ...manifest, enabled: true, publishAt: undefined },
            published().filter((p) => p.id !== id),
          );
          return answer(res, 200, {
            level: JSON.parse(Buffer.from(files[entry.path], "base64")),
            catalog,
          });
        }
        if (path.endsWith("/promote") && method === "POST") {
          const { id, version } = await body(req, 1024);
          const row = db
            .prepare("SELECT * FROM releases WHERE id=? AND version=?")
            .get(id, version);
          if (!row) fail(404, "Draft not found");
          await verifyPack(JSON.parse(row.manifest), JSON.parse(row.files));
          const prior = db
            .prepare("SELECT version FROM publications WHERE id=?")
            .get(id)?.version;
          if (prior !== version) {
            db.exec("BEGIN");
            try {
              db.prepare(
                "UPDATE releases SET state='published' WHERE id=? AND version=?",
              ).run(id, version);
              db.prepare(
                "INSERT OR REPLACE INTO publications VALUES(?,?,?)",
              ).run(id, version, prior ?? null);
              db.exec("COMMIT");
            } catch (error) {
              db.exec("ROLLBACK");
              throw error;
            }
          }
          return answer(res, 200, {});
        }
        if (path.endsWith("/rollback") && method === "POST") {
          const { id } = await body(req, 1024);
          const row = db
            .prepare("SELECT prior FROM publications WHERE id=?")
            .get(id);
          if (row?.prior)
            db.prepare(
              "UPDATE publications SET version=?, prior=NULL WHERE id=?",
            ).run(row.prior, id);
          else db.prepare("DELETE FROM publications WHERE id=?").run(id);
          return answer(res, 200, {});
        }
      }
      fail(404, "Endpoint not found");
    }
    if (method !== "GET" && method !== "HEAD") fail(405, "Method denied");
    if (path === "/content/releases.json") return answer(res, 200, published());
    const match = path.match(/^\/content\/packs\/([a-z0-9-]+)\/([0-9-]+)\//);
    if (match) {
      const row = db
        .prepare(
          "SELECT files,manifest FROM releases WHERE id=? AND version=? AND state='published'",
        )
        .get(match[1], match[2].replaceAll("-", "."));
      const release = row && JSON.parse(row.manifest);
      const value =
        release?.enabled &&
        (!release.publishAt || Date.parse(release.publishAt) <= Date.now()) &&
        JSON.parse(row.files)[path.slice(1)];
      if (typeof value === "string") {
        res.writeHead(200, {
          "Content-Type": mime[extname(path)],
          "Cache-Control": "public, max-age=31536000, immutable",
        });
        return res.end(
          method === "HEAD" ? undefined : Buffer.from(value, "base64"),
        );
      }
    }
    const target = resolve(
      dist,
      "." + decodeURIComponent(path === "/" ? "/index.html" : path),
    );
    if (!target.startsWith(dist + sep)) fail(404, "File not found");
    const bytes = await readFile(target).catch(() =>
      fail(404, "File not found"),
    );
    res.writeHead(200, {
      "Content-Type": mime[extname(target)] ?? "application/octet-stream",
    });
    res.end(method === "HEAD" ? undefined : bytes);
  } catch (error) {
    if (!error.status) console.error(error.message);
    if (!res.headersSent)
      answer(res, error.status ?? 500, {
        error: error.status ? error.message : "Request could not be completed",
      });
  }
}).listen(port, host, () => console.log("Campus.exe live service " + origin));
