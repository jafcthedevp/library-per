import { describe, expect, it } from "vitest";
import {
  blockText,
  bookReadingMinutes,
  classicSourceRevisionUrl,
  countWords,
  estimateReadingMinutes,
  formatDate,
  formatOrdinal,
  formatDateTime,
  formatShortDate,
  isQuotable,
  pluralize,
  publishedChapters,
  readingProgressPercent,
} from "@/lib/domain/books";
import type { Book, ChapterSummary } from "@/lib/domain/types";

function chapter(
  number: number,
  status: ChapterSummary["status"],
  wordCount = 0,
): ChapterSummary {
  return { number, title: `Cap ${number}`, status, wordCount };
}

const book: Book = {
  id: "b",
  slug: "b",
  shelf: "mine",
  number: 1,
  title: "T",
  hook: "H",
  synopsis: "S",
  category: "Romance",
  coverColor: "#000000",
  status: "en-curso",
  updatedAt: "2026-12-10",
  chapters: [
    chapter(3, "publicado", 1500),
    chapter(1, "publicado", 900),
    chapter(2, "borrador", 4000),
  ],
};

describe("formatOrdinal", () => {
  it("rellena con cero a la izquierda", () => {
    expect(formatOrdinal(1)).toBe("01");
    expect(formatOrdinal(12)).toBe("12");
  });

  it("rechaza números que no son enteros no negativos", () => {
    expect(() => formatOrdinal(-1)).toThrow(RangeError);
    expect(() => formatOrdinal(1.5)).toThrow(RangeError);
  });
});

describe("publishedChapters", () => {
  it("excluye borradores y ordena por número", () => {
    expect(publishedChapters(book).map((c) => c.number)).toEqual([1, 3]);
  });
});

describe("blockText", () => {
  it("devuelve el texto de párrafos, secciones y Quotes", () => {
    expect(blockText({ kind: "paragraph", text: "Hola" })).toBe("Hola");
    expect(blockText({ kind: "heading", text: "II" })).toBe("II");
    expect(blockText({ kind: "quote", quoteId: "q", text: "Frase" })).toBe(
      "Frase",
    );
  });

  it("une los versos con saltos de línea", () => {
    expect(blockText({ kind: "verse", lines: ["uno", "dos"] })).toBe(
      "uno\ndos",
    );
  });

  it("un separador de escena no tiene texto", () => {
    expect(blockText({ kind: "scene-break" })).toBe("");
  });
});

describe("countWords", () => {
  it("cuenta palabras de todos los bloques ignorando espacios extra", () => {
    expect(
      countWords([
        { kind: "paragraph", text: "  una  dos\ntres " },
        { kind: "quote", quoteId: "q", text: "cuatro" },
        { kind: "verse", lines: ["cinco seis", "siete"] },
        { kind: "heading", text: "ocho" },
      ]),
    ).toBe(8);
  });

  it("devuelve 0 para bloques vacíos", () => {
    expect(countWords([{ kind: "paragraph", text: "   " }])).toBe(0);
  });

  // Igual que `private.count_words` (supabase/tests/0004_estudio.sql).
  it("el separador de escena no suma palabras", () => {
    expect(
      countWords([
        { kind: "paragraph", text: "Hola mundo" },
        { kind: "scene-break" },
      ]),
    ).toBe(2);
  });

  // Los mismos casos están en supabase/tests/0002_conteo_de_palabras.sql para
  // `private.count_words`: las dos reglas deben dar siempre el mismo número.
  it("separa también con espacios Unicode (no separable, ideográfico, BOM)", () => {
    expect(
      countWords([
        {
          kind: "paragraph",
          text: "uno\u00a0dos\u2003tres\u3000cuatro\ufeffcinco",
        },
      ]),
    ).toBe(5);
  });

  it("no separa con signos de puntuación ni con el espacio de ancho cero", () => {
    expect(countWords([{ kind: "paragraph", text: "¡Hola!—dijo él." }])).toBe(
      2,
    );
    expect(countWords([{ kind: "paragraph", text: "uno\u200bdos" }])).toBe(1);
  });
});

describe("bookReadingMinutes", () => {
  it("suma las palabras de los capítulos publicados, sin los borradores", () => {
    // 900 + 1500 = 2400 palabras → 12 minutos; el borrador (4000) no cuenta.
    expect(bookReadingMinutes(book)).toBe(12);
  });
});

describe("isQuotable", () => {
  it("acepta párrafos, versos y Quotes con texto", () => {
    expect(isQuotable({ kind: "paragraph", text: "Hola" })).toBe(true);
    expect(isQuotable({ kind: "verse", lines: ["uno"] })).toBe(true);
    expect(isQuotable({ kind: "quote", quoteId: "q", text: "Frase" })).toBe(
      true,
    );
  });

  it("descarta los títulos de sección, los separadores y los bloques vacíos", () => {
    expect(isQuotable({ kind: "heading", text: "II" })).toBe(false);
    expect(isQuotable({ kind: "scene-break" })).toBe(false);
    expect(isQuotable({ kind: "paragraph", text: "  " })).toBe(false);
  });
});

