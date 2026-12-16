// Backup of the database and of the media folder: `pnpm backup` (or `node scripts/backup.mjs`).
//
// Writes one folder per run in BACKUP_DIR, named ltdd-YYYYMMDD-HHMMSS (UTC), holding:
//   database.dump   pg_dump, custom format (restore with pg_restore)
//   media.tar.gz    the folder STORAGE_LOCAL_DIR, stored under its own name
//   private-media.tar.gz   the folder STORAGE_PRIVATE_DIR (image-rights PDFs of the ambassadors), same way
// then deletes the runs older than BACKUP_RETENTION_DAYS (30 by default, docs/commun/05 §7).
//
// Needs `pg_dump` and `tar` on the PATH. Does not depend on any host: copy BACKUP_DIR off the server with
// whatever the hosting offers (the backup is worthless if it lives only on the disk it protects).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";

if (existsSync(".env")) process.loadEnvFile(".env");

// The dump holds personal data (orders, messages): readable by the owner only, folders and files alike.
process.umask(0o077);

const RUN_NAME = /^ltdd-\d{8}-\d{6}$/;
const DAY_MS = 86_400_000;

function fail(message) {
  console.error(`backup: ${message}`);
  process.exit(1);
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) fail("DATABASE_URL is not set.");
const storageDir = resolve(process.env.STORAGE_LOCAL_DIR ?? ".data/uploads");
const privateStorageDir = resolve(process.env.STORAGE_PRIVATE_DIR ?? ".data/private-uploads");
const backupDir = resolve(process.env.BACKUP_DIR ?? ".data/backups");
const retentionDays = Number(process.env.BACKUP_RETENTION_DAYS ?? 30);
if (!Number.isInteger(retentionDays) || retentionDays < 1) fail("BACKUP_RETENTION_DAYS must be a whole number of days, 1 or more.");
if (backupDir === storageDir || backupDir.startsWith(`${storageDir}/`) || backupDir.startsWith(`${storageDir}\\`)) fail("BACKUP_DIR must be outside STORAGE_LOCAL_DIR.");

const now = new Date();
const stamp = now.toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const runDir = join(backupDir, `ltdd-${stamp}`);
mkdirSync(runDir, { recursive: true, mode: 0o700 });

// The password goes through the environment, never on the command line (it would show in the process list).
const url = new URL(databaseUrl);
// `sslmode` of DATABASE_URL (require, verify-full…) is handed to pg_dump the way libpq reads it.
const sslmode = url.searchParams.get("sslmode");
const pgEnv = { ...process.env, PGPASSWORD: decodeURIComponent(url.password), ...(sslmode ? { PGSSLMODE: sslmode } : {}) };
execFileSync(
  "pg_dump",
  ["--format=custom", "--no-owner", "--host", url.hostname, "--port", url.port || "5432", "--username", decodeURIComponent(url.username), "--file", join(runDir, "database.dump"), url.pathname.slice(1)],
  { env: pgEnv, stdio: "inherit" },
);

for (const [directory, archiveName] of [
  [storageDir, "media.tar.gz"],
  [privateStorageDir, "private-media.tar.gz"],
]) {
  if (existsSync(directory)) {
    // Relative paths and a working folder: GNU tar reads "C:\..." as a remote host name.
    const parent = dirname(directory);
    const archive = relative(parent, join(runDir, archiveName)).replaceAll("\\", "/");
    execFileSync("tar", ["-czf", archive, basename(directory)], { cwd: parent, stdio: "inherit" });
  } else {
    console.warn(`backup: ${directory} does not exist, no ${archiveName} written.`);
  }
}

let removed = 0;
for (const name of readdirSync(backupDir)) {
  const path = join(backupDir, name);
  if (!RUN_NAME.test(name) || !statSync(path).isDirectory()) continue;
  if (now.getTime() - statSync(path).mtimeMs > retentionDays * DAY_MS) {
    rmSync(path, { recursive: true, force: true });
    removed += 1;
  }
}
console.log(`backup: ${runDir} written, ${removed} older backup(s) removed.`);
