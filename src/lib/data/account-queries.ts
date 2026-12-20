/**
 * Consultas de la cuenta (spec 0008). `queryLoginEmail` solo funciona con el cliente de
 * la clave secreta (`src/lib/auth/secret-client.ts`): la base rechaza a `anon` y a
 * `authenticated`. No lanza por errores de la base: los devuelve para que la Server
 * Action decida el mensaje.
 */
import type { WriteResult } from "@/lib/data/community-writes";
import type { CatalogClient } from "@/lib/data/supabase";

/** Correo de la cuenta con ese `@usuario` (ya validado), o null si no existe. */
export async function queryLoginEmail(
  client: CatalogClient,
  username: string,
): Promise<WriteResult<string | null>> {
  const { data, error } = await client.rpc("login_email", {
    p_username: username,
  });
  if (error) return { ok: false, error };
  // Los tipos generados dicen `string`, pero la función devuelve null si no hay cuenta.
  const email: unknown = data;
  if (email === null || typeof email === "string") {
    return { ok: true, value: email };
  }
  return {
    ok: false,
    error: {
      code: "jf_unexpected_result",
      message: "login_email: respuesta inesperada",
    },
  };
}
