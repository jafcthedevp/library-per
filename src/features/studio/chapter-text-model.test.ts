import { describe, expect, it } from "vitest";

import {
  CHAPTER_TEXT_MAX_LENGTH,
  SCENE_BREAK_LINE,
  blocksToText,
  hasFormattingMarks,
  textToBlocks,
  validateChapterText,
  validateChapterTitle,
} from "@/features/studio/chapter-text-model";
import type { ChapterBlock } from "@/lib/domain/types";

describe("textToBlocks", () => {
  it("cada línea no vacía es un párrafo, sin espacios en los extremos", () => {
    expect(textToBlocks("  Primera línea.  \nSegunda línea.")).toEqual([
      { kind: "paragraph", text: "Primera línea." },
      { kind: "paragraph", text: "Segunda línea." },
    ]);
  });

  it("ignora las líneas en blanco y acepta saltos de Windows y de Mac antiguo", () => {
    expect(textToBlocks("Uno\r\n\r\n\r\nDos\rTres\n\n")).toEqual([
      { kind: "paragraph", text: "Uno" },
      { kind: "paragraph", text: "Dos" },
      { kind: "paragraph", text: "Tres" },
    ]);
  });

  it("conserva la raya de diálogo y los espacios de dentro del párrafo", () => {
    expect(textToBlocks("— ¿Vienes?  —preguntó.")).toEqual([
      { kind: "paragraph", text: "— ¿Vienes?  —preguntó." },
    ]);
  });

  it.each(["* * *", "***", "---", "___", "- - - -", "*  *  *"])(
    "reconoce %j como separador de escena",
    (separator) => {
      expect(textToBlocks(`Antes.\n${separator}\nDespués.`)).toEqual([
        { kind: "paragraph", text: "Antes." },
        { kind: "scene-break" },
        { kind: "paragraph", text: "Después." },
      ]);
    },
  );

  it("no confunde con un separador una línea con texto o con menos de tres signos", () => {
    expect(textToBlocks("**\n* * * fin\n-*-")).toEqual([
      { kind: "paragraph", text: "**" },
      { kind: "paragraph", text: "* * * fin" },
      { kind: "paragraph", text: "-*-" },
    ]);
  });

  it("descarta separadores al principio, al final o repetidos", () => {
    expect(textToBlocks("***\nUno\n***\n---\nDos\n***")).toEqual([
      { kind: "paragraph", text: "Uno" },
      { kind: "scene-break" },
      { kind: "paragraph", text: "Dos" },
    ]);
  });

  it("un texto vacío o en blanco no tiene bloques", () => {
    expect(textToBlocks("")).toEqual([]);
    expect(textToBlocks(" \n\t\n")).toEqual([]);
  });
});

describe("blocksToText", () => {
  it("separa los párrafos con una línea en blanco y escribe los separadores", () => {
    expect(
      blocksToText([
        { kind: "paragraph", text: "Uno" },
        { kind: "scene-break" },
        { kind: "paragraph", text: "Dos" },
      ]),
    ).toBe(`Uno\n\n${SCENE_BREAK_LINE}\n\nDos`);
  });

  it("vuelve a dar los mismos bloques (ida y vuelta)", () => {
    const blocks: ChapterBlock[] = [
      { kind: "paragraph", text: "— Hola —dijo." },
      { kind: "scene-break" },
      { kind: "paragraph", text: "Al día siguiente." },
    ];
    const text = blocksToText(blocks);

    expect(text).not.toBeNull();
    expect(textToBlocks(text ?? "")).toEqual(blocks);
  });

  it("un capítulo sin bloques es un texto vacío", () => {
    expect(blocksToText([])).toBe("");
  });

  it.each<[string, ChapterBlock]>([
    ["un título de sección", { kind: "heading", text: "II" }],
    ["una estrofa", { kind: "verse", lines: ["uno", "dos"] }],
    ["un Quote", { kind: "quote", quoteId: "q", text: "Frase" }],
    ["un párrafo con saltos de línea", { kind: "paragraph", text: "a\nb" }],
    ["un párrafo que parece un separador", { kind: "paragraph", text: "***" }],
  ])("no puede representar %s sin perder datos", (_, block) => {
    expect(
      blocksToText([{ kind: "paragraph", text: "Texto" }, block]),
    ).toBeNull();
  });
});

describe("hasFormattingMarks", () => {
  it.each([
    "Esto es **importante**.",
    "Una palabra en *cursiva*.",
    "Otra en _cursiva_, con coma.",
    "Doble __subrayado__",
    "# Capítulo uno",
    "### Escena",
  ])("detecta marcas en %j", (text) => {
    expect(hasFormattingMarks(text)).toBe(true);
  });

  it.each([
    "Un texto normal, con — rayas — y signos ¿? ¡!",
    "* * *",
    "***",
    "Tres * sueltos * aquí? no: 5 * 3",
    "#hashtag sin espacio",
    "snake_case_dentro",
  ])("no avisa por %j", (text) => {
    expect(hasFormattingMarks(text)).toBe(false);
  });

  it("revisa cada línea del texto", () => {
    expect(hasFormattingMarks("Primera línea.\n\n## Segunda")).toBe(true);
  });
});

describe("validateChapterTitle", () => {
  it("normaliza los espacios", () => {
    expect(validateChapterTitle("  El   regreso \n")).toEqual({
      ok: true,
      title: "El regreso",
    });
  });

  it("exige un título", () => {
    expect(validateChapterTitle("   ")).toEqual({
      ok: false,
      error: "Escribe un título.",
    });
  });

  it("admite hasta 200 caracteres contados como la base", () => {
    expect(validateChapterTitle("😀".repeat(200)).ok).toBe(true);
    expect(validateChapterTitle("a".repeat(201))).toEqual({
      ok: false,
      error: "El título admite 200 caracteres (tienes 201).",
    });
  });
});

describe("validateChapterText", () => {
  it("devuelve los bloques del texto", () => {
    expect(validateChapterText("Uno\n***\nDos")).toEqual({
      ok: true,
      blocks: [
        { kind: "paragraph", text: "Uno" },
        { kind: "scene-break" },
        { kind: "paragraph", text: "Dos" },
      ],
    });
  });

  it("acepta un texto vacío (un borrador recién creado)", () => {
    expect(validateChapterText("")).toEqual({ ok: true, blocks: [] });
  });

  it("rechaza un texto de más de 200 000 caracteres", () => {
    expect(validateChapterText("a".repeat(CHAPTER_TEXT_MAX_LENGTH)).ok).toBe(
      true,
    );
    expect(
      validateChapterText("a".repeat(CHAPTER_TEXT_MAX_LENGTH + 1)),
    ).toEqual({
      ok: false,
      error: "El texto admite 200,000 caracteres (tienes 200,001).",
    });
  });
});
