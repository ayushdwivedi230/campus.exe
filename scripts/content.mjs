import {
  readFile,
  writeFile,
  mkdir,
  access,
  rename,
  unlink,
} from "node:fs/promises";
import { createHash } from "node:crypto";
import { createServer } from "vite";
const server = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});
const read = async (p) => JSON.parse(await readFile(p, "utf8"));
const registryPath = "src/content/registry.json";
try {
  const { problems, manifestErrors } = await server.ssrLoadModule(
    "/src/content/validation.ts",
  );
  const { comedyProblems, comedyEvents } = await server.ssrLoadModule(
    "/src/content/comedy/packs.ts",
  );
  const comedyErrors = comedyProblems();
  if (comedyErrors.length) throw new Error(comedyErrors.join("\n"));
  for (const { event } of comedyEvents)
    if (event.portrait)
      await access(
        "public/assets/characters/" + event.portrait + "/sprite.png",
      );
  const registry = await read(registryPath),
    incoming = new Map();
  if (process.argv[2] === "register") {
    const pack = await read(process.argv[3]);
    if (
      pack.version !== "1.0.0" ||
      !Array.isArray(pack.levels) ||
      !pack.levels.length
    )
      throw Error("Invalid level pack");
    for (const d of pack.levels) {
      if (
        !/^[a-z][a-z0-9-]{0,79}$/.test(d.id) ||
        registry.levels.some((l) => l.id === d.id)
      )
        throw Error("Invalid or existing level ID " + d.id);
      const chapter = registry.chapters.find((c) => c.id === d.chapter);
      if (!chapter) throw Error("Missing chapter " + d.chapter);
      chapter.levels.push(d.id);
      registry.levels.push({
        id: d.id,
        chapter: d.chapter,
        version: d.version,
      });
      incoming.set(d.id, d);
    }
  }
  const errors = manifestErrors(registry);
  if (errors.length) throw Error(errors.join("\n"));
  for (const c of registry.chapters) await access("public/" + c.thumbnail);
  for (const b of registry.assetBundles)
    for (const file of b.assets) await access("public/" + file);
  const { validateRelease, levelFile } = await server.ssrLoadModule("/src/live/releases.ts");
  const installed = [];
  for (const release of await read("public/content/releases.json")) {
    const merged = validateRelease(release, installed);
    for (const file of release.files) {
      const bytes = await readFile("public/" + file.path);
      if (createHash("sha256").update(bytes).digest("hex") !== file.sha256)
        throw Error("Release digest mismatch: " + file.path);
    }
    for (const item of release.levels) {
      const { path } = levelFile(release, item.id);
      const doc = await read("public/" + path);
      errors.push(...problems(doc, merged));
      if (doc.id !== item.id || doc.version !== item.version || doc.chapter !== item.chapter)
        errors.push(item.id + " pack metadata mismatch");
    }
    installed.push(release);
  }
  if (installed.length) console.log("Verified " + installed.length + " optional release manifest(s).");
  const levelDocs = [];
  for (const entry of registry.levels) {
    const d =
      incoming.get(entry.id) ??
      (await read("public/content/levels/" + entry.id + ".json"));
    errors.push(...problems(d, registry));
    levelDocs.push(d);
    if (
      d.chapter !== entry.chapter ||
      d.id !== entry.id ||
      d.version !== entry.version
    )
      errors.push(entry.id + " metadata mismatch");
  }
  for (const { event } of comedyEvents) {
    const scope = event.when;
    if (!scope?.objectives?.length) continue;
    const candidates = levelDocs.filter(
      (level) =>
        (!scope.levels || scope.levels.includes(level.id)) &&
        (!scope.chapters || scope.chapters.includes(level.chapter)),
    );
    for (const id of scope.objectives)
      if (
        !candidates.some((level) =>
          level.objectives?.some((goal) => goal.id === id),
        )
      )
        errors.push(event.id + " unknown objective: " + id);
  }
  if (errors.length) throw Error(errors.join("\n"));
  if (process.argv.includes("--dry-run")) {
    console.log("Registration verified for " + [...incoming.keys()].join(", "));
  } else if (incoming.size) {
    const created = [];
    try {
      for (const [id, d] of incoming) {
        const file = "public/content/levels/" + id + ".json";
        await writeFile(file, JSON.stringify(d, null, 2) + "\n", {
          flag: "wx",
        });
        created.push(file);
      }
      await writeFile(
        registryPath + ".tmp",
        JSON.stringify(registry, null, 2) + "\n",
      );
      await rename(registryPath + ".tmp", registryPath);
    } catch (error) {
      await Promise.all(created.map((file) => unlink(file)));
      throw error;
    }
  }
  await mkdir("public/content", { recursive: true });
  if (!process.argv.includes("--dry-run"))
    await writeFile(
      "public/content/manifest.json",
      JSON.stringify(registry) + "\n",
    );
  const { roster } = await server.ssrLoadModule("/src/actors/roster.ts");
  if (!process.argv.includes("--dry-run"))
    await writeFile(
      "public/content/field-guide.json",
      JSON.stringify(
        Object.fromEntries(
          levelDocs.map((level) => [
            level.id,
            {
              title: level.title,
              portrait: level.entities
                .map((e) => e.ref)
                .map(
                  (ref) =>
                    roster[ref]?.art ??
                    {
                      ghost: "attendance-ghost",
                      bell: "principal",
                      samosa: "samosa-goblin",
                      paper: "assignment",
                    }[ref],
                )
                .find(Boolean),
              difficulty: level.difficulty,
              version: level.version,
              items: level.entities.filter((e) => e.kind === "item").length,
              secrets: level.entities.filter((e) => e.kind === "secret").length,
              optional: level.objectives.filter((e) => e.optional).length,
              rewards: level.rewards,
              prerequisites: level.prerequisites,
              boss:
                level.bossPhases?.length ||
                level.mechanics?.some((tag) =>
                  ["principal-office", "hod-arena"].includes(tag),
                )
                  ? level.title
                  : level.entities.some((e) => e.kind === "boss")
                    ? level.title
                    : undefined,
            },
          ]),
        ),
      ),
    );
  console.log(
    "Validated " +
      registry.levels.length +
      " levels in " +
      registry.chapters.length +
      " chapters.",
  );
} finally {
  await server.close();
}
