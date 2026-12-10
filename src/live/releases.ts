import base from "../content/registry.json";
import { manifestErrors, problems, type Manifest } from "../content/validation";
import { read } from "../core/storage";

export type PackAchievement = {
  id: string;
  name: string;
  hint: string;
  level: string;
  event: "clear" | "death" | "secret";
};
export type Release = {
  id: string;
  version: string;
  engine: string;
  description: string;
  changelog: string;
  enabled: boolean;
  publishAt?: string;
  depends: string[];
  achievements?: PackAchievement[];
  chapters: Manifest["chapters"];
  levels: Manifest["levels"];
  files: { path: string; sha256: string }[];
};
export const releases = () => read<Release[]>("installed-releases", []);
export const releaseCache = (r: Release) =>
  "campus-release-" + r.id + "-" + r.version;
const ident = /^[a-z][a-z0-9-]{0,79}$/;
const version = /^1\.\d{1,6}\.\d{1,6}$/;
const asset =
  /^content\/packs\/[a-z][a-z0-9-]*\/[a-z0-9-]+\/[a-z0-9-]+\.(json|webp|png|ogg)$/;
export function mergeCatalog(packs: Release[]): Manifest {
  return {
    ...base,
    chapters: [...base.chapters, ...packs.flatMap((p) => p.chapters)],
    levels: [...base.levels, ...packs.flatMap((p) => p.levels)],
  };
}
export function validateRelease(r: Release, installed: Release[]) {
  if (
    !r ||
    !ident.test(r.id) ||
    !version.test(r.version) ||
    r.engine !== "1" ||
    r.enabled !== true ||
    (r.publishAt && !(Date.parse(r.publishAt) <= Date.now())) ||
    !Array.isArray(r.depends) ||
    !Array.isArray(r.files) ||
    !Array.isArray(r.chapters) ||
    !Array.isArray(r.levels) ||
    !r.chapters.length ||
    !r.levels.length ||
    r.files.length > 100 ||
    r.depends.some((id) => id === r.id || !installed.some((p) => p.id === id))
  )
    throw Error("Release is disabled, incompatible, or missing a dependency");
  const rewards = r.achievements ?? [];
  if (
    !Array.isArray(rewards) ||
    rewards.length > 32 ||
    new Set(rewards.map((reward) => reward?.id)).size !== rewards.length ||
    rewards.some(
      (a) =>
        !a ||
        !ident.test(a.id) ||
        !a.id.startsWith(r.id + "-") ||
        typeof a.name !== "string" ||
        !a.name.length ||
        a.name.length > 80 ||
        typeof a.hint !== "string" ||
        !a.hint.length ||
        a.hint.length > 160 ||
        !["clear", "death", "secret"].includes(a.event) ||
        !r.levels.some((level) => level.id === a.level),
    )
  )
    throw Error("Invalid pack achievements");
  const prefix =
    "content/packs/" + r.id + "/" + r.version.replaceAll(".", "-") + "/";
  if (
    r.files.some(
      (f) =>
        !asset.test(f.path) ||
        !f.path.startsWith(prefix) ||
        !/^[a-f0-9]{64}$/.test(f.sha256),
    ) ||
    new Set(r.files.map((f) => f.path)).size !== r.files.length ||
    r.levels.some(
      (l) => !r.files.some((f) => f.path === prefix + l.id + ".json"),
    ) ||
    r.chapters.some(
      (c) =>
        !/^art\/[a-z0-9-]+\.(png|webp)$/.test(c.thumbnail) &&
        !r.files.some(
          (f) => f.path === c.thumbnail && /\.(png|webp)$/.test(f.path),
        ),
    )
  )
    throw Error("Invalid or missing release files");
  const merged = mergeCatalog([...installed.filter((p) => p.id !== r.id), r]);
  const errors = manifestErrors(merged);
  if (errors.length) throw Error(errors.join("; "));
  return merged;
}
function activeCatalog() {
  try {
    const merged = mergeCatalog(releases());
    if (!manifestErrors(merged).length) return merged;
  } catch {
    /* Fall back to bundled content. */
  }
  return base;
}
export const catalog = activeCatalog();
export function levelFile(r: Release, id: string) {
  return r.files.find((f) => f.path.endsWith("/" + id + ".json"));
}
export async function verifyBytes(bytes: ArrayBuffer, sha256: string) {
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (value) => value.toString(16).padStart(2, "0"),
  ).join("");
  if (hash !== sha256)
    throw Error("Release file failed integrity verification");
}
async function editInstallation(operation: () => Promise<void>): Promise<void> {
  if (navigator.locks)
    await navigator.locks.request("campus-installations", operation);
  else await operation();
}
export function installRelease(
  release: Release,
  progress: (count: number, total: number) => void,
) {
  return editInstallation(() => install(release, progress));
}
async function install(
  release: Release,
  progress: (count: number, total: number) => void,
) {
  const installed = releases();
  const merged = validateRelease(release, installed);
  const prior = installed.find((p) => p.id === release.id);
  if (prior?.version === release.version)
    throw Error("This release version is already installed");
  if (prior && installed.some((p) => p.depends.includes(release.id)))
    throw Error("Uninstall dependent packs before replacing this release");
  const cache = await caches.open(releaseCache(release));
  try {
    let done = 0;
    progress(done, release.files.length);
    for (const f of release.files) {
      const url = new URL(f.path, document.baseURI);
      const response = await fetch(url, {
        redirect: "error",
        cache: "no-store",
      });
      if (!response.ok) throw Error("Download failed for " + f.path);
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength > 8_000_000)
        throw Error("Release file exceeds size limit");
      await verifyBytes(bytes, f.sha256);
      const entry = release.levels.find(
        (l) => levelFile(release, l.id)?.path === f.path,
      );
      if (entry) {
        const data = JSON.parse(new TextDecoder().decode(bytes));
        const errors = problems(data, merged);
        if (
          errors.length ||
          data.id !== entry.id ||
          data.chapter !== entry.chapter ||
          data.version !== entry.version
        )
          throw Error(errors.join("; ") || "Level metadata mismatch");
      }
      await cache.put(
        url,
        new Response(bytes, {
          headers: {
            "Content-Type": f.path.endsWith(".json")
              ? "application/json"
              : (response.headers.get("Content-Type") ??
                "application/octet-stream"),
          },
        }),
      );
      progress(++done, release.files.length);
    }
    localStorage.setItem("campus.release-rollback", JSON.stringify(installed));
    localStorage.setItem(
      "campus.installed-releases",
      JSON.stringify([
        ...installed.filter((p) => p.id !== release.id),
        release,
      ]),
    );
  } catch (error) {
    await caches.delete(releaseCache(release));
    throw error;
  }
}
export function removeRelease(id: string) {
  return editInstallation(async () => {
    const installed = releases();
    if (installed.some((p) => p.depends.includes(id)))
      throw Error("Remove dependent packs first");
    localStorage.setItem("campus.release-rollback", JSON.stringify(installed));
    localStorage.setItem(
      "campus.installed-releases",
      JSON.stringify(installed.filter((p) => p.id !== id)),
    );
  });
}
export function rollbackReleases() {
  return editInstallation(restoreInstallation);
}
async function restoreInstallation() {
  const prior = read<Release[] | null>("release-rollback", null);
  if (!prior) throw Error("No previous content selection");
  for (const release of prior) {
    if (!(await caches.has(releaseCache(release))))
      throw Error("Previous content is no longer cached");
  }
  localStorage.setItem("campus.installed-releases", JSON.stringify(prior));
  localStorage.removeItem("campus.release-rollback");
}
export async function installedLevel(id: string) {
  const release = releases().find((r) => r.levels.some((l) => l.id === id));
  if (!release) return undefined;
  const file = levelFile(release, id);
  if (!file) throw Error("Missing installed level");
  const cache = await caches.open(releaseCache(release));
  const url = new URL(file.path, document.baseURI);
  const response =
    (await cache.match(url)) ?? (await fetch(url, { redirect: "error" }));
  if (!response.ok) throw Error("Installed level is unavailable");
  const bytes = await response.arrayBuffer();
  await verifyBytes(bytes, file.sha256);
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}

export async function installedArtwork(path: string) {
  if (!/\.(webp|png)$/.test(path)) return undefined;
  const release = releases().find((r) => r.files.some((f) => f.path === path));
  if (!release) return undefined;
  const file = release.files.find((f) => f.path === path)!;
  const response = await (
    await caches.open(releaseCache(release))
  ).match(new URL(path, document.baseURI));
  if (!response) return undefined;
  const bytes = await response.arrayBuffer();
  await verifyBytes(bytes, file.sha256);
  return new Blob([bytes], {
    type: path.endsWith(".webp") ? "image/webp" : "image/png",
  });
}
