import { describe, expect, it } from "vitest";
import {
  chapterStatusLabel,
  defaultStudioChapter,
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
