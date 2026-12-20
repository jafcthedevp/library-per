import { describe, expect, it } from "vitest";

import {
  CHAPTER_TEXT_MAX_LENGTH,
  SCENE_BREAK_LINE,
  blocksToText,
  hasFormattingMarks,
  insertDialogueDash,
  toggleInlineMark,
  insertSceneBreak,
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
    "Esto es **importante**.",
    "Una palabra en *cursiva*.",
    "Un *asterisco sin pareja",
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

describe("insertDialogueDash", () => {
  it("en un texto vacío pone la raya y deja el cursor detrás", () => {
    expect(insertDialogueDash("", 0)).toEqual({ text: "— ", cursor: 2 });
  });

  it("la pone al inicio de la línea del cursor, aunque esté a mitad de línea", () => {
    const text = "Primera.\n\nHola —dijo.";
    const cursor = text.indexOf("—");
    expect(insertDialogueDash(text, cursor)).toEqual({
      text: "Primera.\n\n— Hola —dijo.",
      cursor: cursor + 2,
    });
  });

  it("no la repite si la línea ya empieza con ella", () => {
    expect(insertDialogueDash("— Hola", 0)).toEqual({
      text: "— Hola",
      cursor: 2,
    });
    expect(insertDialogueDash("— Hola", 5)).toEqual({
      text: "— Hola",
      cursor: 5,
    });
  });

  it("al final de una línea con salto, la pone en la línea siguiente vacía", () => {
    expect(insertDialogueDash("Uno\n", 4)).toEqual({
      text: "Uno\n— ",
      cursor: 6,
    });
  });
});

describe("insertSceneBreak", () => {
  it("en un texto vacío deja el separador y el cursor tras una línea en blanco", () => {
    expect(insertSceneBreak("", 0)).toEqual({
      text: `${SCENE_BREAK_LINE}\n\n`,
      cursor: SCENE_BREAK_LINE.length + 2,
    });
  });

  it("al final de un párrafo lo separa con líneas en blanco", () => {
    const result = insertSceneBreak("Fin de la escena.", 17);
    expect(result.text).toBe(`Fin de la escena.\n\n${SCENE_BREAK_LINE}\n\n`);
    expect(result.cursor).toBe(result.text.length);
  });

  it("a mitad de un párrafo lo parte en dos sin dejar espacios sueltos", () => {
    const text = "Antes. Después.";
    const result = insertSceneBreak(text, text.indexOf(" Después"));
    expect(result.text).toBe(`Antes.\n\n${SCENE_BREAK_LINE}\n\nDespués.`);
    expect(result.text.slice(result.cursor)).toBe("Después.");
    expect(textToBlocks(result.text)).toEqual([
      { kind: "paragraph", text: "Antes." },
      { kind: "scene-break" },
      { kind: "paragraph", text: "Después." },
    ]);
  });

  it("no añade líneas en blanco que ya existen", () => {
    const text = "Uno.\n\nDos.";
    const result = insertSceneBreak(text, 6);
    expect(result.text).toBe(`Uno.\n\n${SCENE_BREAK_LINE}\n\nDos.`);
  });
});

describe("toggleInlineMark", () => {
  /** Aplica la marca a lo que va entre corchetes y devuelve el texto con la selección. */
  function toggle(marked: string, mark: "**" | "*"): string {
    const start = marked.indexOf("[");
    const end = marked.indexOf("]") - 1;
    const text = marked.replace("[", "").replace("]", "");
    const edit = toggleInlineMark(text, start, end, mark);
    return (
      edit.text.slice(0, edit.selectionStart) +
      "[" +
      edit.text.slice(edit.selectionStart, edit.selectionEnd) +
      "]" +
      edit.text.slice(edit.selectionEnd)
    );
  }

  it("rodea la selección con la marca y la deja seleccionada", () => {
    expect(toggle("Era [muy] tarde", "**")).toBe("Era **[muy]** tarde");
    expect(toggle("Era [muy] tarde", "*")).toBe("Era *[muy]* tarde");
  });

  it("no toma los espacios de los extremos", () => {
    expect(toggle("Era[ muy ]tarde", "**")).toBe("Era **[muy]** tarde");
  });

  it("quita la marca si ya está, la seleccione o no con sus asteriscos", () => {
    expect(toggle("Era **[muy]** tarde", "**")).toBe("Era [muy] tarde");
    expect(toggle("Era [**muy**] tarde", "**")).toBe("Era [muy] tarde");
    expect(toggle("Era *[muy]* tarde", "*")).toBe("Era [muy] tarde");
  });

  it("combina negrita y cursiva y quita solo la pedida", () => {
    expect(toggle("Era **[muy]** tarde", "*")).toBe("Era ***[muy]*** tarde");
    expect(toggle("Era *[muy]* tarde", "**")).toBe("Era ***[muy]*** tarde");
    expect(toggle("Era ***[muy]*** tarde", "**")).toBe("Era *[muy]* tarde");
    expect(toggle("Era ***[muy]*** tarde", "*")).toBe("Era **[muy]** tarde");
  });

  it("aplica la marca línea por línea, sin cruzar párrafos", () => {
    expect(toggle("[Uno.\n\nDos.]", "**")).toBe("**[Uno.**\n\n**Dos.]**");
  });

  it("si una línea ya la tiene y otra no, la añade solo donde falta", () => {
    expect(toggle("[**Uno.**\nDos.]", "**")).toBe("**[Uno.**\n**Dos.]**");
  });

  it("si todas las líneas la tienen, la quita de todas", () => {
    expect(toggle("[**Uno.**\n**Dos.**]", "**")).toBe("[Uno.\nDos.]");
  });

  it("sin selección inserta la pareja y deja el cursor en medio", () => {
    expect(toggle("Era [] tarde", "**")).toBe("Era **[]** tarde");
    expect(toggle("Era [] tarde", "*")).toBe("Era *[]* tarde");
  });

  it("una selección de solo espacios no cambia nada", () => {
    expect(toggle("Era[   ]tarde", "**")).toBe("Era[   ]tarde");
  });

  it("acepta la selección hecha de derecha a izquierda", () => {
    expect(toggleInlineMark("Era muy tarde", 7, 4, "**")).toEqual({
      text: "Era **muy** tarde",
      selectionStart: 6,
      selectionEnd: 9,
    });
  });
});
