/**
 * Id del usuario con sesión válida (spec 0003). Sin `server-only` ni `next/headers`:
 * lo usan tanto `proxy.ts` como `getViewer()`.
 */
import { isRejectedSession } from "@/lib/auth/auth-model";
import type { CatalogClient } from "@/lib/data/supabase";

export class SessionReadError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "SessionReadError";
  }
}

/**
 * `getClaims()` verifica la firma del token (y lo refresca si está por vencer); nunca
 * `getSession()`, que solo lee la cookie. Un token inválido o vencido no es un error:
 * es una persona sin sesión.
 */
export async function readSessionUserId(
  client: CatalogClient,
): Promise<string | null> {
  const { data, error } = await client.auth.getClaims();
  if (error) {
    if (isRejectedSession(error)) return null;
    throw new SessionReadError("No se pudo verificar la sesión", {
      cause: error,
    });
  }
  return data?.claims.sub ?? null;
}
