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

/**
 * Marcas de Markdown que el lector no interpreta, como las que trae un texto pegado:
 * negrita o cursiva con guiones bajos y títulos. La negrita y la cursiva con asteriscos
 * sí se muestran (`parseInlineMarks`).
 */
const FORMATTING_MARKS = [
  /__/u,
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

/** Marca de "Negrita" (`**`) o de "Cursiva" (`*`). */
export type InlineMark = "**" | "*";

/** Texto del editor tras aplicar un formato y la selección que queda. */
export interface SelectionEdit {
  text: string;
  selectionStart: number;
  selectionEnd: number;
}

/** Un tramo seleccionado sin espacios ni asteriscos en los extremos. */
interface MarkedSpan {
  start: number;
  end: number;
  /** Asteriscos que lo rodean por ambos lados (0 a 3): sus marcas actuales. */
  stars: number;
}

const MAX_MARK_STARS = 3;
const BLANK = /\s/u;

function countStars(text: string, from: number, step: 1 | -1): number {
  let count = 0;
  let index = step === 1 ? from : from - 1;
  while (text[index] === "*") {
    count += 1;
    index += step;
  }
  return count;
}

function markedSpan(text: string, from: number, to: number): MarkedSpan | null {
  let start = from;
  let end = to;
  while (start < end && BLANK.test(text.charAt(start))) start += 1;
  while (end > start && BLANK.test(text.charAt(end - 1))) end -= 1;
  while (start < end && text[start] === "*") start += 1;
  while (end > start && text[end - 1] === "*") end -= 1;
  if (start === end) return null;
  const stars = Math.min(
    countStars(text, start, -1),
    countStars(text, end, 1),
    MAX_MARK_STARS,
  );
  return { start, end, stars };
}

/** Los tramos de cada línea de la selección: una marca no cruza de un párrafo a otro. */
function markedSpans(text: string, from: number, to: number): MarkedSpan[] {
  const spans: MarkedSpan[] = [];
  let lineStart = from;
  for (;;) {
    const lineBreak = text.indexOf("\n", lineStart);
    const lineEnd = lineBreak === -1 || lineBreak > to ? to : lineBreak;
    const span = markedSpan(text, lineStart, lineEnd);
    if (span !== null) spans.push(span);
    if (lineEnd === to) return spans;
    lineStart = lineEnd + 1;
  }
}

function hasMark(stars: number, mark: InlineMark): boolean {
  return mark === "**" ? stars >= 2 : stars % 2 === 1;
}

/**
 * "Negrita" y "Cursiva": rodean la selección con la marca, sin tomar los espacios de los
 * extremos y línea por línea. Si toda la selección ya la tiene, la quitan. Sin selección,
 * insertan la pareja y dejan el cursor en medio. Lo seleccionado sigue seleccionado.
 */
export function toggleInlineMark(
  text: string,
  selectionStart: number,
  selectionEnd: number,
  mark: InlineMark,
): SelectionEdit {
  const from = Math.min(selectionStart, selectionEnd);
  const to = Math.max(selectionStart, selectionEnd);
  if (from === to) {
    const cursor = from + mark.length;
    return {
      text: text.slice(0, from) + mark + mark + text.slice(from),
      selectionStart: cursor,
      selectionEnd: cursor,
    };
  }

  const spans = markedSpans(text, from, to);
  const first = spans[0];
  if (first === undefined) return { text, selectionStart, selectionEnd };
  const remove = spans.every((span) => hasMark(span.stars, mark));

  let result = "";
  let copied = 0;
  let newStart = first.start;
  let newEnd = first.end;
  for (const span of spans) {
    const present = hasMark(span.stars, mark);
    const stars = remove
      ? span.stars - mark.length
      : present
        ? span.stars
        : span.stars + mark.length;
    const marks = "*".repeat(stars);
    result += text.slice(copied, span.start - span.stars) + marks;
    if (span === first) newStart = result.length;
    result += text.slice(span.start, span.end);
    newEnd = result.length;
    result += marks;
    copied = span.end + span.stars;
  }
  result += text.slice(copied);
  return { text: result, selectionStart: newStart, selectionEnd: newEnd };
}
