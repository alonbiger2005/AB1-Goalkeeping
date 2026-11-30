import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

declare global {
  var __ab1Pool: Pool | undefined;
}

function createPool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured");
  const isLocal = /localhost|127\.0\.0\.1/.test(url);
  return new Pool({
    connectionString: url,
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    ssl: isLocal || process.env.DATABASE_SSL === "disable" ? undefined : { rejectUnauthorized: false },
  });
}

export function getPool(): Pool {
  if (!globalThis.__ab1Pool) globalThis.__ab1Pool = createPool();
  return globalThis.__ab1Pool;
}

export type DB = NodePgDatabase<typeof schema>;
let _db: DB | undefined;
export function db(): DB {
  if (!_db) _db = drizzle(getPool(), { schema });
  return _db;
}
export { schema };
