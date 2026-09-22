// Applies database migrations to the Postgres database in DATABASE_URL (e.g. Supabase).
// Runs automatically before `next build`. Without DATABASE_URL the app uses a local
// PGlite database that migrates itself at runtime, so there is nothing to do here.
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

try {
  process.loadEnvFile(".env.local");
} catch {
  // no .env.local - rely on the real environment
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.log("[migrate] DATABASE_URL is not set, skipping (local PGlite migrates at runtime)");
  process.exit(0);
}

const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
try {
  await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });
  console.log("[migrate] database is up to date");
} finally {
  await sql.end();
}
