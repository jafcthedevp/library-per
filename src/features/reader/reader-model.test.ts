import { describe, expect, it } from "vitest";
import type { ChapterSummary } from "@/lib/domain/types";
import {
  QUOTE_MAX_LENGTH,
  adjacentChapters,
  chapterNavItems,
  isCutSelection,
  nextFontSize,
  normalizeSelection,
  parseChapterParam,
  quoteAnchors,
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

describe("isCutSelection", () => {
  it("reconoce lo que cortó normalizeSelection, también tras un espacio", () => {
    const cut = normalizeSelection("a".repeat(400));
    const cutAtSpace = normalizeSelection(
      `${"a".repeat(QUOTE_MAX_LENGTH - 2)} ${"b".repeat(100)}`,
    );
    expect(cut !== null && isCutSelection(cut)).toBe(true);
    expect(cutAtSpace !== null && isCutSelection(cutAtSpace)).toBe(true);
  });

  it("una frase corta que termina en puntos suspensivos no está cortada", () => {
    expect(isCutSelection("No sé…")).toBe(false);
    expect(isCutSelection("a".repeat(QUOTE_MAX_LENGTH))).toBe(false);
  });
});

describe("nextFontSize", () => {
  it("recorre los tamaños en ciclo", () => {
    expect(nextFontSize("normal")).toBe("grande");
    expect(nextFontSize("grande")).toBe("muy-grande");
    expect(nextFontSize("muy-grande")).toBe("normal");
  });
});

describe("quoteAnchors", () => {
  const blocks = [
    { kind: "heading", text: "Era muy tarde" },
    { kind: "paragraph", text: "Era **muy** tarde y nadie llamó." },
    { kind: "scene-break" },
    { kind: "verse", lines: ["Primer verso,", "segundo verso."] },
    { kind: "paragraph", text: "Y otra vez era muy tarde." },
  ] as const;

  it("ancla cada Quote en el primer párrafo que lo contiene, sin contar títulos", () => {
    const anchors = quoteAnchors(
      blocks,
      [
        { id: "q1", text: "Era muy tarde" },
        { id: "q2", text: "nadie llamó" },
        { id: "q3", text: "verso,\nsegundo" },
      ],
      true,
    );
    expect([...anchors]).toEqual([
      [1, ["q1", "q2"]],
      [3, ["q3"]],
    ]);
  });

  it("encuentra una estrofa citada desde la pantalla, con espacios entre versos", () => {
    const anchors = quoteAnchors(
      blocks,
      [{ id: "q1", text: "Primer verso, segundo verso." }],
      true,
    );
    expect([...anchors]).toEqual([[3, ["q1"]]]);
  });

  it("en un clásico compara con los asteriscos tal cual", () => {
    const anchors = quoteAnchors(
      [{ kind: "paragraph", text: "La señora de*** llegó." }],
      [
        { id: "q1", text: "La señora de*** llegó." },
        { id: "q2", text: "La señora de llegó." },
      ],
      false,
    );
    expect([...anchors]).toEqual([[0, ["q1"]]]);
  });

  it("un Quote que no está en el texto no se ancla", () => {
    expect(
      quoteAnchors(blocks, [{ id: "q1", text: "No está" }], true).size,
    ).toBe(0);
  });
});
