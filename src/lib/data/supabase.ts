/**
 * Cliente de Supabase para leer el catálogo como ANÓNIMO (spec 0002, "Cliente y
 * configuración"). Usa solo la clave publicable: todo lo que lee es público y lo
 * limita RLS. Sin sesión ni cookies; la lectura con sesión llega con la spec 0003.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/data/database.types";

export type CatalogClient = SupabaseClient<Database>;

export interface SupabasePublicEnv {
  url: string;
  publishableKey: string;
}

export class SupabaseEnvError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SupabaseEnvError";
  }
}

type Env = Readonly<Record<string, string | undefined>>;

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

function readUrl(value: string | undefined): string {
  if (value === undefined || value.trim() === "") {
    throw new SupabaseEnvError(
      "Falta NEXT_PUBLIC_SUPABASE_URL (ver .env.example)",
    );
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new SupabaseEnvError("NEXT_PUBLIC_SUPABASE_URL no es una URL válida");
  }
  const secure =
    url.protocol === "https:" ||
    (url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname));
  if (!secure) {
    throw new SupabaseEnvError(
      "NEXT_PUBLIC_SUPABASE_URL debe usar https (http solo para un Supabase local)",
    );
  }
  if (url.pathname !== "/" || url.search !== "" || url.hash !== "") {
    throw new SupabaseEnvError(
      "NEXT_PUBLIC_SUPABASE_URL debe ser solo el origen del proyecto, sin ruta",
    );
  }
  return url.origin;
}

/** Rol de una clave antigua en formato JWT (`anon`, `service_role`…); `null` si no lo es. */
function legacyJwtRole(key: string): string | null {
  const parts = key.split(".");
  const payload = parts[1];
  if (parts.length !== 3 || payload === undefined) return null;
  try {
    const decoded: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    if (typeof decoded === "object" && decoded !== null && "role" in decoded) {
      return typeof decoded.role === "string" ? decoded.role : null;
    }
    return null;
  } catch {
    return null;
  }
}

function readPublishableKey(value: string | undefined): string {
  if (value === undefined || value.trim() === "") {
    throw new SupabaseEnvError(
      "Falta NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (ver .env.example)",
    );
  }
  const key = value.trim();
  // La clave secreta salta RLS: si llegara aquí, se publicaría con la app.
  if (key.startsWith("sb_secret_")) {
    throw new SupabaseEnvError(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY contiene una clave SECRETA: usa la publicable",
    );
  }
  if (key.startsWith("sb_publishable_")) return key;
  const role = legacyJwtRole(key);
  if (role === "anon") return key;
  if (role !== null) {
    throw new SupabaseEnvError(
      `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY es una clave con rol "${role}": usa la publicable`,
    );
  }
  throw new SupabaseEnvError(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY no parece una clave publicable de Supabase",
  );
}

/** Valida las variables públicas de Supabase; lanza `SupabaseEnvError` si faltan o no sirven. */
export function readSupabasePublicEnv(env: Env): SupabasePublicEnv {
  return {
    url: readUrl(env.NEXT_PUBLIC_SUPABASE_URL),
    publishableKey: readPublishableKey(
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ),
  };
}

/**
 * Valida la clave secreta (spec 0008). Solo la lee el servidor (`secret-client.ts`) y
 * nunca va en una variable `NEXT_PUBLIC_*`. Salta RLS, así que una clave publicable aquí
 * sería un error de configuración, no una forma de bajar permisos.
 */
export function readSupabaseSecretKey(env: Env): string {
  const value = env.SUPABASE_SECRET_KEY;
  if (value === undefined || value.trim() === "") {
    throw new SupabaseEnvError("Falta SUPABASE_SECRET_KEY (ver .env.example)");
  }
  const key = value.trim();
  if (key.startsWith("sb_secret_")) return key;
  if (legacyJwtRole(key) === "service_role") return key;
  throw new SupabaseEnvError(
    "SUPABASE_SECRET_KEY no es una clave secreta de Supabase (sb_secret_…)",
  );
}

export interface AnonClientOptions {
  /** Para contar las peticiones en las pruebas contra la base (sin N+1). */
  fetch?: typeof fetch;
}

export function createAnonClient(
  env: SupabasePublicEnv,
  options: AnonClientOptions = {},
): CatalogClient {
  return createClient<Database>(env.url, env.publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    ...(options.fetch ? { global: { fetch: options.fetch } } : {}),
  });
}
