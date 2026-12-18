/**
 * Lógica de `pnpm cache:refresh` y de `POST /api/cache/refresh` (spec 0002,
 * "Refrescar el catálogo a mano"): leer el secreto, comprobar la cabecera y
 * validar a qué servidor se envía.
 */
import { createHash, timingSafeEqual } from "node:crypto";

export const CACHE_REFRESH_SECRET_MIN_LENGTH = 32;
export const CACHE_REFRESH_PATH = "/api/cache/refresh";
export const DEFAULT_REFRESH_ORIGIN = "http://localhost:3000";

export class CacheRefreshError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CacheRefreshError";
  }
}

type Env = Readonly<Record<string, string | undefined>>;

/**
 * Secreto de la ruta. `null` si no está configurado: la ruta queda apagada (404).
 * Un secreto demasiado corto es un error de configuración, no se acepta.
 */
export function readRefreshSecret(env: Env): string | null {
  const value = env.CACHE_REFRESH_SECRET?.trim() ?? "";
  if (value === "") return null;
  if (value.length < CACHE_REFRESH_SECRET_MIN_LENGTH) {
    throw new CacheRefreshError(
      `CACHE_REFRESH_SECRET debe tener al menos ${CACHE_REFRESH_SECRET_MIN_LENGTH} caracteres`,
    );
  }
  return value;
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/**
 * `true` solo si la cabecera es `Bearer <secreto>`. Compara resúmenes de igual
 * longitud en tiempo constante: el tiempo de respuesta no revela el secreto.
 */
export function isAuthorizedRefresh(
  authorization: string | null,
  secret: string,
): boolean {
  const match = /^Bearer (.+)$/u.exec(authorization ?? "");
  const token = match?.[1];
  if (token === undefined) return false;
  return timingSafeEqual(digest(token), digest(secret));
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/** Origen al que se envía el secreto: https, o http solo en esta máquina. */
export function parseRefreshOrigin(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new CacheRefreshError(`--url no es una URL válida: ${value}`);
  }
  const secure =
    url.protocol === "https:" ||
    (url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname));
  if (!secure) {
    throw new CacheRefreshError(
      "--url debe usar https (http solo para localhost): el secreto viaja en la petición",
    );
  }
  if (url.pathname !== "/" || url.search !== "" || url.hash !== "") {
    throw new CacheRefreshError(
      "--url debe ser solo el origen, p. ej. https://mi-sitio.com",
    );
  }
  return url.origin;
}

/** `pnpm cache:refresh [--url <origen>]` → URL completa de la ruta. */
export function parseRefreshArgs(argv: readonly string[]): string {
  if (argv.length === 0)
    return `${DEFAULT_REFRESH_ORIGIN}${CACHE_REFRESH_PATH}`;
  const [flag, value, ...rest] = argv;
  if (flag !== "--url" || value === undefined || rest.length > 0) {
    throw new CacheRefreshError("Uso: pnpm cache:refresh [--url <origen>]");
  }
  return `${parseRefreshOrigin(value)}${CACHE_REFRESH_PATH}`;
}
