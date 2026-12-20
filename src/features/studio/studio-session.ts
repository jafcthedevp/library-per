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
  | { status: "author"; client: CatalogClient }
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
    return { status: "author", client };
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
