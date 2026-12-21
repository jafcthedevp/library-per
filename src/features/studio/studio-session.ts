/**
 * Sesión de las Server Actions del Estudio (spec 0004): cada acción vuelve a leer la
 * sesión y exige el rol de autor antes de escribir, sin confiar en `proxy.ts` ni en el
 * layout. La base lo repite (funciones y RLS). No es un archivo "use server": sus
 * funciones no se exponen como acciones.
 */
import "server-only";

import { createActionClient } from "@/lib/auth/session-client";
import { readSessionUserId, SessionReadError } from "@/lib/auth/session-user";
import type { DatabaseErrorInfo } from "@/lib/data/community-writes";
import { CatalogQueryError } from "@/lib/data/catalog-queries";
import { queryIsAuthor } from "@/lib/data/studio-queries";
import type { CatalogClient } from "@/lib/data/supabase";
import {
  STUDIO_MESSAGES,
  studioErrorMessage,
  type StudioOperation,
} from "@/features/studio/studio-errors";

export type AuthorSession =
  | { status: "author"; client: CatalogClient; userId: string }
  | { status: "denied"; message: string };

/** Cliente con la sesión del autor, o el mensaje para quien no puede escribir aquí. */
export async function readAuthorSession(
  operation: StudioOperation,
): Promise<AuthorSession> {
  const client = await createActionClient();
  try {
    const userId = await readSessionUserId(client);
    if (userId === null) {
      return { status: "denied", message: STUDIO_MESSAGES.sessionEnded };
    }
    if (!(await queryIsAuthor(client, userId))) {
      return { status: "denied", message: STUDIO_MESSAGES.notAllowed };
    }
    return { status: "author", client, userId };
  } catch (error) {
    if (!(
      error instanceof SessionReadError || error instanceof CatalogQueryError
    )) {
      throw error;
    }
    console.error(`[estudio] ${operation}: no se pudo verificar la sesión`);
    return { status: "denied", message: STUDIO_MESSAGES.unknown[operation] };
  }
}

/** Mensaje de un error de la base; los desconocidos se registran (solo el código). */
export function studioFailureMessage(
  operation: StudioOperation,
  error: DatabaseErrorInfo,
): string {
  const { message, known } = studioErrorMessage(error, operation);
  if (!known)
    console.error(`[estudio] ${operation} falló`, { code: error.code });
  return message;
}

export type StudioQueryResult<T> =
  { ok: true; value: T } | { ok: false; message: string };

/**
 * Una lectura dentro de una acción del Estudio. Si la base falla, devuelve el mensaje de
 * la operación y registra solo el nombre de la consulta; cualquier otro error sigue.
 */
export async function readStudioQuery<T>(
  operation: StudioOperation,
  query: () => Promise<T>,
): Promise<StudioQueryResult<T>> {
  try {
    return { ok: true, value: await query() };
  } catch (error) {
    if (!(error instanceof CatalogQueryError)) throw error;
    console.error(`[estudio] ${operation}: falló ${error.query}`);
    return { ok: false, message: STUDIO_MESSAGES.unknown[operation] };
  }
}
