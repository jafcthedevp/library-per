import { describe, expect, it } from "vitest";
import type { ChapterSummary } from "@/lib/domain/types";
import {
  QUOTE_MAX_LENGTH,
  adjacentChapters,
  chapterNavItems,
  nextFontSize,
  normalizeSelection,
  parseChapterParam,
} from "@/features/reader/reader-model";

const chapters: ChapterSummary[] = [1, 2, 3].map((number) => ({
  number,
  title: `Cap ${number}`,
  status: "publicado",
  wordCount: 100,
}));

describe("parseChapterParam", () => {
  it("acepta enteros positivos", () => {
    expect(parseChapterParam("1")).toBe(1);
    expect(parseChapterParam("42")).toBe(42);
  });

  it.each(["0", "-1", "1.5", "abc", "", "01", "1e3", " 2", "99999"])(
    "rechaza %j",
    (raw) => {
      expect(parseChapterParam(raw)).toBeNull();
    },
  );
});

describe("chapterNavItems", () => {
  it("marca leídos, actual y pendientes", () => {
    expect(chapterNavItems(chapters, 2).map((item) => item.mark)).toEqual([
      "read",
      "current",
      "pending",
    ]);
  });
});

describe("adjacentChapters", () => {
  it("encuentra anterior y siguiente", () => {
    const { previous, next } = adjacentChapters(chapters, 2);
    expect(previous?.number).toBe(1);
    expect(next?.number).toBe(3);
  });

  it("no hay anterior en el primero ni siguiente en el último", () => {
    expect(adjacentChapters(chapters, 1).previous).toBeNull();
    expect(adjacentChapters(chapters, 3).next).toBeNull();
  });

  it("devuelve null en ambos si el capítulo no está en la lista", () => {
    expect(adjacentChapters(chapters, 9)).toEqual({
      previous: null,
      next: null,
    });
  });
});

describe("normalizeSelection", () => {
  it("colapsa espacios y recorta", () => {
    expect(normalizeSelection("  hola \n  mundo ")).toBe("hola mundo");
  });

  it("devuelve null si no hay texto", () => {
    expect(normalizeSelection(" \n\t ")).toBeNull();
  });

  it("corta en el máximo de una cita y lo indica con puntos suspensivos", () => {
    const result = normalizeSelection("a".repeat(QUOTE_MAX_LENGTH + 50));
    expect(result).toHaveLength(QUOTE_MAX_LENGTH);
    expect(result?.endsWith("…")).toBe(true);
  });
});

describe("nextFontSize", () => {
  it("recorre los tamaños en ciclo", () => {
    expect(nextFontSize("normal")).toBe("grande");
    expect(nextFontSize("grande")).toBe("muy-grande");
    expect(nextFontSize("muy-grande")).toBe("normal");
  });
});
