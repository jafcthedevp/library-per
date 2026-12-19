import { describe, expect, it } from "vitest";

import type { ChapterRow, BookRow } from "@/lib/data/catalog-mappers";
import {
  CatalogQueryError,
  toChapterContext,
  type BookWithCurrentChapterRow,
} from "@/lib/data/catalog-queries";

const bookRow: BookRow = {
  id: "b1",
  slug: "mi-libro",
  shelf: "mine",
  position: 1,
  title: "Mi libro",
  hook: "Una frase",
  synopsis: "Sinopsis",
  category: "Romance",
  cover_color: "#8C2F39",
  status: "en-curso",
  updated_at: "2026-12-19T08:00:00+00:00",
  classic_author_name: null,
  classic_author_born: null,
  classic_author_died: null,
  source_url: null,
  source_revision: null,
};

function chapterRow(
  number: number,
  status: ChapterRow["status"] = "publicado",
): ChapterRow {
  return {
    number,
    title: `Capítulo ${number}`,
    status,
    word_count: 2,
    blocks: [{ kind: "paragraph", text: "Hola mundo" }],
  };
}

function row(
  chapters: readonly ChapterRow[],
  current: readonly ChapterRow[],
): BookWithCurrentChapterRow {
  return {
    ...bookRow,
    chapters: chapters.map(({ number, title, status, word_count }) => ({
      number,
      title,
      status,
      word_count,
    })),
    current,
  };
}

describe("toChapterContext", () => {
  it("arma el libro, el capítulo con su texto y su posición entre los capítulos", () => {
    const chapters = [chapterRow(1), chapterRow(2, "borrador"), chapterRow(3)];
    const context = toChapterContext(
      "prueba",
      row(chapters, [chapterRow(2, "borrador")]),
      "mi-libro",
      2,
    );

    expect(context?.book.slug).toBe("mi-libro");
    expect(context?.book.chapters.map((c) => c.status)).toEqual([
      "publicado",
      "borrador",
      "publicado",
    ]);
    expect(context?.chapter).toMatchObject({
      number: 2,
      status: "borrador",
      blocks: [{ kind: "paragraph", text: "Hola mundo" }],
    });
    expect(context?.position).toBe(2);
  });

  it("sin el capítulo pedido (no existe o RLS lo oculta), devuelve null", () => {
    expect(
      toChapterContext("prueba", row([chapterRow(1)], []), "mi-libro", 2),
    ).toBeNull();
  });

  it("falla si el capítulo pedido viene repetido", () => {
    const repeated = row([chapterRow(1)], [chapterRow(1), chapterRow(1)]);

    expect(() => toChapterContext("prueba", repeated, "mi-libro", 1)).toThrow(
      new CatalogQueryError("prueba", {
        message: "el capítulo 1 de mi-libro aparece repetido",
        code: "jf_duplicate_chapter",
      }),
    );
  });

  it("falla si el capítulo pedido no está en la lista del libro", () => {
    const inconsistent = row([chapterRow(1)], [chapterRow(2)]);

    expect(() =>
      toChapterContext("prueba", inconsistent, "mi-libro", 2),
    ).toThrow(
      new CatalogQueryError("prueba", {
        message: "el capítulo 2 de mi-libro no está en la lista de capítulos",
        code: "jf_inconsistent_chapter",
      }),
    );
  });
});
