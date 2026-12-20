/**
 * Lecturas del Estudio (spec 0003, paso 3): con la sesión del autor y SIN caché, porque
 * incluyen borradores y la caché compartida se sirve a todos. Si quien mira no es autor,
 * no se hace ninguna petición. Es una barrera más: `proxy.ts` y el layout del Estudio ya
 * dejaron fuera a los demás, y RLS oculta los borradores a quien no es autor.
 */
import "server-only";

import { createSessionClient } from "@/lib/auth/session-client";
import { getViewer } from "@/lib/auth/viewer";
import {
  queryStudioBooks,
  queryStudioChapter,
  type StudioChapter,
} from "@/lib/data/studio-queries";
import { isBookSlug } from "@/lib/domain/identifiers";
import type { OwnBook } from "@/lib/domain/types";

export interface StudioContext extends StudioChapter {
  ownBooks: readonly OwnBook[];
}

/** Id del autor que mira, o `null` si no hay sesión o no es autor. */
async function authorId(): Promise<string | null> {
  const viewer = await getViewer();
  return viewer.kind === "member" && viewer.isAuthor ? viewer.id : null;
}

/** Libros del autor con todos sus capítulos, publicados y en borrador. */
export async function getStudioBooks(): Promise<readonly OwnBook[]> {
  const ownerId = await authorId();
  if (ownerId === null) return [];
  return queryStudioBooks(await createSessionClient(), ownerId);
}

/**
 * Un capítulo del autor (publicado o en borrador), con su versión y sus cambios sin
 * publicar, y la lista de sus libros.
 */
export async function getStudioChapter(
  slug: string,
  chapterNumber: number,
): Promise<StudioContext | null> {
  if (!isBookSlug(slug)) return null;
  const ownerId = await authorId();
  if (ownerId === null) return null;
  const client = await createSessionClient();
  const [current, ownBooks] = await Promise.all([
    queryStudioChapter(client, ownerId, slug, chapterNumber),
    queryStudioBooks(client, ownerId),
  ]);
  return current ? { ...current, ownBooks } : null;
}
