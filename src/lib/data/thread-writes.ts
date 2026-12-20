/**
 * Escrituras de hilos (spec 0003, paso 2, bloque 5). Como las de comentarios: cliente
 * CON la sesión, RLS y triggers deciden (nombre elegido, límites, solo el dueño edita,
 * el dueño o el autor borran, no se reporta lo propio). No lanzan por errores de la
 * base: los devuelven. Cambiar o borrar devuelve el slug del libro desde la fila
 * afectada, para refrescar su lista de hilos.
 */
import {
  resolveBookId,
  TARGET_UNAVAILABLE,
  type WriteResult,
} from "@/lib/data/community-writes";
import { required } from "@/lib/data/catalog-mappers";
import type { CatalogClient } from "@/lib/data/supabase";

/** El libro de un hilo (para la etiqueta `threads:<slug>`). */
const THREAD_BOOK = "book:books!threads_book_id_fkey(slug)";

interface ThreadBookRow {
  book: { slug: string } | null;
}

/**
 * Resultado de cambiar un hilo: `missing` si no afectó a ninguna fila (no existe o los
 * permisos lo impiden); si cambió, el slug de su libro.
 */
export type ThreadChange =
  { kind: "missing" } | { kind: "changed"; bookSlug: string };

function toThreadChange(rows: readonly ThreadBookRow[]): ThreadChange {
  const [first] = rows;
  if (first === undefined) return { kind: "missing" };
  return {
    kind: "changed",
    bookSlug: required(first.book, "thread.book").slug,
  };
}

export interface NewThread {
  bookSlug: string;
  topic: string;
  body: string;
}

/** Abre un hilo a nombre de quien tiene la sesión y devuelve su id. */
export async function insertThread(
  client: CatalogClient,
  input: NewThread,
): Promise<WriteResult<{ id: string }>> {
  const book = await resolveBookId(client, input.bookSlug);
  if (!book.ok) return book;
  if (book.value === null) return { ok: false, error: TARGET_UNAVAILABLE };

  const { data, error } = await client
    .from("threads")
    .insert({ book_id: book.value, topic: input.topic, body: input.body })
    .select("id")
    .single();
  if (error) return { ok: false, error };
  return { ok: true, value: { id: data.id } };
}

/** Cambia el tema y el mensaje de un hilo propio (el trigger marca `edited_at`). */
export async function updateThread(
  client: CatalogClient,
  threadId: string,
  topic: string,
  body: string,
): Promise<WriteResult<ThreadChange>> {
  const { data, error } = await client
    .from("threads")
    .update({ topic, body })
    .eq("id", threadId)
    .select(THREAD_BOOK);
  if (error) return { ok: false, error };
  return { ok: true, value: toThreadChange(data) };
}

/** Borra un hilo (el dueño o el autor) y, en cascada, sus respuestas. */
export async function deleteThread(
  client: CatalogClient,
  threadId: string,
): Promise<WriteResult<ThreadChange>> {
  const { data, error } = await client
    .from("threads")
    .delete()
    .eq("id", threadId)
    .select(THREAD_BOOK);
  if (error) return { ok: false, error };
  return { ok: true, value: toThreadChange(data) };
}

/**
 * Vuelve a mostrar un hilo oculto (solo el autor: lo exige el trigger). La cola de
 * moderación (spec 0009) borra antes sus reportes.
 */
export async function unhideThread(
  client: CatalogClient,
  threadId: string,
): Promise<WriteResult<ThreadChange>> {
  const { data, error } = await client
    .from("threads")
    .update({ hidden_at: null })
    .eq("id", threadId)
    .not("hidden_at", "is", null)
    .select(THREAD_BOOK);
  if (error) return { ok: false, error };
  return { ok: true, value: toThreadChange(data) };
}

/**
 * Reporta un hilo a nombre del usuario. Los lectores no pueden leer reportes, así que
 * el libro (para refrescar la lista si el reporte lo oculta) se lee antes.
 */
export async function insertThreadReport(
  client: CatalogClient,
  threadId: string,
): Promise<WriteResult<ThreadChange>> {
  const { data, error } = await client
    .from("threads")
    .select(THREAD_BOOK)
    .eq("id", threadId)
    .maybeSingle();
  if (error) return { ok: false, error };
  if (data === null) return { ok: true, value: { kind: "missing" } };

  const { error: reportError } = await client
    .from("reports")
    .insert({ thread_id: threadId });
  if (reportError) return { ok: false, error: reportError };
  return { ok: true, value: toThreadChange([data]) };
}
