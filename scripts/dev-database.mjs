import { existsSync } from "node:fs";
import EmbeddedPostgres from "embedded-postgres";

// Local PostgreSQL 19 for development and integration tests, stored in .data/pg19.
// Not for production: use a managed PostgreSQL 19 there.
const port = Number(process.env.DEV_DB_PORT ?? 5433);
const databaseDir = ".data/pg19";
const databases = ["ltdd_store", "ltdd_store_test"];

const server = new EmbeddedPostgres({
  databaseDir,
  user: "ltdd",
  password: "ltdd",
  port,
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
});

if (!existsSync(databaseDir)) {
  await server.initialise();
}

await server.start();

for (const name of databases) {
  try {
    await server.createDatabase(name);
    console.log(`Database "${name}" created.`);
  } catch (error) {
    if (!String(error).includes("already exists")) throw error;
    console.log(`Database "${name}" already exists.`);
  }
}

console.log(`PostgreSQL 19 listening on localhost:${port} (user ltdd). Press Ctrl+C to stop.`);

const stop = async () => {
  await server.stop();
  process.exit(0);
};

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
