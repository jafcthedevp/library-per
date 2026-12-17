/**
 * Valida la cadena de conexión a Postgres que usan los comandos `pnpm db:*`.
 * Vive solo en `.env.local` (`SUPABASE_DB_URL`): da control total de la base.
 */

export type DatabaseTarget = {
  /** Cadena completa, con contraseña: solo se entrega al cliente de Postgres. */
  url: string;
  /** Descripción sin contraseña, apta para imprimir en la terminal. */
  label: string;
};

export class DatabaseUrlError extends Error {
  constructor(reason: string) {
    super(`SUPABASE_DB_URL: ${reason}`);
    this.name = "DatabaseUrlError";
  }
}

const PROTOCOLS = new Set(["postgres:", "postgresql:"]);

export function parseDatabaseUrl(value: string | undefined): DatabaseTarget {
  const raw = value?.trim() ?? "";
  if (raw === "")
    throw new DatabaseUrlError(
      "falta. Cópiala del panel de Supabase (botón Connect → Session pooler) a .env.local",
    );

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new DatabaseUrlError("no es una URL válida");
  }

  if (!PROTOCOLS.has(url.protocol))
    throw new DatabaseUrlError(
      `debe empezar por postgresql:// (empieza por ${url.protocol}//)`,
    );
  if (url.hostname === "") throw new DatabaseUrlError("falta el servidor");
  if (url.username === "") throw new DatabaseUrlError("falta el usuario");
  if (url.password === "")
    throw new DatabaseUrlError(
      "falta la contraseña (reemplaza [YOUR-PASSWORD] por la de la base)",
    );
  if (url.password.includes("[") || url.password.includes("%5B"))
    throw new DatabaseUrlError(
      "la contraseña sigue siendo el marcador [YOUR-PASSWORD]",
    );

  const database = url.pathname.replace(/^\//u, "");
  if (database === "")
    throw new DatabaseUrlError("falta el nombre de la base (p. ej. /postgres)");

  const port = url.port === "" ? "5432" : url.port;
  return {
    url: raw,
    label: `${decodeURIComponent(url.username)}@${url.hostname}:${port}/${database}`,
  };
}
