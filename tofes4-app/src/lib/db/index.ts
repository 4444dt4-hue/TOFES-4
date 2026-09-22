import "server-only";
import path from "node:path";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

/**
 * Drizzle database. In production DATABASE_URL points at Postgres (Supabase);
 * without it the app runs on an embedded PGlite database stored in .data/pglite,
 * which is migrated automatically. Both expose the same query builder.
 */
export type Db = PostgresJsDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { __t4db?: Promise<Db> };

export function getDb(): Promise<Db> {
  if (!globalForDb.__t4db) {
    globalForDb.__t4db = createDb().catch((err) => {
      globalForDb.__t4db = undefined;
      throw err;
    });
  }
  return globalForDb.__t4db;
}

async function createDb(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    // prepare: false is required by Supabase's transaction pooler.
    const client = postgres(url, { prepare: false, max: 3, onnotice: () => {} });
    return drizzle(client, { schema });
  }

  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL is not set. On Vercel the app needs a Postgres database (see README).");
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dataDir = process.env.PGLITE_DIR ?? path.join(process.cwd(), ".data", "pglite");
  if (dataDir !== "memory") {
    const { mkdir } = await import("node:fs/promises");
    await mkdir(/*turbopackIgnore: true*/ dataDir, { recursive: true });
  }
  const client = dataDir === "memory" ? new PGlite() : new PGlite(dataDir);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return db as unknown as Db;
}

export { schema };
