import { readFile, writeFile, mkdir, stat, unlink } from "node:fs/promises";
import { parseArgs } from "node:util";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { resolve } from "node:path";

process.chdir(import.meta.dirname + "/..");
const { values: args } = parseArgs({
  options: {
    character: { type: "string" },
    chapter: { type: "string" },
    language: { type: "string" },
    humor: { type: "string" },
    missing: { type: "boolean" },
    validate: { type: "boolean" },
    estimate: { type: "boolean" },
    preview: { type: "string" },
    "price-per-1000": { type: "string" },
    "allow-paid": { type: "boolean" },
  },
});
const catalog = JSON.parse(await readFile("src/audio/catalog.json", "utf8"));
const external = process.env.CAMPUS_VOICE_PROVIDER;
const provider = external
  ? process.env.CAMPUS_PROVIDER_NAME
  : "Windows SAPI / Microsoft Zira Desktop";
const rights = external
  ? process.env.CAMPUS_VOICE_LICENSE
  : "Temporary local synthesis; commercial distribution clearance pending.";
const manifestPath = "tools/voice-manifest.json";
const manifest = await readFile(manifestPath, "utf8").then(JSON.parse, () => ({
  version: 1,
  assets: {},
}));
const folder = "public/audio/voice";
const jobs = [];
for (const [id, line] of Object.entries(catalog.lines)) {
  if (
    (args.character && line.role !== args.character) ||
    (args.chapter && String((line.chapter ?? -1) + 1) !== args.chapter) ||
    (args.language && (line.language ?? "en") !== args.language) ||
    (args.humor && (line.humor ?? "standard") !== args.humor)
  )
    continue;
  const [speaker, rate, pitch, effect] = catalog.voices[line.role];
  const spoken = external ? line.speech : (line.local ?? line.speech);
  const settings = {
    id,
    role: line.role,
    speaker,
    text: spoken,
    rate,
    pitch,
    effect,
    language: line.language ?? "en",
    humor: line.humor ?? "standard",
  };
  const hash = createHash("sha256")
    .update(JSON.stringify({ settings, provider, rights, codec: 1 }))
    .digest("hex");
  const asset = folder + "/" + id + ".mp3";
  const exists = await stat(asset).then(
    (x) => x.size > 1024,
    () => false,
  );
  jobs.push({ settings, hash, asset, exists });
}
if (!jobs.length) throw Error("No lines match those filters.");
if (args.preview) {
  const path = folder + "/" + args.preview + ".mp3";
  await stat(path);
  console.log(resolve(path));
  process.exit(0);
}
if (args.validate) {
  const missing = jobs.filter(
    (j) => !j.exists || !manifest.assets[j.settings.id],
  );
  for (const j of missing)
    console.error("Missing asset or manifest entry:", j.settings.id);
  console.log(
    `${jobs.length - missing.length}/${jobs.length} voice assets catalogued.`,
  );
  process.exit(missing.length ? 1 : 0);
}
const pending = jobs.filter(
  (j) =>
    !j.exists ||
    (!args.missing && manifest.assets[j.settings.id]?.hash !== j.hash),
);
const chars = pending.reduce((total, j) => total + j.settings.text.length, 0);
if (args.estimate) {
  const rate = Number(args["price-per-1000"]);
  console.log({
    clips: pending.length,
    characters: chars,
    estimatedCost: Number.isFinite(rate)
      ? (chars * rate) / 1000
      : "Provide --price-per-1000 with your provider’s rate",
  });
  process.exit(0);
}
if (!pending.length) {
  console.log("Voice assets are current.");
  process.exit(0);
}
if (external && (!args["allow-paid"] || !provider || !rights))
  throw Error(
    "External generation requires --allow-paid, CAMPUS_PROVIDER_NAME and CAMPUS_VOICE_LICENSE.",
  );
await mkdir(folder, { recursive: true });
const work = pending.map((j) => ({
  ...j.settings,
  output: resolve(folder, "." + j.settings.id + ".wav"),
}));
function run(command, parts, input) {
  const result = spawnSync(command, parts, {
    input,
    encoding: "utf8",
    windowsHide: true,
  });
  if (result.error || result.status !== 0)
    throw Error(
      `${command} failed: ${result.error ?? result.stderr ?? result.status}`,
    );
}
try {
  run(
    external ?? "pwsh",
    external ? [] : ["-NoProfile", "-File", "tools/synthesize-local.ps1"],
    JSON.stringify(work),
  );
  for (const [i, j] of pending.entries()) {
    const { pitch, effect, id, role } = j.settings;
    const ratio = 2 ** (pitch / 12);
    const filters = [
      `aresample=24000,asetrate=${Math.round(24000 * ratio)},aresample=24000,atempo=${1 / ratio}`,
    ];
    if (effect === "echo") filters.push("aecho=0.8:0.75:55|128:0.25|0.12");
    if (effect === "robot") filters.push("tremolo=f=24:d=0.4");
    if (effect === "dark") filters.push("lowpass=f=3000");
    if (effect === "bright") filters.push("highpass=f=170");
    filters.push("loudnorm=I=-19:TP=-3:LRA=5");
    run("ffmpeg", [
      "-y",
      "-loglevel",
      "error",
      "-i",
      work[i].output,
      "-af",
      filters.join(","),
      "-ar",
      "24000",
      "-ac",
      "1",
      "-b:a",
      "48k",
      j.asset,
    ]);
    manifest.assets[id] = {
      file: j.asset.replace(/^public\//, ""),
      role,
      hash: j.hash,
      provider,
      rights,
      temporary: !external,
    };
  }
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`Generated ${pending.length} compressed clips.`);
} finally {
  await Promise.all(work.map((j) => unlink(j.output).catch(() => {})));
}
