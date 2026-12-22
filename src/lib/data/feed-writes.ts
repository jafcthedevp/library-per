/**
 * Escrituras que ajustan Para ti (spec 0007): géneros favoritos, "No me interesa" y
 * silenciar. Reciben el cliente CON la sesión de la persona: RLS solo deja tocar lo
 * propio, el `check` de `reader_preferences` valida los géneros y el de `muted_accounts`
 * impide silenciarse. No lanzan por errores de la base: los devuelven para que la Server
 * Action los traduzca.
 */
import {
  UNIQUE_VIOLATION,
  type WriteResult,
} from "@/lib/data/community-writes";
import type { CatalogClient } from "@/lib/data/supabase";
import type { BookCategory } from "@/lib/domain/types";

/** Guarda (o reemplaza) los géneros favoritos propios, ya validados. */
export async function saveFavoriteCategories(
  client: CatalogClient,
  userId: string,
  categories: readonly BookCategory[],
): Promise<WriteResult<null>> {
  const { error } = await client
    .from("reader_preferences")
    .upsert(
      { user_id: userId, favorite_categories: [...categories] },
      { onConflict: "user_id" },
    );
  if (error) return { ok: false, error };
  return { ok: true, value: null };
}

/** "No me interesa". Si ya estaba marcado no es un error: se cumple lo que se pedía. */
export async function dismissQuote(
  client: CatalogClient,
  quoteId: string,
): Promise<WriteResult<null>> {
  const { error } = await client
    .from("quote_dismissals")
    .insert({ quote_id: quoteId });
  if (error && error.code !== UNIQUE_VIOLATION) return { ok: false, error };
  return { ok: true, value: null };
}

/** Deshace "No me interesa". No es un error si no estaba marcado. */
export async function undoDismissQuote(
  client: CatalogClient,
  userId: string,
  quoteId: string,
): Promise<WriteResult<null>> {
  const { error } = await client
    .from("quote_dismissals")
    .delete()
    .eq("user_id", userId)
    .eq("quote_id", quoteId);
  if (error) return { ok: false, error };
  return { ok: true, value: null };
}

/** Silencia a `mutedId`. Si ya estaba silenciada no es un error. */
export async function muteAccount(
  client: CatalogClient,
  mutedId: string,
): Promise<WriteResult<null>> {
  const { error } = await client
    .from("muted_accounts")
    .insert({ muted_id: mutedId });
  if (error && error.code !== UNIQUE_VIOLATION) return { ok: false, error };
  return { ok: true, value: null };
}

/** Deja de silenciar a `mutedId`. No es un error si no estaba silenciada. */
export async function unmuteAccount(
  client: CatalogClient,
  userId: string,
  mutedId: string,
): Promise<WriteResult<null>> {
  const { error } = await client
    .from("muted_accounts")
    .delete()
    .eq("user_id", userId)
    .eq("muted_id", mutedId);
  if (error) return { ok: false, error };
  return { ok: true, value: null };
}
