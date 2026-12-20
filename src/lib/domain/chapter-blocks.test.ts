import { describe, expect, it } from "vitest";

import {
  ChapterBlocksError,
  parseChapterBlocks,
} from "@/lib/domain/chapter-blocks";

describe("parseChapterBlocks", () => {
  it("acepta párrafos, secciones, versos y Quotes", () => {
    const blocks = [
      { kind: "heading", text: "II" },
      { kind: "paragraph", text: "Había una vez." },
      {
        kind: "verse",
        lines: ["Hay golpes en la vida,", "tan fuertes… ¡Yo no sé!"],
      },
      { kind: "quote", quoteId: "q-1", text: "Una frase." },
    ];
    expect(parseChapterBlocks(blocks)).toEqual(blocks);
  });

  it("rechaza una sección sin texto", () => {
    expect(() => parseChapterBlocks([{ kind: "heading", text: " " }])).toThrow(
      new ChapterBlocksError("blocks[0].text", "se esperaba un texto no vacío"),
    );
  });

  it("acepta el separador de escena y descarta lo que traiga de más", () => {
    expect(
      parseChapterBlocks([{ kind: "scene-break", text: "* * *" }]),
    ).toEqual([{ kind: "scene-break" }]);
  });

  it("acepta una lista vacía", () => {
    expect(parseChapterBlocks([])).toEqual([]);
  });

  it("descarta propiedades que el dominio no conoce", () => {
    expect(
      parseChapterBlocks([{ kind: "paragraph", text: "Hola", extra: 1 }]),
    ).toEqual([{ kind: "paragraph", text: "Hola" }]);
  });

  it("rechaza algo que no es una lista", () => {
    expect(() => parseChapterBlocks({ kind: "paragraph" })).toThrow(
      ChapterBlocksError,
    );
  });

  it("rechaza un tipo de bloque desconocido indicando dónde", () => {
    expect(() =>
      parseChapterBlocks([
        { kind: "paragraph", text: "a" },
        { kind: "imagen" },
      ]),
    ).toThrow('blocks[1].kind: tipo de bloque desconocido: "imagen"');
  });

  it("rechaza textos vacíos o en blanco", () => {
    expect(() =>
      parseChapterBlocks([{ kind: "paragraph", text: "   " }]),
    ).toThrow("blocks[0].text");
  });

  it("rechaza estrofas sin versos o con versos vacíos", () => {
    expect(() => parseChapterBlocks([{ kind: "verse", lines: [] }])).toThrow(
      "blocks[0].lines",
    );
    expect(() =>
      parseChapterBlocks([{ kind: "verse", lines: ["uno", ""] }]),
    ).toThrow("blocks[0].lines[1]");
  });

  it("rechaza un Quote sin identificador", () => {
    expect(() =>
      parseChapterBlocks([{ kind: "quote", text: "Frase" }]),
    ).toThrow("blocks[0].quoteId");
  });
});
