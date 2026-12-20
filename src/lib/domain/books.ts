import type {
  Book,
  ChapterBlock,
  ChapterSummary,
  ClassicSource,
} from "@/lib/domain/types";

/** Palabras por minuto usadas para estimar el tiempo de lectura en español. */
export const WORDS_PER_MINUTE = 200;

/** Número de libro o capítulo con dos dígitos: 1 → "01". */
export function formatOrdinal(n: number): string {
  if (!Number.isInteger(n) || n < 0) {
    throw new RangeError(`Se esperaba un entero no negativo y llegó ${n}`);
  }
  return String(n).padStart(2, "0");
}

/** Solo los capítulos que un lector puede ver, ordenados por número. */
export function publishedChapters(book: Book): ChapterSummary[] {
  return book.chapters
    .filter((chapter) => chapter.status === "publicado")
    .toSorted((a, b) => a.number - b.number);
}

/** Texto plano de un bloque; los versos se unen con saltos de línea. Un separador no tiene texto. */
export function blockText(block: ChapterBlock): string {
  switch (block.kind) {
    case "paragraph":
    case "heading":
    case "quote":
      return block.text;
    case "verse":
      return block.lines.join("\n");
    case "scene-break":
      return "";
  }
}

/**
 * Un bloque puede volverse Quote si es texto de la obra (no un título de sección ni un
 * separador) y no está vacío.
 */
export function isQuotable(block: ChapterBlock): boolean {
  return block.kind !== "heading" && blockText(block).trim().length > 0;
}

/**
 * Palabras de un texto: tramos sin espacios en blanco (los de `\s` de JavaScript).
 * La columna `chapters.word_count` de la base aplica esta misma regla
 * (`private.count_words`); si cambia aquí, cambia allí con una migración.
 */
export function countWords(blocks: readonly ChapterBlock[]): number {
  return blocks.reduce((total, block) => {
    const words = blockText(block).trim().split(/\s+/u).filter(Boolean);
    return total + words.length;
  }, 0);
}

/** Minutos estimados de lectura; un texto con palabras nunca baja de 1 minuto. */
export function estimateReadingMinutes(wordCount: number): number {
  if (!Number.isFinite(wordCount) || wordCount < 0) {
    throw new RangeError(`Cantidad de palabras inválida: ${wordCount}`);
  }
  if (wordCount === 0) return 0;
  return Math.max(1, Math.round(wordCount / WORDS_PER_MINUTE));
}

/** Minutos de lectura de los capítulos publicados, sin necesidad de su texto. */
export function bookReadingMinutes(book: Book): number {
  const words = publishedChapters(book).reduce(
    (total, chapter) => total + chapter.wordCount,
    0,
  );
  return estimateReadingMinutes(words);
}

/**
 * Enlace a la revisión exacta de Wikisource de la que se importó un clásico:
 * `https://es.wikisource.org/wiki/Obra` + revisión 123 →
 * `https://es.wikisource.org/w/index.php?title=Obra&oldid=123`.
 */
export function classicSourceRevisionUrl(source: ClassicSource): string {
  const url = new URL(source.url);
  const prefix = "/wiki/";
  if (url.protocol !== "https:" || !url.pathname.startsWith(prefix)) {
    throw new RangeError(`No es una página de Wikisource: ${source.url}`);
  }
  if (!Number.isInteger(source.revision) || source.revision < 1) {
    throw new RangeError(`Revisión inválida: ${source.revision}`);
  }
  const revisionUrl = new URL("/w/index.php", url.origin);
  revisionUrl.searchParams.set(
    "title",
    decodeURIComponent(url.pathname.slice(prefix.length)),
  );
  revisionUrl.searchParams.set("oldid", String(source.revision));
  return revisionUrl.toString();
}

/**
 * Porcentaje del libro ya leído al empezar un capítulo.
 * Capítulo 1 de 6 → 0 %; capítulo 4 de 6 → 50 %.
 */
export function readingProgressPercent(
  chapterPosition: number,
  totalChapters: number,
): number {
  if (totalChapters <= 0) {
    throw new RangeError("Un libro sin capítulos no tiene progreso");
  }
  if (chapterPosition < 1 || chapterPosition > totalChapters) {
    throw new RangeError(
      `El capítulo ${chapterPosition} no existe en un libro de ${totalChapters}`,
    );
  }
  return Math.round(((chapterPosition - 1) / totalChapters) * 100);
}

/** Zona horaria de referencia del sitio (misma salida en servidor y cliente). */
export const SITE_TIME_ZONE = "America/Lima";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/u;

type DateStyle = "long" | "short" | "dateTime";

const formatOptions: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  long: { day: "numeric", month: "short", year: "numeric" },
  short: { day: "numeric", month: "short" },
  dateTime: {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  },
};

/**
 * Una fecha sin hora (`2026-12-10`) es un día del calendario: se formatea en UTC
 * para que no se convierta en el día anterior al pasarla a la hora de Lima.
 * Una fecha con hora sí se muestra en la hora de Lima.
 */
function formatIso(iso: string, style: DateStyle): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Fecha inválida: ${iso}`);
  }
  const timeZone = DATE_ONLY.test(iso) ? "UTC" : SITE_TIME_ZONE;
  return new Intl.DateTimeFormat("es-PE", {
    ...formatOptions[style],
    timeZone,
  }).format(date);
}

export function formatDate(iso: string): string {
  return formatIso(iso, "long");
}

export function formatShortDate(iso: string): string {
  return formatIso(iso, "short");
}

/** Día y hora (24 h) en la hora de Lima, p. ej. para "editado". */
export function formatDateTime(iso: string): string {
  if (DATE_ONLY.test(iso)) {
    throw new RangeError(`Se esperaba una fecha con hora: ${iso}`);
  }
  return formatIso(iso, "dateTime");
}

export function pluralize(
  count: number,
  singular: string,
  plural: string,
): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
