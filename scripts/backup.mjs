import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
import { open, chmod } from "node:fs/promises";

const target = process.argv[2];
if (!target) throw Error("Pass a new private file path for the backup");
const source = resolve(process.env.CAMPUS_DATA ?? ".campus-data", "campus.sqlite");
const destination = resolve(target);
const db = new DatabaseSync(source, { readOnly: true });
try {
  const file = await open(destination, "wx", 0o600);
  await file.close();
  db.prepare("VACUUM INTO ?").run(destination);
  const copy = new DatabaseSync(destination, { readOnly: true });
  try {
    if (copy.prepare("PRAGMA integrity_check").get().integrity_check !== "ok")
      throw Error("Backup failed integrity verification");
  } finally { copy.close(); }
  await chmod(destination, 0o600);
  console.log("Verified database snapshot");
} finally { db.close(); }
