import { describe, expect, it } from "vitest";

import {
  CatalogRowError,
  toBook,
  toBookInfo,
  toChapter,
  toChapterSummary,
  toQuoteContext,
  toQuotePageContext,
  type BookRow,
  type ChapterSummaryRow,
} from "@/lib/data/catalog-mappers";
import { ChapterBlocksError } from "@/lib/domain/chapter-blocks";

const classicRow: BookRow = {
  id: "b1",
  slug: "tradiciones-peruanas",
  shelf: "classics",
  position: 1,
  title: "Tradiciones peruanas",
  hook: null,
  synopsis: "Relatos",
  category: "Narrativa",
  cover_color: "#7A4A22",
  status: "completo",
  updated_at: "2026-12-17T08:34:07.010204+00:00",
  classic_author_name: "Ricardo Palma",
  classic_author_born: 1833,
  classic_author_died: 1919,
  source_url:
    "https://es.wikisource.org/wiki/Tradiciones_peruanas_-_Primera_serie",
  source_revision: 1344754,
};

const ownRow: BookRow = {
  ...classicRow,
  id: "b2",
  slug: "mi-libro",
  shelf: "mine",
  position: 2,
  hook: "Una frase",
  category: "Romance",
  classic_author_name: null,
  classic_author_born: null,
  classic_author_died: null,
  source_url: null,
  source_revision: null,
};

const chapterRow: ChapterSummaryRow = {
  number: 1,
  title: "Uno",
  status: "publicado",
  word_count: 120,
};

describe("toBookInfo", () => {
  it("convierte un clásico con su autor y su fuente", () => {
    expect(toBookInfo(classicRow)).toEqual({
      id: "b1",
      slug: "tradiciones-peruanas",
      shelf: "classics",
      number: 1,
      title: "Tradiciones peruanas",
      synopsis: "Relatos",
      category: "Narrativa",
      coverColor: "#7A4A22",
      status: "completo",
      updatedAt: "2026-12-17T08:34:07.010204+00:00",
      author: { name: "Ricardo Palma", bornYear: 1833, diedYear: 1919 },
      source: {
        url: "https://es.wikisource.org/wiki/Tradiciones_peruanas_-_Primera_serie",
        revision: 1344754,
      },
    });
  });

  it("convierte un libro propio con su gancho y sin autor ni fuente", () => {
    const info = toBookInfo(ownRow);
    expect(info).toMatchObject({
      shelf: "mine",
      hook: "Una frase",
      category: "Romance",
    });
    expect(info).not.toHaveProperty("author");
    expect(info).not.toHaveProperty("source");
  });

  it.each([
    [{ ...classicRow, category: "Romance" }, "book.category"],
    [{ ...ownRow, category: "Poesía" }, "book.category"],
    [{ ...classicRow, cover_color: "rojo" }, "book.cover_color"],
    [{ ...classicRow, updated_at: "ayer" }, "book.updated_at"],
    [{ ...classicRow, position: 0 }, "book.position"],
    [{ ...ownRow, hook: null }, "book.hook"],
    [{ ...classicRow, classic_author_name: null }, "book.classic_author_name"],
    [{ ...classicRow, source_url: null }, "book.source_url"],
    [{ ...classicRow, source_revision: 0 }, "book.source_revision"],
  ])("rechaza una fila inválida e indica el campo (%#)", (row, path) => {
    expect(() => toBookInfo(row)).toThrow(CatalogRowError);
    expect(() => toBookInfo(row)).toThrow(`${path}:`);
  });
});

describe("toChapterSummary y toChapter", () => {
  it("convierte el resumen sin texto", () => {
    expect(toChapterSummary(chapterRow)).toEqual({
      number: 1,
      title: "Uno",
      status: "publicado",
      wordCount: 120,
    });
  });

  it("rechaza números o recuentos imposibles", () => {
    expect(() => toChapterSummary({ ...chapterRow, number: 0 })).toThrow(
      "chapter.number:",
    );
    expect(() => toChapterSummary({ ...chapterRow, word_count: -1 })).toThrow(
      "chapter.word_count:",
    );
  });

  it("valida los bloques del texto con su ruta", () => {
    expect(
      toChapter({
        ...chapterRow,
        blocks: [{ kind: "paragraph", text: "Hola" }],
      }).blocks,
    ).toEqual([{ kind: "paragraph", text: "Hola" }]);
    expect(() =>
      toChapter(
        { ...chapterRow, blocks: [{ kind: "imagen" }] },
        "book.current",
      ),
    ).toThrow(ChapterBlocksError);
    expect(() =>
      toChapter(
        { ...chapterRow, blocks: [{ kind: "imagen" }] },
        "book.current",
      ),
    ).toThrow("book.current.blocks[0].kind:");
  });
});

describe("toBook", () => {
  it("lleva la lista de capítulos sin texto e indica la ruta de un capítulo inválido", () => {
    const book = toBook({
      ...classicRow,
      chapters: [chapterRow, { ...chapterRow, number: 2 }],
    });
    expect(book.chapters.map((c) => c.number)).toEqual([1, 2]);
    expect(() =>
      toBook(
        {
          ...classicRow,
          chapters: [chapterRow, { ...chapterRow, word_count: -5 }],
        },
        "books[3]",
      ),
    ).toThrow("books[3].chapters[1].word_count:");
  });
});

describe("toQuoteContext", () => {
  it("arma el Quote con el slug y el capítulo de su libro", () => {
    const context = toQuoteContext({
      id: "q1",
      text: "Una frase",
      missing_since: null,
      chapter: { ...chapterRow, number: 3, book: classicRow },
    });
    expect(context.quote).toEqual({
      id: "q1",
      bookSlug: "tradiciones-peruanas",
      chapterNumber: 3,
      text: "Una frase",
    });
    expect(context.book).not.toHaveProperty("chapters");
    expect(context.chapter.number).toBe(3);
    expect(context.fragmentMissing).toBe(false);
  });

  it("marca el fragmento como perdido si la base le puso fecha de pérdida", () => {
    const context = toQuoteContext({
      id: "q1",
      text: "Una frase",
      missing_since: "2026-12-20T15:00:00+00:00",
      chapter: { ...chapterRow, book: classicRow },
    });
    expect(context.fragmentMissing).toBe(true);
  });
});

describe("toQuotePageContext", () => {
  const row = {
    id: "q1",
    text: "Una frase",
    missing_since: null,
    feed_position: null,
    hidden_at: null,
    owner: { id: "p1", username: "lucia" },
    chapter: { ...chapterRow, book: classicRow },
  };

  it("añade de quién es y si está destacado u oculto", () => {
    const context = toQuotePageContext(row);
    expect(context.quote.id).toBe("q1");
    expect(context.owner).toEqual({ id: "p1", username: "lucia" });
    expect(context.isFeatured).toBe(false);
    expect(context.isHidden).toBe(false);

    const other = toQuotePageContext({
      ...row,
      feed_position: 1,
      hidden_at: "2026-12-20T15:00:00+00:00",
    });
    expect(other.isFeatured).toBe(true);
    expect(other.isHidden).toBe(true);
  });

  it("un Quote sin dueño es una fila inválida", () => {
    expect(() => toQuotePageContext({ ...row, owner: null })).toThrow(
      "quote.owner",
    );
  });
});
