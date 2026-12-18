/**
 * DATOS DE MAQUETA de la comunidad (comentarios, hilos y reacciones).
 *
 * Reproducen la maqueta (incluidos sus textos entre corchetes) mientras los
 * comentarios no se lean de Supabase (spec 0002, paso 3). Después quedan solo para
 * las pruebas de componentes: nunca se cargan en la base (spec 0001, "Fin de los
 * datos de maqueta"). Solo `src/lib/data/*` y las pruebas importan este archivo.
 */
import type {
  Comment,
  ReactionCounts,
  Reader,
  Thread,
} from "@/lib/domain/types";

export const readers = {
  author: {
    id: "reader-author",
    displayName: "Jflores",
    initials: "JF",
    isAuthor: true,
  },
  first: {
    id: "reader-1",
    displayName: "[Lector]",
    initials: "L1",
    isAuthor: false,
  },
  second: {
    id: "reader-2",
    displayName: "[Otro lector]",
    initials: "L2",
    isAuthor: false,
  },
  third: {
    id: "reader-3",
    displayName: "[Lector]",
    initials: "L3",
    isAuthor: false,
  },
} as const satisfies Record<string, Reader>;

export const comments: readonly Comment[] = [
  {
    id: "c-1",
    author: readers.first,
    body: "[Comentario sobre el libro]",
    createdAt: "2026-12-14T15:00:00-05:00",
    citation: null,
    pinned: false,
    replies: [
      {
        id: "c-1-1",
        author: readers.author,
        body: "[Respuesta del autor]",
        createdAt: "2026-12-14T16:10:00-05:00",
        citation: null,
        pinned: false,
        replies: [],
      },
      {
        id: "c-1-2",
        author: readers.second,
        body: "[Respuesta dentro del hilo]",
        createdAt: "2026-12-14T17:30:00-05:00",
        citation: null,
        pinned: false,
        replies: [],
      },
    ],
  },
  {
    id: "c-2",
    author: readers.third,
    body: "[Lo que el lector opina de esa frase]",
    createdAt: "2026-12-13T20:00:00-05:00",
    citation: {
      text: "[Oración citada del libro]",
      bookNumber: 1,
      chapterNumber: 3,
    },
    pinned: false,
    replies: [],
  },
  {
    id: "c-3",
    author: readers.author,
    body: "[Mensaje del autor fijado: novedades del libro]",
    createdAt: "2026-12-12T09:00:00-05:00",
    citation: null,
    pinned: true,
    replies: [],
  },
];

export const threads: readonly Thread[] = [1, 2, 3].map((n) => ({
  id: `t-${n}`,
  topic: `[Tema del hilo ${n}]`,
  openedBy: readers.first,
  replyCount: 0,
}));

export const emptyReactionCounts: ReactionCounts = {
  "Me encantó": 0,
  "Me hizo reír": 0,
  "Me dejó pensando": 0,
};
