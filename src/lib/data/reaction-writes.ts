/**
 * Reacciones (libro y capítulo) y Me gusta de los Quotes (spec 0003, paso 2, bloque 4).
 * Como las demás escrituras de la comunidad, reciben el cliente CON la sesión: RLS y los
 * permisos por columna deciden (solo a su nombre, solo capítulos publicados, solo se
 * cambia `kind`). No lanzan por errores de la base: los devuelven.
 */
import {
  resolveBookId,
  resolveChapterId,
  TARGET_UNAVAILABLE,
  UNIQUE_VIOLATION,
  type WriteResult,
} from "@/lib/data/community-writes";
import type { CatalogClient } from "@/lib/data/supabase";
import type { ReactionKind, ReactionTarget } from "@/lib/domain/types";

type ReactionColumn =
  { column: "book_id"; id: string } | { column: "chapter_id"; id: string };

async function resolveReactionTarget(
  client: CatalogClient,
  target: ReactionTarget,
): Promise<WriteResult<ReactionColumn | null>> {
  const found =
    target.kind === "book"
      ? await resolveBookId(client, target.bookSlug)
      : await resolveChapterId(client, target.bookSlug, target.chapterNumber);
  if (!found.ok) return found;
  if (found.value === null) return { ok: true, value: null };
  return {
    ok: true,
    value:
      target.kind === "book"
        ? { column: "book_id", id: found.value }
        : { column: "chapter_id", id: found.value },
  };
}

/** Cambia la reacción del usuario; `true` si existía y se cambió. */
async function updateOwnReaction(
  client: CatalogClient,
  userId: string,
  target: ReactionColumn,
  kind: ReactionKind,
): Promise<WriteResult<boolean>> {
  const { data, error } = await client
    .from("reactions")
    .update({ kind })
    .eq("user_id", userId)
    .eq(target.column, target.id)
    .select("id");
  if (error) return { ok: false, error };
  return { ok: true, value: data.length > 0 };
}

/**
 * Deja la reacción del usuario al libro o capítulo en `kind`, o la quita con `null`.
 * Primero intenta cambiar la suya (el caso más común tras la primera vez); si no tiene,
 * la crea. Si otro clic la creó entre medias (`23505`), vuelve a cambiarla.
 */
export async function writeReaction(
  client: CatalogClient,
  userId: string,
  target: ReactionTarget,
  kind: ReactionKind | null,
): Promise<WriteResult<null>> {
  const resolved = await resolveReactionTarget(client, target);
  if (!resolved.ok) return resolved;
  const row = resolved.value;
  if (row === null) return { ok: false, error: TARGET_UNAVAILABLE };

  if (kind === null) {
    const { error } = await client
      .from("reactions")
      .delete()
      .eq("user_id", userId)
      .eq(row.column, row.id);
    if (error) return { ok: false, error };
    return { ok: true, value: null };
  }

  const updated = await updateOwnReaction(client, userId, row, kind);
  if (!updated.ok) return updated;
  if (updated.value) return { ok: true, value: null };

  const { error } = await client
    .from("reactions")
    .insert(
      row.column === "book_id"
        ? { book_id: row.id, kind }
        : { chapter_id: row.id, kind },
    );
  if (error === null) return { ok: true, value: null };
  if (error.code !== UNIQUE_VIOLATION) return { ok: false, error };
  const retried = await updateOwnReaction(client, userId, row, kind);
  return retried.ok ? { ok: true, value: null } : retried;
}

/**
 * Marca o quita el Me gusta del usuario en un Quote. Si ya estaba así (otro clic llegó
 * antes) no es un error. El feed no muestra el número: no hay caché que invalidar.
 */
export async function writeQuoteLike(
  client: CatalogClient,
  userId: string,
  quoteId: string,
  liked: boolean,
): Promise<WriteResult<null>> {
  if (liked) {
    const { error } = await client
      .from("quote_likes")
      .insert({ quote_id: quoteId });
    if (error !== null && error.code !== UNIQUE_VIOLATION) {
      return { ok: false, error };
    }
    return { ok: true, value: null };
  }
  const { error } = await client
    .from("quote_likes")
    .delete()
    .eq("user_id", userId)
    .eq("quote_id", quoteId);
  if (error) return { ok: false, error };
  return { ok: true, value: null };
}
