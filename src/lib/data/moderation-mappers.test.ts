import { describe, expect, it } from "vitest";

import { CatalogRowError } from "@/lib/data/catalog-mappers";
import {
  toModerationItem,
  type ModerationRow,
} from "@/lib/data/moderation-mappers";

const COMMENT_ID = "0b6f6c1e-7a4b-4c1d-9a51-3f0c2b9d1a01";
const THREAD_ID = "5d2a9e47-1c3b-4f8e-b6a0-7e9d4c2f1b02";
const QUOTE_ID = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c03";

function row(overrides: Partial<ModerationRow> = {}): ModerationRow {
  return {
    kind: "comment",
    id: COMMENT_ID,
    body: "Texto",
    topic: null,
    citation_text: null,
    is_reply: false,
    place: "book",
    writer_name: "Ana Pérez",
    writer_username: "ana_p",
    created_at: "2026-12-19T10:00:00+00:00",
    hidden_at: null,
    report_count: 1,
    last_reported_at: "2026-12-20T09:00:00+00:00",
    book_slug: "amor-en-lima",
    book_title: "Amor en Lima",
    chapter_number: null,
    quote_id: null,
    thread_id: null,
    thread_topic: null,
    note: null,
    ...overrides,
  };
}

describe("toModerationItem", () => {
  it("convierte un comentario reportado de un libro", () => {
    expect(toModerationItem(row())).toEqual({
      kind: "comment",
      id: COMMENT_ID,
      writer: { displayName: "Ana Pérez", username: "ana_p" },
      book: { slug: "amor-en-lima", title: "Amor en Lima" },
      body: "Texto",
      citationText: null,
      isReply: false,
      place: { kind: "book" },
      createdAt: "2026-12-19T10:00:00+00:00",
      hiddenAt: null,
      reportCount: 1,
      lastReportedAt: "2026-12-20T09:00:00+00:00",
    });
  });

  it("lleva el lugar de cada tipo de comentario", () => {
    expect(
      toModerationItem(row({ place: "chapter", chapter_number: 3 })),
    ).toMatchObject({ place: { kind: "chapter", chapterNumber: 3 } });
    expect(
      toModerationItem(row({ place: "quote", quote_id: QUOTE_ID })),
    ).toMatchObject({ place: { kind: "quote", quoteId: QUOTE_ID } });
    expect(
      toModerationItem(
        row({ place: "thread", thread_id: THREAD_ID, thread_topic: "Tema" }),
      ),
    ).toMatchObject({
      place: { kind: "thread", threadId: THREAD_ID, threadTopic: "Tema" },
    });
  });

  it("conserva la cita, la respuesta y el autor sin @usuario", () => {
    expect(
      toModerationItem(
        row({
          citation_text: "Una frase",
          is_reply: true,
          writer_username: null,
        }),
      ),
    ).toMatchObject({
      citationText: "Una frase",
      isReply: true,
      writer: { displayName: "Ana Pérez", username: null },
    });
  });

  it("convierte un hilo oculto sin reportes", () => {
    expect(
      toModerationItem(
        row({
          kind: "thread",
          id: THREAD_ID,
          topic: "Tema",
          is_reply: false,
          place: "book",
          thread_id: THREAD_ID,
          hidden_at: "2026-12-20T10:00:00+00:00",
          report_count: 0,
          last_reported_at: null,
        }),
      ),
    ).toEqual({
      kind: "thread",
      id: THREAD_ID,
      writer: { displayName: "Ana Pérez", username: "ana_p" },
      book: { slug: "amor-en-lima", title: "Amor en Lima" },
      topic: "Tema",
      body: "Texto",
      createdAt: "2026-12-19T10:00:00+00:00",
      hiddenAt: "2026-12-20T10:00:00+00:00",
      reportCount: 0,
      lastReportedAt: null,
    });
  });

  it("convierte un Quote oculto con su nota y su capítulo", () => {
    expect(
      toModerationItem(
        row({
          kind: "quote",
          id: QUOTE_ID,
          body: "Era muy tarde",
          place: "chapter",
          chapter_number: 3,
          quote_id: QUOTE_ID,
          note: "Me encantó.",
          hidden_at: "2026-12-20T10:00:00+00:00",
          report_count: 3,
        }),
      ),
    ).toEqual({
      kind: "quote",
      id: QUOTE_ID,
      writer: { displayName: "Ana Pérez", username: "ana_p" },
      book: { slug: "amor-en-lima", title: "Amor en Lima" },
      body: "Era muy tarde",
      chapterNumber: 3,
      note: "Me encantó.",
      createdAt: "2026-12-19T10:00:00+00:00",
      hiddenAt: "2026-12-20T10:00:00+00:00",
      reportCount: 3,
      lastReportedAt: "2026-12-20T09:00:00+00:00",
    });
  });

  it("rechaza un Quote sin capítulo", () => {
    expect(() => toModerationItem(row({ kind: "quote" }))).toThrow(
      "moderation_queue.chapter_number",
    );
  });

  it("rechaza un lugar sin sus datos", () => {
    expect(() => toModerationItem(row({ place: "chapter" }))).toThrow(
      "moderation_queue.chapter_number",
    );
    expect(() => toModerationItem(row({ place: "quote" }))).toThrow(
      CatalogRowError,
    );
    expect(() =>
      toModerationItem(row({ place: "thread", thread_id: THREAD_ID })),
    ).toThrow("moderation_queue.thread_topic");
  });

  it("rechaza tipos y lugares desconocidos", () => {
    expect(() => toModerationItem(row({ kind: "review" }))).toThrow(
      "tipo desconocido: review",
    );
    expect(() => toModerationItem(row({ kind: null }))).toThrow(
      "tipo desconocido: null",
    );
    expect(() => toModerationItem(row({ place: "galaxia" }))).toThrow(
      "lugar desconocido: galaxia",
    );
  });

  it("rechaza un hilo sin tema y columnas obligatorias nulas", () => {
    expect(() =>
      toModerationItem(row({ kind: "thread", topic: null })),
    ).toThrow("moderation_queue.topic");
    expect(() => toModerationItem(row({ book_slug: null }))).toThrow(
      "moderation_queue.book_slug",
    );
    expect(() => toModerationItem(row({ writer_name: null }))).toThrow(
      "moderation_queue.writer_name",
    );
  });

  it("rechaza reportes incoherentes", () => {
    expect(() => toModerationItem(row({ report_count: -1 }))).toThrow(
      "entero no negativo",
    );
    expect(() =>
      toModerationItem(row({ report_count: 2, last_reported_at: null })),
    ).toThrow("no coincide con el número de reportes");
    expect(() =>
      toModerationItem(row({ report_count: 0, last_reported_at: null })),
    ).toThrow("ni está oculto ni tiene reportes");
  });
});
