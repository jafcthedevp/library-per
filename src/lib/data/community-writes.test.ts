import { describe, expect, it } from "vitest";

import { CatalogRowError } from "@/lib/data/catalog-mappers";
import {
  commentTargetFromRow,
  type LikedCommentRow,
} from "@/lib/data/community-writes";

const QUOTE_ID = "0b6f8a52-3c1d-4e2f-9a7b-1c2d3e4f5a6b";

function row(
  comment: Partial<NonNullable<LikedCommentRow["comment"]>>,
): LikedCommentRow {
  return {
    comment: {
      quote_id: null,
      thread_id: null,
      book: null,
      chapter: null,
      ...comment,
    },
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

  it("un comentario de hilo no tiene caché que invalidar todavía", () => {
    expect(commentTargetFromRow(row({ thread_id: QUOTE_ID }))).toBeNull();
  });

  it("una fila sin comentario, sin libro del capítulo o sin destino es un error", () => {
    expect(() => commentTargetFromRow({ comment: null })).toThrow(
      CatalogRowError,
    );
    expect(() =>
      commentTargetFromRow(row({ chapter: { number: 1, book: null } })),
    ).toThrow(CatalogRowError);
    expect(() => commentTargetFromRow(row({}))).toThrow(CatalogRowError);
  });
});
