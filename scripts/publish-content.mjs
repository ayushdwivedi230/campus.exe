import { readFile, writeFile, rename } from "node:fs/promises";
const dir = "dist/content/",
  registry = JSON.parse(await readFile(dir + "manifest.json", "utf8"));
for (const entry of registry.levels) {
  const path = dir + "levels/" + entry.id + ".json",
    doc = JSON.parse(await readFile(path, "utf8"));
  // Preserve authored ordering for collision, dialogue and trigger dispatch.
  await writeFile(path + ".tmp", JSON.stringify(doc));
  await rename(path + ".tmp", path);
}
console.log(
  "Compiled " + registry.levels.length + " independent level bundles.",
);
