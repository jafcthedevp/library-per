/**
 * Convierte las filas de Supabase en tipos del dominio (spec 0002, "Consultas").
 * Funciones puras: validan lo que la base no garantiza por tipo (categorías, colores,
 * campos según el estante, bloques del texto). Una fila inválida lanza
 * `CatalogRowError` con su ruta; nunca se descarta en silencio.
 */
import { parseChapterBlocks } from "@/lib/domain/chapter-blocks";
import type {
  Book,
  BookInfo,
  Chapter,
  ChapterSummary,
  ClassicCategory,
  HexColor,
  OwnCategory,
  Quote,
} from "@/lib/domain/types";
import { CLASSIC_CATEGORIES, OWN_CATEGORIES } from "@/lib/domain/types";
import type { Json, Tables } from "@/lib/data/database.types";

export type BookRow = Pick<
  Tables<"books">,
  | "id"
  | "slug"
  | "shelf"
  | "position"
  | "title"
  | "hook"
  | "synopsis"
  | "category"
  | "cover_color"
  | "status"
  | "updated_at"
  | "classic_author_name"
  | "classic_author_born"
  | "classic_author_died"
  | "source_url"
  | "source_revision"
>;

export type ChapterSummaryRow = Pick<
  Tables<"chapters">,
  "number" | "title" | "status" | "word_count"
>;

export interface ChapterRow extends ChapterSummaryRow {
  blocks: Json;
}

export interface BookWithChaptersRow extends BookRow {
  chapters: readonly ChapterSummaryRow[];
}

export interface QuoteRow extends Pick<
  Tables<"quotes">,
  "id" | "text" | "missing_since"
> {
  chapter: ChapterSummaryRow & { book: BookRow };
}

/** Un Quote con lo que el feed muestra de su capítulo y de su libro. */
export interface QuoteContext {
  quote: Quote;
  book: BookInfo;
  chapter: ChapterSummary;
  /**
   * El fragmento ya no está en el capítulo publicado (el autor editó o eliminó el
   * párrafo): el feed lo avisa y enlaza al capítulo sin ancla.
   */
  fragmentMissing: boolean;
}

export interface QuotePageRow
  extends QuoteRow, Pick<Tables<"quotes">, "feed_position" | "hidden_at"> {
  owner: Pick<Tables<"profiles">, "id" | "username"> | null;
}

/** Un Quote en su propia página, sea del feed o de un lector (spec 0006). */
export interface QuotePageContext extends QuoteContext {
  owner: { id: string; username: string | null };
  isFeatured: boolean;
  /** Oculto por reportes: solo llega a su dueño y al autor. */
  isHidden: boolean;
}

export class CatalogRowError extends Error {
  constructor(
    readonly path: string,
    reason: string,
  ) {
    super(`${path}: ${reason}`);
    this.name = "CatalogRowError";
  }
}

function isHexColor(value: string): value is HexColor {
  return /^#[0-9A-Fa-f]{6}$/u.test(value);
}

export function required<T>(value: T | null, path: string): T {
  if (value === null) throw new CatalogRowError(path, "no puede ser nulo");
  return value;
}

export function positiveInteger(value: number, path: string): number {
  if (!Number.isInteger(value) || value < 1) {
    throw new CatalogRowError(
      path,
      `se esperaba un entero positivo y llegó ${value}`,
    );
  }
  return value;
}

function ownCategory(value: string, path: string): OwnCategory {
  const category = OWN_CATEGORIES.find((c) => c === value);
  if (!category) {
    throw new CatalogRowError(
      path,
      `categoría de libro propio desconocida: ${value}`,
    );
  }
  return category;
}

function classicCategory(value: string, path: string): ClassicCategory {
  const category = CLASSIC_CATEGORIES.find((c) => c === value);
  if (!category) {
    throw new CatalogRowError(
      path,
      `categoría de clásico desconocida: ${value}`,
    );
  }
  return category;
}

export function toBookInfo(row: BookRow, path = "book"): BookInfo {
  if (!isHexColor(row.cover_color)) {
    throw new CatalogRowError(
      `${path}.cover_color`,
      `color inválido: ${row.cover_color}`,
    );
  }
  if (Number.isNaN(Date.parse(row.updated_at))) {
    throw new CatalogRowError(
      `${path}.updated_at`,
      `fecha inválida: ${row.updated_at}`,
    );
  }
  const base = {
    id: row.id,
    slug: row.slug,
    number: positiveInteger(row.position, `${path}.position`),
    title: row.title,
    synopsis: row.synopsis,
    coverColor: row.cover_color,
    status: row.status,
    updatedAt: row.updated_at,
  };

  if (row.shelf === "mine") {
    return {
      ...base,
      shelf: "mine",
      category: ownCategory(row.category, `${path}.category`),
      hook: required(row.hook, `${path}.hook`),
    };
  }
  return {
    ...base,
    shelf: "classics",
    category: classicCategory(row.category, `${path}.category`),
    author: {
      name: required(row.classic_author_name, `${path}.classic_author_name`),
      bornYear: required(
        row.classic_author_born,
        `${path}.classic_author_born`,
      ),
      diedYear: required(
        row.classic_author_died,
        `${path}.classic_author_died`,
      ),
    },
    source: {
      url: required(row.source_url, `${path}.source_url`),
      revision: positiveInteger(
        required(row.source_revision, `${path}.source_revision`),
        `${path}.source_revision`,
      ),
    },
  };
}

export function toChapterSummary(
  row: ChapterSummaryRow,
  path = "chapter",
): ChapterSummary {
  if (!Number.isInteger(row.word_count) || row.word_count < 0) {
    throw new CatalogRowError(
      `${path}.word_count`,
      `se esperaba un entero no negativo y llegó ${row.word_count}`,
    );
  }
  return {
    number: positiveInteger(row.number, `${path}.number`),
    title: row.title,
    status: row.status,
    wordCount: row.word_count,
  };
}

export function toChapter(row: ChapterRow, path = "chapter"): Chapter {
  return {
    ...toChapterSummary(row, path),
    blocks: parseChapterBlocks(row.blocks, `${path}.blocks`),
  };
}

export function toBook(row: BookWithChaptersRow, path = "book"): Book {
  const info = toBookInfo(row, path);
  const chapters = row.chapters.map((chapter, index) =>
    toChapterSummary(chapter, `${path}.chapters[${index}]`),
  );
  return { ...info, chapters };
}

export function toQuoteContext(row: QuoteRow, path = "quote"): QuoteContext {
  const chapter = toChapterSummary(row.chapter, `${path}.chapter`);
  const book = toBookInfo(row.chapter.book, `${path}.chapter.book`);
  return {
    quote: {
      id: row.id,
      bookSlug: book.slug,
      chapterNumber: chapter.number,
      text: row.text,
    },
    book,
    chapter,
    fragmentMissing: row.missing_since !== null,
  };
}

export function toQuotePageContext(
  row: QuotePageRow,
  path = "quote",
): QuotePageContext {
  if (row.owner === null) {
    throw new CatalogRowError(`${path}.owner`, "falta el dueño del Quote");
  }
  return {
    ...toQuoteContext(row, path),
    owner: row.owner,
    isFeatured: row.feed_position !== null,
    isHidden: row.hidden_at !== null,
  };
}
