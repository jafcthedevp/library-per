import { describe, expect, it } from "vitest";
import {
  chapterHeaderStatus,
  chapterStatusLabel,
  defaultStudioChapter,
  ownBookDetails,
  studioEntry,
} from "@/features/studio/studio-model";
import { chapterSummary, ownBook } from "@/test/builders";

describe("defaultStudioChapter", () => {
  it("abre el primer borrador por número, aunque la lista venga desordenada", () => {
    const book = ownBook(1, {
      chapters: [
        chapterSummary(4, { status: "borrador" }),
        chapterSummary(1),
        chapterSummary(3, { status: "borrador" }),
        chapterSummary(2),
      ],
    });

    expect(defaultStudioChapter(book)?.number).toBe(3);
  });

  it("sin borradores, abre el último capítulo", () => {
    const book = ownBook(1, {
      chapters: [chapterSummary(2), chapterSummary(5), chapterSummary(1)],
    });

    expect(defaultStudioChapter(book)?.number).toBe(5);
  });

  it("si todo son borradores (nada publicado aún), abre el primero", () => {
    const book = ownBook(1, {
      chapters: [
        chapterSummary(2, { status: "borrador" }),
        chapterSummary(1, { status: "borrador" }),
      ],
    });

    expect(defaultStudioChapter(book)?.number).toBe(1);
  });

  it("sin capítulos, devuelve null", () => {
    expect(defaultStudioChapter(ownBook(1, { chapters: [] }))).toBeNull();
  });

  it("no reordena la lista del libro", () => {
    const chapters = [chapterSummary(2), chapterSummary(1)];
    defaultStudioChapter(ownBook(1, { chapters }));

    expect(chapters.map((c) => c.number)).toEqual([2, 1]);
  });
});

describe("chapterStatusLabel", () => {
  it("nombra cada estado como se muestra en el Estudio", () => {
    expect(chapterStatusLabel).toEqual({
      publicado: "Publicado",
      borrador: "Borrador",
    });
  });
});

describe("studioEntry", () => {
  it("sin libros propios abre el estado vacío", () => {
    expect(studioEntry([])).toEqual({ kind: "empty" });
  });

  it("abre el capítulo por defecto del primer libro", () => {
    const books = [
      ownBook(1, { chapters: [chapterSummary(1), chapterSummary(2)] }),
      ownBook(2),
    ];
    expect(studioEntry(books)).toEqual({
      kind: "chapter",
      slug: "libro-1",
      chapterNumber: 2,
    });
  });

  it("salta los libros sin capítulos", () => {
    const books = [
      ownBook(1, { chapters: [] }),
      ownBook(2, { chapters: [chapterSummary(1, { status: "borrador" })] }),
    ];
    expect(studioEntry(books)).toEqual({
      kind: "chapter",
      slug: "libro-2",
      chapterNumber: 1,
    });
  });

  it("si ningún libro tiene capítulos, abre el estado vacío", () => {
    expect(studioEntry([ownBook(1, { chapters: [] })])).toEqual({
      kind: "empty",
    });
  });
});

describe("ownBookDetails", () => {
  it("muestra el número y la categoría de un libro con algo publicado", () => {
    const book = ownBook(2, {
      category: "Historias",
      chapters: [chapterSummary(1), chapterSummary(2, { status: "borrador" })],
    });
    expect(ownBookDetails(book)).toBe("Libro 02 · Historias");
  });

  it("marca 'Sin publicar' mientras no se vea en la galería", () => {
    const book = ownBook(1, {
      category: "Romance",
      chapters: [chapterSummary(1, { status: "borrador" })],
    });
    expect(ownBookDetails(book)).toBe("Libro 01 · Romance · Sin publicar");
    expect(
      ownBookDetails(ownBook(1, { category: "Romance", chapters: [] })),
    ).toBe("Libro 01 · Romance · Sin publicar");
  });
});

describe("chapterHeaderStatus", () => {
  it("un borrador es Borrador, tenga o no cambios", () => {
    expect(chapterHeaderStatus("borrador", false)).toBe("Borrador");
    expect(chapterHeaderStatus("borrador", true)).toBe("Borrador");
  });

  it("un publicado sin cambios es Publicado", () => {
    expect(chapterHeaderStatus("publicado", false)).toBe("Publicado");
  });

  it("un publicado con cambios lo dice", () => {
    expect(chapterHeaderStatus("publicado", true)).toBe(
      "Publicado · cambios sin publicar",
    );
  });
});
