import { readdir, readFile } from "fs/promises";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import pg from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = join(__dirname, "..", "migrations");

async function getClient(): Promise<pg.Client> {
  const databaseUrl = process.env.DATABASE_URL ?? "postgres://pact:pact@localhost:5433/pact";
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  return client;
}

export async function runMigrations(): Promise<void> {
  const client = await getClient();
  try {
    const bootstrap = await readFile(join(MIGRATIONS_DIR, "000_schema_migrations.sql"), "utf-8");
    await client.query(bootstrap);
  } catch {
    // ignore if already exists
  }
  try {
    const files = await readdir(MIGRATIONS_DIR);
    const sqlFiles = files.filter((f) => f.endsWith(".sql")).sort();
    for (const name of sqlFiles) {
      const path = join(MIGRATIONS_DIR, name);
      const sql = await readFile(path, "utf-8");
      const { rows } = await client.query("SELECT 1 FROM schema_migrations WHERE name = $1", [name]).catch(() => ({ rows: [] }));
      const applied = Array.isArray(rows) && rows.length > 0;
      if (!applied) {
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
        if (typeof console !== "undefined" && console.log) console.log("Applied migration:", name);
      }
    }
  } finally {
    await client.end();
  }
}
