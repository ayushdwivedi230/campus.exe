import { readFile, readdir, writeFile } from "node:fs/promises";

const { packages } = JSON.parse(await readFile("package-lock.json", "utf8"));
const entries = [];
for (const [path, dependency] of Object.entries(packages)) {
  if (!path || dependency.dev) continue;
  const name = path.split("node_modules/").at(-1);
  const notices = (await readdir(path)).filter((file) => /^(license|licence|notice)(\.|$)/i.test(file));
  if (!notices.length) throw Error("Missing distribution notice for " + name);
  entries.push(name + " " + dependency.version + " (" + dependency.license + ")");
  for (const file of notices) entries.push(await readFile(path + "/" + file, "utf8"));
}
entries.push("Matter.js bundled with Phaser", await readFile("node_modules/phaser/src/physics/matter-js/lib/license.js", "utf8"));
await writeFile("dist/third-party-notices.txt", entries.join("\n\n"));
