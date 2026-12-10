import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { randomBytes } from "node:crypto";

test(
  "optional service enforces authorization, backs up conflicting saves and publishes validated packs",
  { timeout: 30000 },
  async () => {
    const dir = await mkdtemp(resolve(".campus-data-test-"));
    const port = 4198;
    const origin = "http://127.0.0.1:" + port;
    const secret = randomBytes(24).toString("hex");
    const verifier = randomBytes(24).toString("hex");
    const server = spawn(process.execPath, ["server/main.mjs"], {
      env: {
        ...process.env,
        PORT: String(port),
        CAMPUS_ORIGIN: origin,
        CAMPUS_DATA: dir,
        CAMPUS_PUBLISH_TOKEN: secret,
        CAMPUS_VERIFIER_TOKEN: verifier,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let cookie = "";
    let diagnostic = "";
    server.stderr.on("data", (chunk) => (diagnostic += chunk));
    const request = (
      path,
      { method = "GET", data, account, bearer, requestOrigin = origin } = {},
    ) =>
      fetch(origin + "/api/" + path, {
        method,
        headers: {
          Origin: requestOrigin,
          ...(data ? { "Content-Type": "application/json" } : {}),
          ...(account ? { Cookie: cookie } : {}),
          ...(bearer ? { Authorization: "Bearer " + bearer } : {}),
        },
        body: data ? JSON.stringify(data) : undefined,
      });
    try {
      await new Promise((ready, reject) => {
        server.stdout.once("data", ready);
        server.once("exit", () =>
          reject(Error(diagnostic || "Live server stopped")),
        );
        server.once("error", reject);
      });
      const readiness = await fetch(origin + "/healthz");
      assert.equal(readiness.status, 200);
      assert.equal((await readiness.json()).status, "ready");
      assert.match(readiness.headers.get("Permissions-Policy"), /camera=\(\)/);
      const credentials = {
        name: "test-backbencher",
        password: "passphrase-long-enough",
      };
      assert.equal(
        (
          await request("account/register", {
            method: "POST",
            data: credentials,
            requestOrigin: "https://invalid.example",
          })
        ).status,
        403,
      );
      const signup = await request("account/register", {
        method: "POST",
        data: credentials,
      });
      assert.equal(signup.status, 200);
      assert.match(
        signup.headers.get("set-cookie"),
        /HttpOnly; SameSite=Strict/,
      );
      cookie = signup.headers.get("set-cookie").split(";")[0];
      const save = (hud) => ({
        version: 1,
        contentVersion: "1.0.0",
        entries: { settings: { hud } },
      });
      const copy = (revision, hud) =>
        request("save", {
          method: "PUT",
          data: { revision, save: save(hud) },
          account: true,
        });
      assert.equal((await copy(0, "streamer")).status, 200);
      const conflict = await copy(0, "full");
      assert.equal(conflict.status, 409);
      assert.equal(
        (await conflict.json()).save.entries.settings.hud,
        "streamer",
      );
      assert.equal((await copy(1, "full")).status, 200);
      assert.equal(
        (await (await request("save/backup", { account: true })).json()).save
          .entries.settings.hud,
        "streamer",
      );
      const backupPath = resolve(dir, "recovery.sqlite");
      const backup = spawnSync(process.execPath, ["scripts/backup.mjs", backupPath], {
        env: { ...process.env, CAMPUS_DATA: dir }, encoding: "utf8",
      });
      assert.equal(backup.status, 0, backup.stderr);
      const restored = new DatabaseSync(backupPath, { readOnly: true });
      try {
        assert.equal(restored.prepare("SELECT revision FROM accounts WHERE name=?").get(credentials.name).revision, 2);
      } finally { restored.close(); }
      const rank = {
        category: "speed-v1/level/standard/11/roll-call@1.0.0",
        run: "trusted-run-example",
        nickname: "Clip Goblin",
        seconds: 12.5,
        deaths: 1,
      };
      assert.equal(
        (
          await request("leaderboard/verified", {
            method: "POST",
            data: rank,
            account: true,
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await request("leaderboard/verified", {
            method: "POST",
            data: rank,
            bearer: verifier,
          })
        ).status,
        201,
      );
      assert.equal(
        (
          await request("leaderboard/verified", {
            method: "POST",
            data: rank,
            bearer: verifier,
          })
        ).status,
        409,
      );
      assert.equal(
        (
          await (
            await request(
              "leaderboard?category=" + encodeURIComponent(rank.category),
            )
          ).json()
        )[0].seconds,
        12.5,
      );

      const [sample] = JSON.parse(
        await readFile("public/content/releases.json", "utf8"),
      );
      const level = JSON.parse(
        await readFile("public/" + sample.files[0].path, "utf8"),
      );
      level.id = level.chapter = "campus-test-pack";
      const path = "content/packs/campus-test-pack/1-0-0/campus-test-pack.json";
      const manifest = {
        ...sample,
        achievements: [],
        id: "campus-test-pack",
        chapters: [
          {
            ...sample.chapters[0],
            id: level.chapter,
            track: level.chapter,
            levels: [level.id],
          },
        ],
        levels: [
          { id: level.id, chapter: level.chapter, version: level.version },
        ],
        files: [{ path }],
      };
      const bundle = {
        manifest,
        files: {
          [path]: Buffer.from(JSON.stringify(level)).toString("base64"),
        },
      };
      assert.equal(
        (
          await request("publishing/draft", {
            method: "POST",
            data: bundle,
            account: true,
          })
        ).status,
        403,
      );
      const draft = await request("publishing/draft", {
        method: "POST",
        data: bundle,
        bearer: secret,
      });
      assert.equal(draft.status, 200, await draft.text());
      assert.equal((await fetch(origin + "/" + path)).status, 404);
      const action = (path, data) =>
        request("publishing/" + path, { method: "POST", data, bearer: secret });
      assert.equal(
        (
          await (
            await action("preview", {
              id: manifest.id,
              version: manifest.version,
              level: level.id,
            })
          ).json()
        ).level.id,
        level.id,
      );
      assert.equal(
        (
          await action("promote", {
            id: manifest.id,
            version: manifest.version,
          })
        ).status,
        200,
      );
      assert.equal((await fetch(origin + "/" + path)).status, 200);
      assert.equal(
        (await (await request("releases")).json()).some(
          (r) => r.id === manifest.id,
        ),
        true,
      );
      assert.equal((await action("rollback", { id: manifest.id })).status, 200);
      assert.equal(
        (await (await request("releases")).json()).some(
          (r) => r.id === manifest.id,
        ),
        false,
      );
      assert.equal(
        (
          await request("account/delete", {
            method: "POST",
            data: {},
            account: true,
          })
        ).status,
        200,
      );
      assert.equal((await request("save", { account: true })).status, 401);
      assert.equal(
        (await request("account/login", { method: "POST", data: credentials }))
          .status,
        401,
      );
      let status = 0;
      for (let i = 0; i < 12 && status !== 429; i++)
        status = (await request("account/login", { method: "POST", data: { name: "bad", password: "" } })).status;
      assert.equal(status, 429);
    } finally {
      if (server.exitCode === null && server.signalCode === null) {
        const closed = new Promise((done) => server.once("close", done));
        server.kill();
        await closed;
      }
      const target = resolve(dir);
      assert.equal(dirname(target), resolve("."));
      assert.match(basename(target), /^\.campus-data-test-[a-zA-Z0-9]+$/);
      await rm(target, { recursive: true, force: true });
    }
  },
);