describe("estimateReadingMinutes", () => {
  it("usa 200 palabras por minuto y nunca baja de 1 si hay texto", () => {
    expect(estimateReadingMinutes(0)).toBe(0);
    expect(estimateReadingMinutes(10)).toBe(1);
    expect(estimateReadingMinutes(1000)).toBe(5);
  });

  it("rechaza valores inválidos", () => {
    expect(() => estimateReadingMinutes(-1)).toThrow(RangeError);
    expect(() => estimateReadingMinutes(Number.NaN)).toThrow(RangeError);
  });
});

describe("readingProgressPercent", () => {
  it("mide lo leído al empezar el capítulo", () => {
    expect(readingProgressPercent(1, 6)).toBe(0);
    expect(readingProgressPercent(4, 6)).toBe(50);
    expect(readingProgressPercent(6, 6)).toBe(83);
  });

  it("rechaza posiciones fuera del libro", () => {
    expect(() => readingProgressPercent(0, 6)).toThrow(RangeError);
    expect(() => readingProgressPercent(7, 6)).toThrow(RangeError);
    expect(() => readingProgressPercent(1, 0)).toThrow(RangeError);
  });
});

describe("formatDate", () => {
  it("formatea en español con la zona horaria de Lima", () => {
    expect(formatDate("2026-12-10T12:00:00Z")).toMatch(/10 dic\.? 2026/u);
  });

  it("una fecha sin hora conserva su día (no se corre al anterior)", () => {
    expect(formatDate("2026-12-10")).toMatch(/^10 dic\.? 2026$/u);
  });

  it("una fecha con hora se muestra en la hora de Lima", () => {
    // 03:00 UTC del 11 de diciembre son las 22:00 del 10 en Lima.
    expect(formatShortDate("2026-12-11T03:00:00Z")).toMatch(/^10 dic\.?$/u);
  });

  it("formatDateTime muestra día y hora de Lima en 24 horas", () => {
    expect(formatDateTime("2026-12-14T20:05:00Z")).toMatch(
      /^14 dic\.? 2026,? 15:05$/u,
    );
    expect(formatDateTime("2026-12-15T03:30:00Z")).toMatch(
      /^14 dic\.? 2026,? 22:30$/u,
    );
  });

  it("formatDateTime rechaza una fecha sin hora", () => {
    expect(() => formatDateTime("2026-12-14")).toThrow(RangeError);
  });

  it("rechaza fechas inválidas", () => {
    expect(() => formatDate("no-es-fecha")).toThrow(RangeError);
  });
});

describe("pluralize", () => {
  it("elige singular o plural según la cantidad", () => {
    expect(pluralize(1, "capítulo", "capítulos")).toBe("1 capítulo");
    expect(pluralize(0, "capítulo", "capítulos")).toBe("0 capítulos");
    expect(pluralize(5, "capítulo", "capítulos")).toBe("5 capítulos");
  });
});

describe("classicSourceRevisionUrl", () => {
  it("enlaza a la revisión importada de la página", () => {
    expect(
      classicSourceRevisionUrl({
        url: "https://es.wikisource.org/wiki/Tradiciones_peruanas_-_Primera_serie",
        revision: 1344754,
      }),
    ).toBe(
      "https://es.wikisource.org/w/index.php?title=Tradiciones_peruanas_-_Primera_serie&oldid=1344754",
    );
  });

  it("conserva los títulos con caracteres especiales", () => {
    const url = classicSourceRevisionUrl({
      url: "https://es.wikisource.org/wiki/Simb%C3%B3licas_(1911)",
      revision: 7,
    });
    expect(new URL(url).searchParams.get("title")).toBe("Simbólicas_(1911)");
    expect(new URL(url).searchParams.get("oldid")).toBe("7");
  });

  it("rechaza fuentes que no son una página de Wikisource o revisiones inválidas", () => {
    expect(() =>
      classicSourceRevisionUrl({
        url: "https://es.wikisource.org/",
        revision: 1,
      }),
    ).toThrow(RangeError);
    expect(() =>
      classicSourceRevisionUrl({
        url: "http://es.wikisource.org/wiki/Obra",
        revision: 1,
      }),
    ).toThrow(RangeError);
    expect(() =>
      classicSourceRevisionUrl({
        url: "https://es.wikisource.org/wiki/Obra",
        revision: 0,
      }),
    ).toThrow(RangeError);
  });
});
