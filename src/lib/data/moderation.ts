/**
 * Lecturas de la cola de moderación (spec 0009): con la sesión del autor y SIN caché,
 * como el Estudio. Si quien mira no es autor no se hace ninguna petición; la vista,
 * además, no le devolvería filas.
 */
import "server-only";

import { createSessionClient } from "@/lib/auth/session-client";
import { getViewer } from "@/lib/auth/viewer";
import {
  queryModerationCount,
  queryModerationQueue,
} from "@/lib/data/moderation-queries";
import type { ModerationQueue } from "@/lib/domain/types";

const EMPTY_QUEUE: ModerationQueue = {
  hidden: [],
  reported: [],
  hasMore: false,
};

async function isAuthorViewing(): Promise<boolean> {
  const viewer = await getViewer();
  return viewer.kind === "member" && viewer.isAuthor;
}

/** La cola de moderación: ocultos y reportados. */
export async function getModerationQueue(): Promise<ModerationQueue> {
  if (!(await isAuthorViewing())) return EMPTY_QUEUE;
  return queryModerationQueue(await createSessionClient());
}

/** Cuántos elementos esperan revisión. */
export async function getModerationCount(): Promise<number> {
  if (!(await isAuthorViewing())) return 0;
  return queryModerationCount(await createSessionClient());
}
