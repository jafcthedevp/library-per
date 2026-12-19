/**
 * Piezas comunes de las Server Actions de la comunidad (comentarios, reacciones, Me gusta
 * de Quotes): leer la sesión de quien escribe y traducir los errores de la base. No es un
 * archivo "use server": sus funciones no se exponen como acciones.
 */
import "server-only";

import { createActionClient } from "@/lib/auth/session-client";
import { readSessionUserId, SessionReadError } from "@/lib/auth/session-user";
import type { DatabaseErrorInfo } from "@/lib/data/community-writes";
import type { CatalogClient } from "@/lib/data/supabase";
import {
  COMMUNITY_MESSAGES,
  communityErrorMessage,
  type CommunityOperation,
} from "@/features/comments/community-errors";

/** Registra el fallo sin datos personales ni el texto: solo la operación y el código. */
function logCommunityFailure(
  operation: string,
  error: DatabaseErrorInfo,
): void {
  console.error(`[comunidad] ${operation} falló`, { code: error.code });
}

export function failureMessage(
  operation: string,
  error: DatabaseErrorInfo,
  kind: CommunityOperation,
): string {
  const message = communityErrorMessage(error, kind);
  if (message === COMMUNITY_MESSAGES.unknown) {
    logCommunityFailure(operation, error);
  }
  return message;
}

export type Session =
  | { status: "member"; client: CatalogClient; userId: string }
  | { status: "anonymous" }
  | { status: "unavailable" };

/** Cliente con la sesión de quien escribe. Un fallo al verificarla se registra. */
export async function readSession(operation: string): Promise<Session> {
  const client = await createActionClient();
  try {
    const userId = await readSessionUserId(client);
    return userId === null
      ? { status: "anonymous" }
      : { status: "member", client, userId };
  } catch (error) {
    if (!(error instanceof SessionReadError)) throw error;
    console.error(`[comunidad] ${operation}: no se pudo verificar la sesión`);
    return { status: "unavailable" };
  }
}

export function sessionMessage(
  session: Exclude<Session, { status: "member" }>,
): string {
  return session.status === "anonymous"
    ? COMMUNITY_MESSAGES.sessionEnded
    : COMMUNITY_MESSAGES.unknown;
}
