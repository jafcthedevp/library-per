/**
 * Escrituras de perfiles y `follows` (spec 0006). Reciben el cliente CON la sesión de la
 * persona: RLS solo deja seguir a su nombre, dejar de seguir lo propio y editar el perfil
 * propio; los triggers validan el `@usuario` (forma, reservados, 30 días), la biografía y
 * los límites. No lanzan por errores de la base: los devuelven para que la Server Action
 * los traduzca.
 */
import type { WriteResult } from "@/lib/data/community-writes";
import type { CatalogClient } from "@/lib/data/supabase";

const UNIQUE_VIOLATION = "23505";

/**
 * Sigue al perfil `followeeId`. Si ya lo seguía (clave primaria repetida) no es un
 * error: el resultado que se pedía ya se cumple.
 */
export async function followProfile(
  client: CatalogClient,
  followeeId: string,
): Promise<WriteResult<null>> {
  const { error } = await client
    .from("follows")
    .insert({ followee_id: followeeId });
  if (error && error.code !== UNIQUE_VIOLATION) return { ok: false, error };
  return { ok: true, value: null };
}

/** Deja de seguir a `followeeId`. No es un error si no lo seguía. */
export async function unfollowProfile(
  client: CatalogClient,
  followerId: string,
  followeeId: string,
): Promise<WriteResult<null>> {
  const { error } = await client
    .from("follows")
    .delete()
    .eq("follower_id", followerId)
    .eq("followee_id", followeeId);
  if (error) return { ok: false, error };
  return { ok: true, value: null };
}

/**
 * Guarda la biografía propia (ya validada; `null` la quita). Devuelve false si no cambió
 * ninguna fila (sin sesión válida o el perfil ya no existe).
 */
export async function updateOwnBio(
  client: CatalogClient,
  userId: string,
  bio: string | null,
): Promise<WriteResult<boolean>> {
  const { data, error } = await client
    .from("profiles")
    .update({ bio })
    .eq("id", userId)
    .select("id");
  if (error) return { ok: false, error };
  return { ok: true, value: data.length === 1 };
}

/**
 * Cambia el `@usuario` propio (ya validado). La base exige 30 días desde el anterior
 * (`jf_username_recent`), rechaza los reservados (`jf_username_reserved`) y uno ocupado
 * llega como `23505`. Devuelve false si no cambió ninguna fila.
 */
export async function changeOwnUsername(
  client: CatalogClient,
  userId: string,
  username: string,
): Promise<WriteResult<boolean>> {
  const { data, error } = await client
    .from("profiles")
    .update({ username })
    .eq("id", userId)
    .select("id");
  if (error) return { ok: false, error };
  return { ok: true, value: data.length === 1 };
}
