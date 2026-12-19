/**
 * Constructores de datos para las pruebas de componentes. Devuelven tipos del dominio
 * válidos con valores por defecto; cada prueba cambia solo lo que le importa.
 */
import type {
  ChapterSummary,
  ClassicBook,
  Comment,
  LimitedList,
  OwnBook,
  ReactionCounts,
  Reader,
  Thread,
  ThreadDetail,
} from "@/lib/domain/types";

export function chapterSummary(
  number: number,
  overrides: Partial<ChapterSummary> = {},
): ChapterSummary {
  return {
    number,
    title: `Capítulo ${number}`,
    status: "publicado",
    wordCount: 1000,
    ...overrides,
  };
}

export function ownBook(
  number: number,
  overrides: Partial<OwnBook> = {},
): OwnBook {
  return {
    id: `own-${number}`,
    slug: `libro-${number}`,
    shelf: "mine",
    number,
    title: `Libro ${number}`,
    hook: `Gancho ${number}`,
    synopsis: `Sinopsis ${number}`,
    category: "Romance",
    coverColor: "#8C2F39",
    status: "en-curso",
    updatedAt: "2026-12-10",
    chapters: [chapterSummary(1), chapterSummary(2)],
    ...overrides,
  };
}

export function classicBook(
  number: number,
  overrides: Partial<ClassicBook> = {},
): ClassicBook {
  return {
    id: `classic-${number}`,
    slug: `clasico-${number}`,
    shelf: "classics",
    number,
    title: `Clásico ${number}`,
    author: { name: `Autor ${number}`, bornYear: 1850, diedYear: 1910 },
    source: {
      url: `https://es.wikisource.org/wiki/Clasico_${number}`,
      revision: 1000 + number,
    },
    synopsis: `Sinopsis ${number}`,
    category: "Narrativa",
    coverColor: "#7A4A22",
    status: "completo",
    updatedAt: "2026-12-01",
    chapters: [chapterSummary(1)],
    ...overrides,
  };
}

export function reader(id: string, overrides: Partial<Reader> = {}): Reader {
  return {
    id,
    displayName: `Lector ${id}`,
    initials: "LE",
    isAuthor: false,
    ...overrides,
  };
}

export function comment(id: string, overrides: Partial<Comment> = {}): Comment {
  return {
    id,
    author: reader(`autor-de-${id}`),
    body: `Comentario ${id}`,
    createdAt: "2026-12-14T15:00:00-05:00",
    editedAt: null,
    citation: null,
    replies: [],
    pinned: false,
    likeCount: 0,
    ...overrides,
  };
}

export function thread(id: string, overrides: Partial<Thread> = {}): Thread {
  return {
    id,
    topic: `Tema ${id}`,
    openedBy: reader(`autor-de-${id}`),
    replyCount: 0,
    ...overrides,
  };
}

export function threadDetail(
  id: string,
  overrides: Partial<ThreadDetail> = {},
): ThreadDetail {
  return {
    ...thread(id),
    body: `Mensaje del hilo ${id}`,
    createdAt: "2026-12-14T15:00:00-05:00",
    editedAt: null,
    ...overrides,
  };
}

export function limitedList<T>(
  items: readonly T[],
  hasMore = false,
): LimitedList<T> {
  return { items, hasMore };
}

export const NO_REACTIONS: ReactionCounts = {
  "Me encantó": 0,
  "Me hizo reír": 0,
  "Me dejó pensando": 0,
};
