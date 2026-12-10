# Releasing Campus.exe content

Extra Detention installs optional packs independently of the app bundle. The bundled example is Router Detention. Install it from the title screen, open its chapter, and collect the two packets. The chapter uses existing campus scenery and controls. Uninstalling or rolling back an optional pack keeps its progress and achievements by stable level ID.

## Publish a pack

1. Create a level with the editor or follow [CONTENT_GUIDE.md](CONTENT_GUIDE.md). Keep chapter, level, checkpoint, secret and collectible IDs stable across revisions. Change the level version when gameplay changes affect routing or timing.
2. Copy the shape of [releases.json](public/content/releases.json). Assign a unique pack ID, an immutable version and a tested engine major. Register chapters and their level IDs, list pack dependencies, and add a changelog. Use the pack path `content/packs/<id>/<version-with-dashes>/<file>`. Include a JSON file named after each level ID. The optional achievement list supports clear, death and secret events scoped to levels in that pack. Optional chapter cover artwork can be PNG or WebP. Levels reference the engine’s existing actor, art, dialogue, soundtrack and event registries.
3. For static hosting, calculate SHA-256 over the exact uploaded bytes, list the release in `content/releases.json`, and serve the files alongside it over HTTPS. Keep the previous immutable files available for rollback. The build validates the bundled example and hashes. On the optional service, sign into `/?front=publishing` with the server’s publisher token. Paste the manifest, attach the files, validate, preview a level, and publish. The server calculates hashes. Set an ISO 8601 UTC `publishAt` to schedule a release. Use a newer disabled release to remove a listing, or roll back the active pointer. Installed copies remain playable until the player removes or replaces them.
4. Verify a clean install, a migration from the previous version, and at least one clear. Publish new engine capabilities through the application deployment.

Packs accept declarative levels and approved file types. The browser checks compatibility, dependency availability, hashes and level definitions before activating a download. Failed installs leave the active pack selection playable. The last successful selection remains available for local rollback. The release server also requires authenticated approval before it exposes a draft.

## Run the optional service

Build with `npm run build`, then run `npm run live` using Node 26. The default development address is `http://localhost:4190`. In deployment set `CAMPUS_ORIGIN` to the exact HTTPS origin, set `HOST` and `PORT` for the reverse proxy, and set `CAMPUS_DATA` to a private persistent directory. Generate distinct high-entropy secrets of at least 24 characters for `CAMPUS_PUBLISH_TOKEN` and, when using a trusted verifier, `CAMPUS_VERIFIER_TOKEN`. Keep publishing access restricted to staff. Back up the SQLite database using a consistent SQLite snapshot, restrict access to backups, and apply an operator-defined expiration policy. The application rate-limits requests by socket address, so apply additional per-client rate limits at the proxy when it shares connections.

Guest play needs neither an account nor analytics. Optional accounts use nickname and password only. Players explicitly upload or restore saves in Cloud Saves. Revision checks surface concurrent edits, and device and server copies each keep a recoverable previous save. Delete account removes its cloud save and sessions. Delete device data removes the browser’s game progress, preferences and optional pack cache. There is no automatic posting of result cards. Audience votes use an expiring local link, an allowlist, a short voting window and a cooldown. No external streaming account is needed.

## Timed categories

Daily Chaos uses the UTC date and three approved route templates with a seeded optional stamp and a target time. Speedrun records level splits, deaths and best times for single levels, chapters and the full story campaign. Its category ID includes the seed, event setting, ordered route and each level version. The game keeps personal bests in the browser. The online endpoint accepts only results from a separately deployed trusted verifier. A trusted replay or authoritative simulation service is required to enable public verified rankings. Keep the verifier secret outside the browser and outside player-controlled runners.

Run `npm test`, `npm run build`, `npm run test:live` and `npm run test:e2e`.
