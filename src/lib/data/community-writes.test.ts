import { describe, expect, it } from "vitest";

import { CatalogRowError } from "@/lib/data/catalog-mappers";
import {
  commentTargetFromRow,
  type CommentTargetRow,
} from "@/lib/data/community-writes";

const QUOTE_ID = "0b6f8a52-3c1d-4e2f-9a7b-1c2d3e4f5a6b";

function row(fields: Partial<CommentTargetRow>): CommentTargetRow {
  return {
    quote_id: null,
    thread_id: null,
    book: null,
    chapter: null,
    thread: null,
    ...fields,
  };
}

describe("commentTargetFromRow", () => {
  it("lee el destino libro, capítulo o Quote", () => {
    expect(commentTargetFromRow(row({ book: { slug: "carmelo" } }))).toEqual({
      kind: "book",
      bookSlug: "carmelo",
    });
    expect(
      commentTargetFromRow(
        row({ chapter: { number: 4, book: { slug: "carmelo" } } }),
      ),
    ).toEqual({ kind: "chapter", bookSlug: "carmelo", chapterNumber: 4 });
    expect(commentTargetFromRow(row({ quote_id: QUOTE_ID }))).toEqual({
      kind: "quote",
      quoteId: QUOTE_ID,
    });
  });

  it("lee el destino hilo con el slug de su libro", () => {
    expect(
      commentTargetFromRow(
        row({ thread_id: QUOTE_ID, thread: { book: { slug: "carmelo" } } }),
      ),
    ).toEqual({ kind: "thread", bookSlug: "carmelo", threadId: QUOTE_ID });
  });

  it("un comentario de un hilo oculto no tiene caché pública que invalidar", () => {
    expect(commentTargetFromRow(row({ thread_id: QUOTE_ID }))).toBeNull();
  });

  it("un hilo sin libro es un error", () => {
    expect(() =>
      commentTargetFromRow(
        row({ thread_id: QUOTE_ID, thread: { book: null } }),
      ),
    ).toThrow(CatalogRowError);
  });

  it("una fila sin libro del capítulo o sin destino es un error", () => {
    expect(() =>
      commentTargetFromRow(row({ chapter: { number: 1, book: null } })),
    ).toThrow(CatalogRowError);
    expect(() => commentTargetFromRow(row({}))).toThrow(CatalogRowError);
  });
});
