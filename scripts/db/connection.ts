/**
 * Conexión a Postgres para los comandos `pnpm db:*`.
 * Lee `SUPABASE_DB_URL` de `.env.local` (o del entorno) y usa una sola conexión con TLS:
 * así un archivo con `begin; … commit;` corre entero en la misma sesión y, si falla,
 * la transacción se revierte al cerrar.
 */
import { existsSync } from "node:fs";
import path from "node:path";

import postgres, { type Sql } from "postgres";

import { type DatabaseTarget, parseDatabaseUrl } from "@/lib/db/database-url";

const ENV_FILE = path.join(process.cwd(), ".env.local");

export type Database = {
  sql: Sql;
  target: DatabaseTarget;
};

export function connect(): Database {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const target = parseDatabaseUrl(process.env.SUPABASE_DB_URL);
  const sql = postgres(target.url, {
    max: 1,
    ssl: "require",
    onnotice: (notice) =>
      process.stderr.write(`  aviso de Postgres: ${notice.message}\n`),
  });
  return { sql, target };
}

export function errorMessage(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const detail =
    "detail" in error && typeof error.detail === "string"
      ? `\n  ${error.detail}`
      : "";
  return `${error.message}${detail}`;
}
