/**
 * Escrituras de la cuenta (spec 0008). Reciben el cliente CON la sesión de la persona:
 * RLS solo deja tocar el perfil y el teléfono propios, y la base valida y normaliza el
 * `@usuario` y el nombre (trigger `profiles_before_update`). No lanzan por errores de la
 * base: los devuelven para que la Server Action los traduzca.
 */
import type { WriteResult } from "@/lib/data/community-writes";
import type { CatalogClient } from "@/lib/data/supabase";

/** Guarda (o reemplaza) el teléfono propio, ya normalizado en formato E.164. */
export async function saveOwnPhone(
  client: CatalogClient,
  userId: string,
  phone: string,
): Promise<WriteResult<null>> {
  const { error } = await client
    .from("profile_contacts")
    .upsert({ user_id: userId, phone }, { onConflict: "user_id" });
  if (error) return { ok: false, error };
  return { ok: true, value: null };
}

/** Quita el teléfono propio. No es un error si no había ninguno. */
export async function deleteOwnPhone(
  client: CatalogClient,
  userId: string,
): Promise<WriteResult<null>> {
  const { error } = await client
    .from("profile_contacts")
    .delete()
    .eq("user_id", userId);
  if (error) return { ok: false, error };
  return { ok: true, value: null };
}

export interface AccountCompletion {
  /** `@usuario` ya validado. */
  username: string;
  /** Nombre público ya validado, solo si aún no lo había elegido. */
  displayName: string | null;
}

/**
 * Pone el `@usuario` (y el nombre, si falta) del perfil propio. Devuelve false si no
 * cambió ninguna fila (sin sesión válida o el perfil ya no existe).
 */
export async function completeOwnAccount(
  client: CatalogClient,
  userId: string,
  completion: AccountCompletion,
): Promise<WriteResult<boolean>> {
  const { data, error } = await client
    .from("profiles")
    .update(
      completion.displayName === null
        ? { username: completion.username }
        : {
            username: completion.username,
            display_name: completion.displayName,
          },
    )
    .eq("id", userId)
    .select("id");
  if (error) return { ok: false, error };
  return { ok: true, value: data.length === 1 };
}
