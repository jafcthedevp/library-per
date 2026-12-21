/**
 * Lógica pura de la cola de moderación (spec 0009): los textos de cada tarjeta, adónde
 * lleva su lugar, qué pide cada acción y adónde va el foco cuando una tarjeta sale.
 */
import { pluralize } from "@/lib/domain/books";
import { parseModerationTarget } from "@/lib/domain/moderation";
import type {
  ModerationItem,
  ModerationQueue,
  ModerationTarget,
} from "@/lib/domain/types";
import { routes } from "@/lib/routes";

export const MODERATION_ACTIONS = ["unhide", "dismiss", "delete"] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

/** Lo que una tarjeta pide al servidor. */
export interface ModerationRequest {
  action: ModerationAction;
  target: ModerationTarget;
}

/**
 * Resultado de una acción. `done`: se resolvió. `gone`: ya no estaba pendiente (lo
 * borró su dueño o se resolvió en otra pestaña). Los dos sacan la tarjeta de la lista y
 * la tarjeta elige el mensaje (`doneMessage` o `MODERATION_MESSAGES.gone`).
 */
export type ModerationResult =
  | { status: "done" }
  | { status: "gone" }
  | { status: "failed"; message: string };

export const MODERATION_MESSAGES = {
  title: "Moderación",
  empty: "No hay nada que revisar.",
  hiddenHelp:
    "Se ocultaron con 3 reportes. Nadie más los ve hasta que decidas.",
  hiddenNotice: "Oculto: no aparece en esa página.",
  hasMore: "Hay más elementos. Resuelve estos para ver los siguientes.",
  gone: "Ya no está pendiente.",
  unhidden: "Volvió a mostrarse.",
  dismissed: "Reportes descartados.",
  malformed: "No pudimos hacer esto. Recarga la página e inténtalo de nuevo.",
} as const;

export const MODERATION_SECTION_IDS = {
  hidden: "moderacion-ocultos",
  reported: "moderacion-reportados",
  empty: "moderacion-vacia",
} as const;

export type ModerationSection = "hidden" | "reported";

function isModerationAction(value: unknown): value is ModerationAction {
  return MODERATION_ACTIONS.some((action) => action === value);
}

/** Valida lo que llega del cliente a la Server Action. */
export function readModerationRequest(
  value: unknown,
): ModerationRequest | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("action" in value) ||
    !("kind" in value) ||
    !("id" in value)
  ) {
    return null;
  }
  const { action, kind, id } = value;
  if (
    !isModerationAction(action) ||
    typeof kind !== "string" ||
    typeof id !== "string"
  ) {
    return null;
  }
  const target = parseModerationTarget(kind, id);
  return target === null ? null : { action, target };
}

/** Cómo se nombra lo que hay en una tarjeta, en cada forma que usan los textos. */
interface ItemNoun {
  title: string;
  withArticle: string;
  /** Con "de" delante. */
  of: string;
}

const COMMENT_NOUN: ItemNoun = {
  title: "Comentario",
  withArticle: "el comentario",
  of: "del comentario",
};
const REPLY_NOUN: ItemNoun = {
  title: "Respuesta",
  withArticle: "la respuesta",
  of: "de la respuesta",
};
const THREAD_NOUN: ItemNoun = {
  title: "Hilo",
  withArticle: "el hilo",
  of: "del hilo",
};
const QUOTE_NOUN: ItemNoun = {
  title: "Quote",
  withArticle: "el Quote",
  of: "del Quote",
};

function itemNoun(item: ModerationItem): ItemNoun {
  switch (item.kind) {
    case "comment":
      return item.isReply ? REPLY_NOUN : COMMENT_NOUN;
    case "thread":
      return THREAD_NOUN;
    case "quote":
      return QUOTE_NOUN;
  }
}

/** Título de la tarjeta: qué es y dónde está. */
export function itemHeading(item: ModerationItem): string {
  const noun = itemNoun(item).title;
  const title = item.book.title;
  if (item.kind === "thread") return `${noun} en ${title}`;
  if (item.kind === "quote") {
    return `${noun} de ${title} · Capítulo ${item.chapterNumber}`;
  }
  switch (item.place.kind) {
    case "book":
      return `${noun} en ${title}`;
    case "chapter":
      return `${noun} en ${title} · Capítulo ${item.place.chapterNumber}`;
    case "quote":
      return `${noun} en un Quote de ${title}`;
    case "thread":
      return `${noun} en el hilo «${item.place.threadTopic}» de ${title}`;
  }
}

