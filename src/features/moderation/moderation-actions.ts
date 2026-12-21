"use server";

/**
 * Server Action de la cola de moderación (spec 0009). Valida la petición, vuelve a leer
 * la sesión y exige el rol de autor (como el Estudio), escribe con la sesión y traduce
 * el error. No confía en la sección de la que viene: volver a mostrar algo que ya está
 * visible solo descarta sus reportes. Lo que cambia algo público invalida la caché de
 * su lugar; al final `refresh()` vuelve a pedir la cola para que la pantalla siga a la
 * base (y traiga los siguientes si había más de los que se mostraban).
 */
import { refresh, updateTag } from "next/cache";

import { threadsTag } from "@/lib/data/cache-tags";
import {
  deleteComment,
  unhideComment,
  type CommentChange,
  type WriteResult,
} from "@/lib/data/community-writes";
import { dismissReports } from "@/lib/data/moderation-writes";
import {
  deleteQuote,
  unhideQuote,
  type QuoteChange,
} from "@/lib/data/quote-writes";
import {
  deleteThread,
  unhideThread,
  type ThreadChange,
} from "@/lib/data/thread-writes";
import type { CatalogClient } from "@/lib/data/supabase";
import type { ModerationTarget } from "@/lib/domain/types";
import { refreshComments } from "@/features/comments/action-session";
import {
  MODERATION_MESSAGES,
  readModerationRequest,
  type ModerationAction,
  type ModerationResult,
} from "@/features/moderation/moderation-model";
import { refreshQuote } from "@/features/quotes/quote-cache";
import type { StudioOperation } from "@/features/studio/studio-errors";
import {
  readAuthorSession,
  studioFailureMessage,
} from "@/features/studio/studio-session";

const OPERATIONS: Record<ModerationAction, StudioOperation> = {
  unhide: "unhide-reported",
  dismiss: "dismiss-reports",
  delete: "delete-reported",
};

type TargetChange = CommentChange | ThreadChange | QuoteChange;

/** Invalida la caché pública del lugar de lo que cambió. */
function refreshPlace(change: TargetChange): void {
  if (change.kind === "missing") return;
  if ("bookSlug" in change) {
    updateTag(threadsTag(change.bookSlug));
  } else if ("ownerId" in change) {
    refreshQuote(change);
  } else if (change.target !== null) {
    refreshComments(change.target);
  }
}

function unhide(
  client: CatalogClient,
  target: ModerationTarget,
): Promise<WriteResult<TargetChange>> {
  switch (target.kind) {
    case "comment":
      return unhideComment(client, target.id);
    case "thread":
      return unhideThread(client, target.id);
    case "quote":
      return unhideQuote(client, target.id);
  }
}

function remove(
  client: CatalogClient,
  target: ModerationTarget,
): Promise<WriteResult<TargetChange>> {
  switch (target.kind) {
    case "comment":
      return deleteComment(client, target.id);
    case "thread":
      return deleteThread(client, target.id);
    case "quote":
      return deleteQuote(client, target.id);
  }
}

/** Vuelve a mostrar, descarta los reportes o borra un comentario, hilo o Quote de la cola. */
export async function moderateItem(input: unknown): Promise<ModerationResult> {
  const request = readModerationRequest(input);
  if (request === null) {
    return { status: "failed", message: MODERATION_MESSAGES.malformed };
  }
  const { action, target } = request;
  const operation = OPERATIONS[action];

  const session = await readAuthorSession(operation);
  if (session.status !== "author") {
    return { status: "failed", message: session.message };
  }
  const { client } = session;

  if (action === "dismiss") {
    const dismissed = await dismissReports(client, target);
    if (!dismissed.ok) {
      return {
        status: "failed",
        message: studioFailureMessage(operation, dismissed.error),
      };
    }
    refresh();
    return { status: dismissed.value > 0 ? "done" : "gone" };
  }

  // Volver a mostrar: primero los reportes, para que un fallo a medias deje el
  // elemento oculto y en la cola, nunca visible con reportes viejos.
  if (action === "unhide") {
    const dismissed = await dismissReports(client, target);
    if (!dismissed.ok) {
      return {
        status: "failed",
        message: studioFailureMessage(operation, dismissed.error),
      };
    }
  }

  const changed =
    action === "unhide"
      ? await unhide(client, target)
      : await remove(client, target);
  if (!changed.ok) {
    refresh();
    return {
      status: "failed",
      message: studioFailureMessage(operation, changed.error),
    };
  }
  refreshPlace(changed.value);
  refresh();
  return { status: changed.value.kind === "missing" ? "gone" : "done" };
}
