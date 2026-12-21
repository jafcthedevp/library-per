/**
 * Convierte las filas de `moderation_queue` (spec 0009) en tipos del dominio. En las
 * vistas los tipos generados dicen que toda columna puede ser `null`: aquí se exige lo
 * que la vista garantiza y se rechaza cualquier fila incoherente con `CatalogRowError`.
 */
import { CatalogRowError, required } from "@/lib/data/catalog-mappers";
import type { Tables } from "@/lib/data/database.types";
import type { ModerationItem, ModerationPlace } from "@/lib/domain/types";

/** Columnas que pide la cola (sin `is_hidden`: solo sirve para ordenar). */
export const MODERATION_COLUMNS =
  "kind, id, body, topic, citation_text, is_reply, place, writer_name, writer_username, created_at, hidden_at, report_count, last_reported_at, book_slug, book_title, chapter_number, quote_id, thread_id, thread_topic, note" as const;

export type ModerationRow = Pick<
  Tables<"moderation_queue">,
  | "kind"
  | "id"
  | "body"
  | "topic"
  | "citation_text"
  | "is_reply"
  | "place"
  | "writer_name"
  | "writer_username"
  | "created_at"
  | "hidden_at"
  | "report_count"
  | "last_reported_at"
  | "book_slug"
  | "book_title"
  | "chapter_number"
  | "quote_id"
  | "thread_id"
  | "thread_topic"
  | "note"
>;

function reportCount(value: number | null, path: string): number {
  const count = required(value, path);
  if (!Number.isInteger(count) || count < 0) {
    throw new CatalogRowError(
      path,
      `se esperaba un entero no negativo y llegó ${count}`,
    );
  }
  return count;
}

function toPlace(row: ModerationRow, path: string): ModerationPlace {
  switch (row.place) {
    case "book":
      return { kind: "book" };
    case "chapter":
      return {
        kind: "chapter",
        chapterNumber: required(row.chapter_number, `${path}.chapter_number`),
      };
    case "quote":
      return {
        kind: "quote",
        quoteId: required(row.quote_id, `${path}.quote_id`),
      };
    case "thread":
      return {
        kind: "thread",
        threadId: required(row.thread_id, `${path}.thread_id`),
        threadTopic: required(row.thread_topic, `${path}.thread_topic`),
      };
    default:
      throw new CatalogRowError(
        `${path}.place`,
        `lugar desconocido: ${String(row.place)}`,
      );
  }
}

export function toModerationItem(
  row: ModerationRow,
  path = "moderation_queue",
): ModerationItem {
  const count = reportCount(row.report_count, `${path}.report_count`);
  if ((count === 0) !== (row.last_reported_at === null)) {
    throw new CatalogRowError(
      `${path}.last_reported_at`,
      "no coincide con el número de reportes",
    );
  }
  if (count === 0 && row.hidden_at === null) {
    throw new CatalogRowError(path, "ni está oculto ni tiene reportes");
  }

  const base = {
    id: required(row.id, `${path}.id`),
    writer: {
      displayName: required(row.writer_name, `${path}.writer_name`),
      username: row.writer_username,
    },
    book: {
      slug: required(row.book_slug, `${path}.book_slug`),
      title: required(row.book_title, `${path}.book_title`),
    },
    body: required(row.body, `${path}.body`),
    createdAt: required(row.created_at, `${path}.created_at`),
    hiddenAt: row.hidden_at,
    reportCount: count,
    lastReportedAt: row.last_reported_at,
  };

  switch (row.kind) {
    case "comment":
      return {
        ...base,
        kind: "comment",
        citationText: row.citation_text,
        isReply: required(row.is_reply, `${path}.is_reply`),
        place: toPlace(row, path),
      };
    case "thread":
      return {
        ...base,
        kind: "thread",
        topic: required(row.topic, `${path}.topic`),
      };
    case "quote":
      return {
        ...base,
        kind: "quote",
        chapterNumber: required(row.chapter_number, `${path}.chapter_number`),
        note: row.note,
      };
    default:
      throw new CatalogRowError(
        `${path}.kind`,
        `tipo desconocido: ${String(row.kind)}`,
      );
  }
}