/** Adónde lleva el lugar de la tarjeta: la página donde vive. */
export function itemHref(item: ModerationItem): string {
  const slug = item.book.slug;
  if (item.kind === "thread") return routes.thread(slug, item.id);
  if (item.kind === "quote") return routes.chapter(slug, item.chapterNumber);
  switch (item.place.kind) {
    case "book":
      return routes.book(slug);
    case "chapter":
      return routes.chapterComments(slug, item.place.chapterNumber);
    case "quote":
      return routes.quoteComments(item.place.quoteId);
    case "thread":
      return routes.thread(slug, item.place.threadId);
  }
}

/** Nombre público y, si lo tiene, `@usuario`. */
export function writerLabel(item: ModerationItem): string {
  const { displayName, username } = item.writer;
  return username === null ? displayName : `${displayName} · @${username}`;
}

/** "3 reportes", o que ya no le quedan (oculto con sus reportes descartados). */
export function reportCountLabel(item: ModerationItem): string {
  if (item.reportCount === 0) return "Sin reportes vigentes";
  return pluralize(item.reportCount, "reporte", "reportes");
}

const ACTION_VERBS: Record<ModerationAction, string> = {
  unhide: "Volver a mostrar",
  dismiss: "Descartar reportes",
  delete: "Borrar",
};

/** Texto visible del botón. */
export function actionText(action: ModerationAction): string {
  return ACTION_VERBS[action];
}

/**
 * Nombre accesible del botón: qué hace y sobre qué ("Borrar el hilo de Beto"). Empieza
 * por el texto visible del botón (WCAG 2.5.3, la etiqueta forma parte del nombre).
 */
export function actionLabel(
  action: ModerationAction,
  item: ModerationItem,
): string {
  const noun = itemNoun(item);
  const writer = item.writer.displayName;
  switch (action) {
    case "unhide":
      return `Volver a mostrar ${noun.withArticle} de ${writer}`;
    case "dismiss":
      return `Descartar reportes ${noun.of} de ${writer}`;
    case "delete":
      return `Borrar ${noun.withArticle} de ${writer}`;
  }
}

/** Qué acciones ofrece la tarjeta: volver a mostrar solo lo oculto; descartar, lo visible. */
export function availableActions(
  item: ModerationItem,
): readonly ModerationAction[] {
  return item.hiddenAt === null ? ["dismiss", "delete"] : ["unhide", "delete"];
}

/** Pregunta antes de borrar. Una respuesta no tiene respuestas (un solo nivel). */
export function deleteQuestion(item: ModerationItem): string {
  if (item.kind === "thread") {
    return "¿Borrar este hilo? También se borran sus respuestas.";
  }
  if (item.kind === "quote") {
    return "¿Borrar este Quote? También se borran sus Me gusta y comentarios.";
  }
  return item.isReply
    ? "¿Borrar esta respuesta?"
    : "¿Borrar este comentario? También se borran sus respuestas.";
}

/** Mensaje al terminar una acción. */
export function doneMessage(
  action: ModerationAction,
  item: ModerationItem,
): string {
  switch (action) {
    case "unhide":
      return MODERATION_MESSAGES.unhidden;
    case "dismiss":
      return MODERATION_MESSAGES.dismissed;
    case "delete":
      return `${itemNoun(item).title} ${item.kind === "comment" && item.isReply ? "borrada" : "borrado"}.`;
  }
}

/** Id del encabezado de una tarjeta (destino del foco). */
export function itemHeadingId(item: Pick<ModerationItem, "id">): string {
  return `moderacion-${item.id}`;
}

/**
 * Adónde va el foco cuando una tarjeta sale de la lista: a la siguiente de su sección (o
 * a la anterior si era la última); si la sección se queda vacía, al título de la otra;
 * si no queda nada, al mensaje de la cola vacía. `queue` es la cola ANTES de quitarla.
 */
export function focusAfterRemoval(
  queue: Pick<ModerationQueue, "hidden" | "reported">,
  removedId: string,
): string {
  const sections: readonly ModerationSection[] = ["hidden", "reported"];
  const section = sections.find((name) =>
    queue[name].some((item) => item.id === removedId),
  );
  if (section === undefined) {
    throw new RangeError(`El elemento ${removedId} no está en la cola`);
  }
  const items = queue[section];
  const index = items.findIndex((item) => item.id === removedId);
  const neighbour = items[index + 1] ?? items[index - 1];
  if (neighbour !== undefined) return itemHeadingId(neighbour);
  const other = section === "hidden" ? "reported" : "hidden";
  return queue[other].length > 0
    ? MODERATION_SECTION_IDS[other]
    : MODERATION_SECTION_IDS.empty;
}

/** Enlace de la cabecera del Estudio: texto visible y nombre accesible. */
export function moderationLinkText(count: number | null): {
  text: string;
  label: string;
} {
  if (count === null || count === 0) {
    return { text: "Moderación", label: "Moderación" };
  }
  return {
    text: `Moderación · ${count}`,
    label: `Moderación, ${pluralize(count, "pendiente", "pendientes")}`,
  };
}
