/**
 * El texto del editor del Estudio y los bloques que guarda la base (spec 0004, "¿Cómo se
 * guarda el texto?"). El editor es un campo de texto simple: cada línea no vacía es un
 * párrafo y una línea con un separador habitual (`* * *`, `***`, `---`, `___`) es un
 * separador de escena.
 */
import type { ChapterBlock } from "@/lib/domain/types";
import { characterCount } from "@/lib/domain/text";

/** Lo que el editor escribe para un separador de escena (y lo que inserta su botón). */
export const SCENE_BREAK_LINE = "* * *";

export const CHAPTER_TITLE_MAX_LENGTH = 200;
export const CHAPTER_TEXT_MAX_LENGTH = 200_000;

/** Tres o más asteriscos, guiones o guiones bajos, con espacios opcionales entre ellos. */
const SCENE_BREAK = /^(?:\*[ \t]*){3,}$|^(?:-[ \t]*){3,}$|^(?:_[ \t]*){3,}$/u;

const LINE_BREAK = /\r\n|\r|\n/u;

/** Los bloques que el editor sabe escribir. */
export type EditableBlock = Extract<
  ChapterBlock,
  { kind: "paragraph" } | { kind: "scene-break" }
>;

/**
 * Pasa el texto del editor a bloques. Ignora las líneas en blanco y recorta los espacios
 * de los extremos de cada párrafo. Un separador al principio, al final o repetido no
 * separa nada, así que se descarta.
 */
export function textToBlocks(text: string): EditableBlock[] {
  const blocks: EditableBlock[] = [];
  for (const rawLine of text.split(LINE_BREAK)) {
    const line = rawLine.trim();
    if (line === "") continue;
    if (SCENE_BREAK.test(line)) {
      const previous = blocks.at(-1);
      if (previous !== undefined && previous.kind !== "scene-break") {
        blocks.push({ kind: "scene-break" });
      }
      continue;
    }
    blocks.push({ kind: "paragraph", text: line });
  }
  if (blocks.at(-1)?.kind === "scene-break") blocks.pop();
  return blocks;
}

/**
 * Pasa los bloques al texto del editor, con una línea en blanco entre párrafos para que
 * se lea mejor. `null` si el capítulo tiene algo que el editor no puede representar sin
 * perder datos (títulos, estrofas, Quotes, párrafos con saltos de línea o un párrafo que
 * al volver a leerse sería un separador): ese capítulo no se edita en el Estudio.
 */
export function blocksToText(blocks: readonly ChapterBlock[]): string | null {
  const lines: string[] = [];
  for (const block of blocks) {
    switch (block.kind) {
      case "scene-break":
        lines.push(SCENE_BREAK_LINE);
        break;
      case "paragraph": {
        const text = block.text.trim();
        if (LINE_BREAK.test(text) || SCENE_BREAK.test(text)) return null;
        lines.push(text);
        break;
      }
      case "heading":
      case "verse":
      case "quote":
        return null;
    }
  }
  return lines.join("\n\n");
}

/** Negrita, cursiva o títulos de Markdown, como los que trae un texto pegado. */
const FORMATTING_MARKS = [
  /\*\*|__/u,
  /(?:^|\s)\*[^\s*][^*]*\*(?=$|[\s.,;:!?)])/u,
  /(?:^|\s)_[^\s_][^_]*_(?=$|[\s.,;:!?)])/u,
  /^#{1,6}\s/u,
] as const;

/**
 * ¿Quedan marcas de formato que el lector mostraría tal cual? El editor solo avisa; no
 * cambia el texto. Las líneas que son un separador de escena no cuentan.
 */
export function hasFormattingMarks(text: string): boolean {
  return text
    .split(LINE_BREAK)
    .map((line) => line.trim())
    .filter((line) => line !== "" && !SCENE_BREAK.test(line))
    .some((line) => FORMATTING_MARKS.some((mark) => mark.test(line)));
}

export type ChapterTitleValidation =
  { ok: true; title: string } | { ok: false; error: string };

/** Título del capítulo: espacios normalizados y de 1 a 200 caracteres (como la base). */
export function validateChapterTitle(raw: string): ChapterTitleValidation {
  const title = raw.replace(/\s+/gu, " ").trim();
  const length = characterCount(title);
  if (length === 0) return { ok: false, error: "Escribe un título." };
  if (length > CHAPTER_TITLE_MAX_LENGTH) {
    return {
      ok: false,
      error: `El título admite ${CHAPTER_TITLE_MAX_LENGTH} caracteres (tienes ${length}).`,
    };
  }
  return { ok: true, title };
}

export type ChapterTextValidation =
  { ok: true; blocks: EditableBlock[] } | { ok: false; error: string };

/** Texto del capítulo: hasta 200 000 caracteres. Puede estar vacío (un borrador nuevo). */
export function validateChapterText(raw: string): ChapterTextValidation {
  const length = characterCount(raw);
  if (length > CHAPTER_TEXT_MAX_LENGTH) {
    return {
      ok: false,
      error: `El texto admite ${CHAPTER_TEXT_MAX_LENGTH.toLocaleString("es-PE")} caracteres (tienes ${length.toLocaleString("es-PE")}).`,
    };
  }
  return { ok: true, blocks: textToBlocks(raw) };
}

/** Texto del editor tras una inserción y dónde queda el cursor. */
export interface TextEdit {
  text: string;
  cursor: number;
}

/** Lo que "Diálogo" pone al inicio de la línea: raya y espacio. */
export const DIALOGUE_DASH = "— ";

/**
 * "Diálogo": pone la raya al inicio de la línea donde está el cursor y lo deja después
 * de ella. Si la línea ya empieza con la raya, no la repite.
 */
export function insertDialogueDash(text: string, cursor: number): TextEdit {
  const lineStart = text.lastIndexOf("\n", cursor - 1) + 1;
  if (text.startsWith(DIALOGUE_DASH, lineStart)) {
    return {
      text,
      cursor: Math.max(cursor, lineStart + DIALOGUE_DASH.length),
    };
  }
  return {
    text: text.slice(0, lineStart) + DIALOGUE_DASH + text.slice(lineStart),
    cursor: cursor + DIALOGUE_DASH.length,
  };
}

/** Saltos que faltan para que haya una línea en blanco entre `text` y lo que sigue. */
function blankLineAfter(text: string): string {
  if (text === "" || text.endsWith("\n\n")) return "";
  return text.endsWith("\n") ? "\n" : "\n\n";
}

/** Saltos que faltan para que haya una línea en blanco entre lo anterior y `text`. */
function blankLineBefore(text: string): string {
  if (text.startsWith("\n\n")) return "";
  return text.startsWith("\n") ? "\n" : "\n\n";
}

/**
 * "Separador de escena": inserta una línea `* * *` en el cursor, separada por líneas en
 * blanco (si el cursor está a mitad de un párrafo, lo parte en dos), y deja el cursor en
 * la línea siguiente.
 */
export function insertSceneBreak(text: string, cursor: number): TextEdit {
  const before = text.slice(0, cursor).replace(/[ \t]+$/u, "");
  const after = text.slice(cursor).replace(/^[ \t]+/u, "");
  const head =
    before + blankLineAfter(before) + SCENE_BREAK_LINE + blankLineBefore(after);
  return { text: head + after, cursor: head.length };
}
