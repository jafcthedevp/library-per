/** Utilidades de texto para limpiar transcripciones de Wikisource. Funciones puras. */

/** Espacio de ancho cero, unión de palabras, BOM y guion blando: no se ven al leer. */
const INVISIBLE_CHARACTERS = /[\u200B\u2060\uFEFF\u00AD]/gu;

/** Quita los caracteres invisibles, colapsa espacios (incluidos los no separables) y recorta. */
export function normalizeSpaces(value: string): string {
  return value
    .replace(INVISIBLE_CHARACTERS, "")
    .replace(/[\s\u00A0]+/gu, " ")
    .trim();
}

const DIALOGUE_START = /^[–—-]\s*\S/u;
const SENTENCE_END = /[.!?…:»"”)]$/u;
/** Una línea más corta que esta fracción de la línea típica cierra el párrafo. */
const SHORT_LINE_RATIO = 0.7;

function median(values: readonly number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? 0;
  if (sorted.length % 2 === 1) return upper;
  return ((sorted[middle - 1] ?? upper) + upper) / 2;
}

/**
 * Reconstruye párrafos de un texto escaneado con saltos de línea "duros" (los del libro
 * impreso). Empieza un párrafo nuevo cuando:
 * - la línea es un diálogo (empieza con raya), o
 * - la línea anterior termina una oración y es claramente más corta que las demás
 *   (en el impreso, la última línea de un párrafo no llega al margen).
 * Une las palabras cortadas con guion al final de la línea.
 */
export function unwrapHardBreaks(text: string): string[] {
  const lines = text
    .split("\n")
    .map((line) => normalizeSpaces(line))
    .filter((line) => line.length > 0);
  if (lines.length === 0) return [];

  const typicalLength = median(lines.map((line) => line.length));
  const paragraphs: string[] = [];
  let current = "";
  let previous = "";

  for (const line of lines) {
    const startsDialogue = DIALOGUE_START.test(line);
    const previousClosed =
      previous !== "" &&
      SENTENCE_END.test(previous) &&
      previous.length < typicalLength * SHORT_LINE_RATIO;

    if (current !== "" && (startsDialogue || previousClosed)) {
      paragraphs.push(current);
      current = "";
    }

    if (current === "") {
      current = line;
    } else if (/\p{L}-$/u.test(current)) {
      current = current.slice(0, -1) + line;
    } else {
      current = `${current} ${line}`;
    }
    previous = line;
  }

  if (current !== "") paragraphs.push(current);
  return paragraphs;
}

/**
 * Convierte un título escrito en MAYÚSCULAS a tipo oración ("DE LA TIERRA" → "De la tierra").
 * Los títulos que ya tienen minúsculas se dejan como están. Los nombres propios se corrigen
 * a mano al revisar el JSON importado.
 */
export function toSentenceCase(title: string): string {
  const clean = normalizeSpaces(title);
  if (clean !== clean.toUpperCase()) return clean;
  const numeral = LEADING_ROMAN_NUMERAL.exec(clean)?.[0] ?? "";
  const lower = clean.slice(numeral.length).toLocaleLowerCase("es");
  const sentence = lower.replace(
    /(^|[.!?]\s+)(\p{L})/gu,
    (_match, prefix: string, letter: string) =>
      `${prefix}${letter.toLocaleUpperCase("es")}`,
  );
  return `${numeral}${sentence}`;
}

/** Número romano (hasta CCCXCIX) como primera palabra: "IV", "XIV. ...". */
const LEADING_ROMAN_NUMERAL =
  /^C{0,3}(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})(?=$|[^\p{L}])/u;

/** Solo letras y dígitos, en minúsculas y sin tildes: para comparar títulos. */
function titleKey(title: string): string {
  return title
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("es")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_value, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const substitution =
        (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1);
      current.push(
        Math.min(
          (previous[j] ?? 0) + 1,
          (current[j - 1] ?? 0) + 1,
          substitution,
        ),
      );
    }
    previous = current;
  }
  return previous[b.length] ?? 0;
}

/**
 * Dos títulos son el mismo si coinciden sin contar mayúsculas, tildes ni puntuación,
 * tolerando una errata por cada diez letras (las transcripciones traen algunas).
 */
export function isSameTitle(a: string, b: string): boolean {
  const left = titleKey(a);
  const right = titleKey(b);
  const tolerance = Math.floor(Math.max(left.length, right.length) / 10);
  return editDistance(left, right) <= tolerance;
}
