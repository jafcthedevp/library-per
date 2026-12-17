/**
 * Modelo de dominio del sitio.
 * Estos tipos son el contrato entre la UI y la capa de datos (`src/lib/data`).
 * Cuando se conecte Supabase, las filas de la base de datos se mapean a estos tipos.
 */

/** Color hexadecimal de 6 dígitos, p. ej. `#8C2F39`. */
export type HexColor = `#${string}`;

/** Fecha en formato ISO 8601 (`2026-12-15` o `2026-12-15T10:00:00Z`). */
export type IsoDate = string;

export type ShelfId = "mine" | "classics";

export const OWN_CATEGORIES = ["Romance", "Anécdotas", "Historias"] as const;
export type OwnCategory = (typeof OWN_CATEGORIES)[number];

export const CLASSIC_CATEGORIES = ["Narrativa", "Poesía", "Crónica"] as const;
export type ClassicCategory = (typeof CLASSIC_CATEGORIES)[number];

export type BookCategory = OwnCategory | ClassicCategory;

export type BookStatus = "en-curso" | "completo";

export type ChapterStatus = "publicado" | "borrador";

/** Un bloque del texto de un capítulo. */
export type ChapterBlock =
  | { kind: "paragraph"; text: string }
  /** Título de una sección dentro del capítulo (p. ej. "II" en una tradición de Palma). */
  | { kind: "heading"; text: string }
  /** Estrofa de un poema: cada verso conserva su línea. */
  | { kind: "verse"; lines: readonly string[] }
  /** Fragmento que también se publicó como Quote; el lector puede llegar aquí desde el feed. */
  | { kind: "quote"; quoteId: string; text: string };

export interface Chapter {
  number: number;
  title: string;
  status: ChapterStatus;
  blocks: readonly ChapterBlock[];
}

export interface ClassicAuthor {
  name: string;
  bornYear: number;
  diedYear: number;
}

interface BookBase {
  id: string;
  slug: string;
  /** Posición en el estante, empieza en 1. */
  number: number;
  title: string;
  synopsis: string;
  coverColor: HexColor;
  status: BookStatus;
  updatedAt: IsoDate;
  chapters: readonly Chapter[];
}

export interface OwnBook extends BookBase {
  shelf: "mine";
  category: OwnCategory;
  /** Frase gancho que se muestra en la galería. */
  hook: string;
}

export interface ClassicBook extends BookBase {
  shelf: "classics";
  category: ClassicCategory;
  author: ClassicAuthor;
}

export type Book = OwnBook | ClassicBook;

export const REACTION_KINDS = [
  "Me encantó",
  "Me hizo reír",
  "Me dejó pensando",
] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];

export type ReactionCounts = Readonly<Record<ReactionKind, number>>;

export interface Reader {
  id: string;
  displayName: string;
  initials: string;
  isAuthor: boolean;
}

export interface CitedFragment {
  text: string;
  bookNumber: number;
  chapterNumber: number;
}

export interface Comment {
  id: string;
  author: Reader;
  body: string;
  createdAt: IsoDate;
  /** Presente cuando el comentario cita una frase del libro. */
  citation: CitedFragment | null;
  replies: readonly Comment[];
  pinned: boolean;
}

export interface Thread {
  id: string;
  topic: string;
  openedBy: Reader;
  replyCount: number;
}

export interface Quote {
  id: string;
  bookSlug: string;
  chapterNumber: number;
  text: string;
}

/** Sobre qué se está comentando: el libro, un Quote del feed o un capítulo. */
export type CommentTarget =
  | { kind: "book"; bookSlug: string }
  | { kind: "quote"; quoteId: string }
  | { kind: "chapter"; bookSlug: string; chapterNumber: number };
