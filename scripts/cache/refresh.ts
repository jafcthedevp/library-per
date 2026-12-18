/**
 * Refresca la caché del catálogo para ver al momento lo cargado por terminal.
 *
 *   pnpm cache:refresh                         # servidor de desarrollo (localhost:3000)
 *   pnpm cache:refresh --url https://mi-sitio  # producción (con el mismo secreto allí)
 *
 * Lee `CACHE_REFRESH_SECRET` de `.env.local` (o del entorno) y llama a
 * `POST /api/cache/refresh`. Ver docs/specs/0002-modelo-de-datos.md.
 */
import { existsSync } from "node:fs";
import path from "node:path";

import {
  CacheRefreshError,
  parseRefreshArgs,
  readRefreshSecret,
} from "@/lib/cache/refresh";

const ENV_FILE = path.join(process.cwd(), ".env.local");

async function main(): Promise<void> {
  const endpoint = parseRefreshArgs(process.argv.slice(2));
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const secret = readRefreshSecret(process.env);
  if (secret === null) {
    throw new CacheRefreshError(
      "Falta CACHE_REFRESH_SECRET en .env.local (ver .env.example)",
    );
  }

  process.stdout.write(`Refrescando la caché del catálogo en ${endpoint}\n`);
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { authorization: `Bearer ${secret}` },
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new CacheRefreshError(
      `No se pudo conectar (${reason}). ¿Está corriendo el servidor (pnpm dev)?`,
    );
  }

  if (response.status === 404) {
    throw new CacheRefreshError(
      "La ruta está apagada: ese servidor no tiene CACHE_REFRESH_SECRET configurado",
    );
  }
  if (response.status === 401) {
    throw new CacheRefreshError(
      "Secreto rechazado: CACHE_REFRESH_SECRET no coincide con el del servidor",
    );
  }
  if (!response.ok) {
    throw new CacheRefreshError(`El servidor respondió ${response.status}`);
  }
  process.stdout.write("✔ Caché del catálogo refrescada\n");
}

main().catch((error: unknown) => {
  process.stderr.write(
    `✖ ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exitCode = 1;
});
