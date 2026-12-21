/**
 * Convierte las filas de la comunidad (comentarios, hilos, reacciones) en tipos del
 * dominio (spec 0002, "Comunidad (paso 3)"). Funciones puras; una fila inválida lanza
 * `CatalogRowError` con su ruta, nunca se descarta en silencio.
 */
import {
  CatalogRowError,
  positiveInteger,
  required,
} from "@/lib/data/catalog-mappers";
import type { Tables } from "@/lib/data/database.types";
import {
  REACTION_KINDS,
  type CitedFragment,
  type Comment,
  type ReactionCounts,
  type ReactionKind,
  type Reader,
  type Thread,
  type ThreadDetail,
} from "@/lib/domain/types";

/** Columnas de una persona (las de `ReaderRow`), para embeber su perfil. */
export const READER_COLUMNS =
  "id, username, display_name, initials, role" as const;

export type ReaderRow = Pick<
  Tables<"profiles">,
  "id" | "username" | "display_name" | "initials" | "role"
>;

/** Resultado de un `tabla(count)` embebido de PostgREST: una fila con el total. */
export type EmbeddedCount = readonly { count: number }[];

export interface CommentRow extends Pick<
  Tables<"comments">,
  "id" | "body" | "created_at" | "edited_at" | "pinned" | "citation_text"
> {
  author: ReaderRow | null;
  /** Capítulo citado; `null` si no hay cita o si RLS lo oculta (borrador). */
  citation_chapter: {
    number: number;
    book: { position: number } | null;
  } | null;
  likes: EmbeddedCount;
}

export interface RootCommentRow extends CommentRow {
  replies: readonly CommentRow[];
}

export interface ThreadRow extends Pick<Tables<"threads">, "id" | "topic"> {
  opened_by: ReaderRow | null;
  replies: EmbeddedCount;
}

export interface ThreadDetailRow
  extends
    ThreadRow,
    Pick<Tables<"threads">, "body" | "created_at" | "edited_at"> {}

export interface ReactionCountRow {
  kind: string;
  total: number;
}

export function isoDate(value: string, path: string): string {
  if (Number.isNaN(Date.parse(value))) {
    throw new CatalogRowError(path, `fecha inválida: ${value}`);
  }
  return value;
}

function nonNegativeInteger(value: number, path: string): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new CatalogRowError(
      path,
      `se esperaba un entero no negativo y llegó ${value}`,
    );
  }
  return value;
}

/** Lee el total de un `count` embebido: siempre llega exactamente una fila. */
export function toEmbeddedCount(rows: EmbeddedCount, path: string): number {
  const [first, ...rest] = rows;
  if (!first || rest.length > 0) {
    throw new CatalogRowError(
      path,
      `se esperaba una fila de conteo y llegaron ${rows.length}`,
    );
  }
  return nonNegativeInteger(first.count, `${path}[0].count`);
}

export function toReader(row: ReaderRow | null, path = "reader"): Reader {
  const reader = required(row, path);
  return {
    id: reader.id,
    username: reader.username,
    displayName: reader.display_name,
    initials: reader.initials,
    isAuthor: reader.role === "author",
  };
}

function toCitation(row: CommentRow, path: string): CitedFragment | null {
  if (row.citation_text === null) {
    if (row.citation_chapter !== null) {
      throw new CatalogRowError(
        `${path}.citation_chapter`,
        "hay capítulo citado pero no texto",
      );
    }
    return null;
  }
  const chapter = row.citation_chapter;
  if (chapter === null) return { text: row.citation_text, source: null };
  const book = required(chapter.book, `${path}.citation_chapter.book`);
  return {
    text: row.citation_text,
    source: {
      bookNumber: positiveInteger(
        book.position,
        `${path}.citation_chapter.book.position`,
      ),
      chapterNumber: positiveInteger(
        chapter.number,
        `${path}.citation_chapter.number`,
      ),
    },
  };
}

function toCommentWithoutReplies(row: CommentRow, path: string): Comment {
  return {
    id: row.id,
    author: toReader(row.author, `${path}.author`),
    body: row.body,
    createdAt: isoDate(row.created_at, `${path}.created_at`),
    editedAt:
      row.edited_at === null
        ? null
        : isoDate(row.edited_at, `${path}.edited_at`),
    citation: toCitation(row, path),
    replies: [],
    pinned: row.pinned,
    likeCount: toEmbeddedCount(row.likes, `${path}.likes`),
  };
}

/** Un comentario raíz con sus respuestas (un solo nivel, como en la maqueta). */
export function toComment(row: RootCommentRow, path = "comment"): Comment {
  return {
    ...toCommentWithoutReplies(row, path),
    replies: row.replies.map((reply, index) =>
      toCommentWithoutReplies(reply, `${path}.replies[${index}]`),
    ),
  };
}

export function toThread(row: ThreadRow, path = "thread"): Thread {
  return {
    id: row.id,
    topic: row.topic,
    openedBy: toReader(row.opened_by, `${path}.opened_by`),
    replyCount: toEmbeddedCount(row.replies, `${path}.replies`),
  };
}

export function toThreadDetail(
  row: ThreadDetailRow,
  path = "thread",
): ThreadDetail {
  return {
    ...toThread(row, path),
    body: row.body,
    createdAt: isoDate(row.created_at, `${path}.created_at`),
    editedAt:
      row.edited_at === null
        ? null
        : isoDate(row.edited_at, `${path}.edited_at`),
  };
}

function reactionKind(value: string, path: string): ReactionKind {
  const kind = REACTION_KINDS.find((k) => k === value);
  if (!kind) {
    throw new CatalogRowError(path, `reacción desconocida: ${value}`);
  }
  return kind;
}

/** Totales por clase; las clases sin reacciones valen 0. */
export function toReactionCounts(
  rows: readonly ReactionCountRow[],
  path = "reaction_counts",
): ReactionCounts {
  const counts: Record<ReactionKind, number> = {
    "Me encantó": 0,
    "Me hizo reír": 0,
    "Me dejó pensando": 0,
  };
  const seen = new Set<ReactionKind>();
  rows.forEach((row, index) => {
    const kind = reactionKind(row.kind, `${path}[${index}].kind`);
    if (seen.has(kind)) {
      throw new CatalogRowError(`${path}[${index}].kind`, `repetida: ${kind}`);
    }
    seen.add(kind);
    counts[kind] = nonNegativeInteger(row.total, `${path}[${index}].total`);
  });
  return counts;
}
