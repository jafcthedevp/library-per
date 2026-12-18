/**
 * Pruebas contra la base real de Supabase, como ANÓNIMO y solo lectura (`pnpm test:db`).
 * No forman parte de `pnpm check` (que debe correr sin red): se ejecutan antes de cada
 * commit que toque `src/lib/data`. Ver docs/specs/0002-modelo-de-datos.md ("Pruebas").
 */
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { defineConfig } from "vitest/config";

const ENV_FILE = fileURLToPath(new URL("./.env.local", import.meta.url));

/** Solo las variables públicas de Supabase: estas pruebas nunca ven SUPABASE_DB_URL. */
function publicSupabaseEnv(): Record<string, string> {
  const fromFile = existsSync(ENV_FILE)
    ? parseEnv(readFileSync(ENV_FILE, "utf8"))
    : {};
  const merged: Record<string, string | undefined> = {
    ...fromFile,
    ...process.env,
  };
  return Object.fromEntries(
    Object.entries(merged).filter(
      (entry): entry is [string, string] =>
        entry[0].startsWith("NEXT_PUBLIC_SUPABASE_") && entry[1] !== undefined,
    ),
  );
}

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.db.test.ts"],
    env: publicSupabaseEnv(),
    testTimeout: 30_000,
    allowOnly: false,
  },
});
