/**
 * Panel "Fragmentos para Quotes" del Estudio (spec 0004, parte 2): qué párrafos se
 * ofrecen, qué se puede tomar de la selección del editor, qué se envía y cómo valida el
 * servidor lo que llega. Sin React.
 */
import { blockText, isQuotable } from "@/lib/domain/books";
import { isQuoteId, isUuid } from "@/lib/domain/identifiers";
import { characterCount } from "@/lib/domain/text";
import type { ChapterBlock } from "@/lib/domain/types";
import { QUOTE_MAX_LENGTH } from "@/features/reader/reader-model";
import { STUDIO_MESSAGES } from "@/features/studio/studio-errors";

/** Cuántos Quotes se crean como mucho de una vez (cota de lo que acepta la acción). */
export const MAX_QUOTES_PER_REQUEST = 50;

export const SELECTION_REASONS = {
  empty: "Selecciona un fragmento en el texto del capítulo.",
  acrossParagraphs: "Selecciona dentro de un solo párrafo.",
  tooLong: STUDIO_MESSAGES.invalidQuote,
} as const;

/** Espacios que la base recorta de cada texto (`btrim(texto, E' \t\n\r')`). */
const EDGE_BLANKS = /^[ \t\n\r]+|[ \t\n\r]+$/gu;
const LINE_BREAK = /[\n\r]/u;

/**
 * Texto de un Quote como lo compara la base en un libro propio: sin asteriscos (las
 * marcas de negrita y cursiva, con pareja o sin ella) y sin espacios en los extremos.
 */
export function toQuoteText(raw: string): string {
  return raw.replaceAll("*", "").replace(EDGE_BLANKS, "");
}

function hasQuoteLength(text: string): boolean {
  const length = characterCount(text);
  return length >= 1 && length <= QUOTE_MAX_LENGTH;
}

/**
 * Párrafos (y estrofas) de hasta 280 caracteres del texto publicado que aún no son
 * Quotes, sin repetir y en el orden del capítulo. Los títulos de sección no se ofrecen.
 */
export function quoteCandidates(
  blocks: readonly ChapterBlock[],
  existingTexts: readonly string[],
): string[] {
  const seen = new Set(existingTexts);
  const candidates: string[] = [];
  for (const block of blocks) {
    if (!isQuotable(block)) continue;
    const text = toQuoteText(blockText(block));
    if (!hasQuoteLength(text) || seen.has(text)) continue;
    seen.add(text);
    candidates.push(text);
  }
  return candidates;
}

export type SelectionFragment =
  { ok: true; text: string } | { ok: false; reason: string };

/** Lo seleccionado en el editor como Quote: dentro de un párrafo y de 1 a 280. */
export function selectionFragment(
  text: string,
  selectionStart: number,
  selectionEnd: number,
): SelectionFragment {
  const selected = toQuoteText(
    text.slice(
      Math.min(selectionStart, selectionEnd),
      Math.max(selectionStart, selectionEnd),
    ),
  );
  if (selected === "") return { ok: false, reason: SELECTION_REASONS.empty };
  if (LINE_BREAK.test(selected)) {
    return { ok: false, reason: SELECTION_REASONS.acrossParagraphs };
  }
  if (!hasQuoteLength(selected)) {
    return { ok: false, reason: SELECTION_REASONS.tooLong };
  }
  return { ok: true, text: selected };
}

/** Lo que el autor eligió: los fragmentos añadidos desde la selección y los marcados. */
export interface PickerState {
  added: readonly string[];
  checked: readonly string[];
}

export const EMPTY_PICKER: PickerState = { added: [], checked: [] };

/** La lista del panel: los párrafos y, detrás, lo añadido que no está entre ellos. */
export function pickerItems(
  candidates: readonly string[],
  state: PickerState,
): string[] {
  return [
    ...candidates,
    ...state.added.filter((text) => !candidates.includes(text)),
  ];
}

export function toggleFragment(state: PickerState, text: string): PickerState {
  return {
    ...state,
    checked: state.checked.includes(text)
      ? state.checked.filter((item) => item !== text)
      : [...state.checked, text],
  };
}

export type AddFragmentResult =
  { ok: true; state: PickerState } | { ok: false; message: string };

/** "Usar la selección": añade el fragmento a la lista, marcado. */
export function addFragment(
  state: PickerState,
  text: string,
  existingTexts: readonly string[],
): AddFragmentResult {
  if (existingTexts.includes(text)) {
    return { ok: false, message: STUDIO_MESSAGES.duplicateQuote };
  }
  return {
    ok: true,
    state: {
      added: state.added.includes(text) ? state.added : [...state.added, text],
      checked: state.checked.includes(text)
        ? state.checked
        : [...state.checked, text],
    },
  };
}

/** Lo marcado que sigue en la lista, en el orden de la lista (el del feed). */
export function selectedFragments(
  items: readonly string[],
  state: PickerState,
): string[] {
  return items.filter((text) => state.checked.includes(text));
}

export interface CreateQuotesInput {
  chapterId: string;
  texts: string[];
}

export type ParsedCreateQuotesInput =
  ({ ok: true } & CreateQuotesInput) | { ok: false; message: string };

/**
 * Valida en el servidor lo que llega de la red: el capítulo y de 1 a 50 textos. Cada
 * texto se normaliza como lo compara la base y se quitan los repetidos.
 */
export function readCreateQuotesInput(value: unknown): ParsedCreateQuotesInput {
  const malformed = {
    ok: false,
    message: STUDIO_MESSAGES.unknown["create-quotes"],
  } as const;
  if (
    typeof value !== "object" ||
    value === null ||
    !("chapterId" in value) ||
    !("texts" in value)
  ) {
    return malformed;
  }
  const { chapterId, texts } = value;
  if (typeof chapterId !== "string" || !isUuid(chapterId)) return malformed;
  if (!Array.isArray(texts)) return malformed;
  const list: readonly unknown[] = texts;
  if (list.length > MAX_QUOTES_PER_REQUEST) return malformed;
  const normalized: string[] = [];
  for (const raw of list) {
    if (typeof raw !== "string") return malformed;
    const text = toQuoteText(raw);
    if (!hasQuoteLength(text)) {
      return { ok: false, message: STUDIO_MESSAGES.invalidQuote };
    }
    if (!normalized.includes(text)) normalized.push(text);
  }
  if (normalized.length === 0) {
    return { ok: false, message: STUDIO_MESSAGES.noFragments };
  }
  return { ok: true, chapterId, texts: normalized };
}

/** Resultado de crear Quotes. */
export type CreateQuotesResult =
  { status: "created"; count: number } | { status: "failed"; message: string };

/** Resultado de quitar un Quote. */
export type DeleteQuoteResult =
  { status: "deleted" } | { status: "failed"; message: string };

/** Valida en el servidor el Quote que se quiere quitar. */
export function readQuoteRef(
  value: unknown,
): { ok: true; quoteId: string } | { ok: false; message: string } {
  if (
    typeof value !== "object" ||
    value === null ||
    !("quoteId" in value) ||
    typeof value.quoteId !== "string" ||
    !isQuoteId(value.quoteId)
  ) {
    return { ok: false, message: STUDIO_MESSAGES.unknown["delete-quote"] };
  }
  return { ok: true, quoteId: value.quoteId };
}
