/** Constructores para las pruebas de la cola de moderación (spec 0009). */
import type { ModerationItem } from "@/lib/domain/types";

type CommentItem = Extract<ModerationItem, { kind: "comment" }>;
type ThreadItem = Extract<ModerationItem, { kind: "thread" }>;
type QuoteItem = Extract<ModerationItem, { kind: "quote" }>;

export function moderationComment(
  overrides: Partial<CommentItem> = {},
): CommentItem {
  return {
    kind: "comment",
    id: "0b6f6c1e-7a4b-4c1d-9a51-3f0c2b9d1a01",
    writer: { displayName: "Ana Pérez", username: "ana_p" },
    book: { slug: "amor-en-lima", title: "Amor en Lima" },
    body: "Un comentario reportado",
    citationText: null,
    isReply: false,
    place: { kind: "chapter", chapterNumber: 3 },
    createdAt: "2026-12-19T10:00:00Z",
    hiddenAt: null,
    reportCount: 1,
    lastReportedAt: "2026-12-20T09:00:00Z",
    ...overrides,
  };
}

export function moderationThread(
  overrides: Partial<ThreadItem> = {},
): ThreadItem {
  return {
    kind: "thread",
    id: "5d2a9e47-1c3b-4f8e-b6a0-7e9d4c2f1b02",
    writer: { displayName: "Beto", username: null },
    book: { slug: "amor-en-lima", title: "Amor en Lima" },
    topic: "Un tema",
    body: "El cuerpo del hilo",
    createdAt: "2026-12-18T10:00:00Z",
    hiddenAt: null,
    reportCount: 2,
    lastReportedAt: "2026-12-20T08:00:00Z",
    ...overrides,
  };
}

export function moderationQuote(overrides: Partial<QuoteItem> = {}): QuoteItem {
  return {
    kind: "quote",
    id: "7c1f0a2b-3d4e-4f5a-8b6c-9d0e1f2a3b04",
    writer: { displayName: "Carla", username: "carla_lee" },
    book: { slug: "amor-en-lima", title: "Amor en Lima" },
    body: "Era muy tarde y nadie llamó.",
    chapterNumber: 2,
    note: null,
    createdAt: "2026-12-18T10:00:00Z",
    hiddenAt: null,
    reportCount: 1,
    lastReportedAt: "2026-12-20T07:00:00Z",
    ...overrides,
  };
}
