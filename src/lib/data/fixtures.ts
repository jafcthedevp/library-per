/**
 * DATOS DE MAQUETA.
 *
 * Reproducen el contenido de la maqueta (incluidos sus textos entre corchetes, que
 * el autor reemplazará) mientras no exista la base de datos en Supabase.
 * Solo `src/lib/data/*` puede importar este archivo: la UI siempre pide los datos a
 * través de las funciones de `catalog.ts`, así el cambio a Supabase no toca la UI.
 * Ver docs/specs/0002-modelo-de-datos.md.
 */
import { countWords } from "@/lib/domain/books";
import type {
  Chapter,
  ChapterBlock,
  ClassicBookInfo,
  Comment,
  OwnBookInfo,
  Quote,
  ReactionCounts,
  Reader,
  Thread,
} from "@/lib/domain/types";

const CHAPTERS_PER_BOOK = 6;
const LAST_PUBLISHED_CHAPTER = 5;

export const quotes: readonly Quote[] = [
  {
    id: "q-01",
    bookSlug: "libro-01",
    chapterNumber: 3,
    text: "[Fragmento 1: una escena, un diálogo o una frase fuerte del libro, de 2 a 4 líneas]",
  },
  {
    id: "q-02",
    bookSlug: "libro-02",
    chapterNumber: 1,
    text: "[Fragmento 2: una escena, un diálogo o una frase fuerte del libro, de 2 a 4 líneas]",
  },
  {
    id: "q-03",
    bookSlug: "libro-03",
    chapterNumber: 5,
    text: "[Fragmento 3: una escena, un diálogo o una frase fuerte del libro, de 2 a 4 líneas]",
  },
];

function chapterBlocks(
  bookSlug: string,
  chapterNumber: number,
): ChapterBlock[] {
  const quote = quotes.find(
    (q) => q.bookSlug === bookSlug && q.chapterNumber === chapterNumber,
  );
  const blocks: ChapterBlock[] = [
    {
      kind: "paragraph",
      text: "[Texto del capítulo. Párrafos cómodos: letra de 20 px, interlineado amplio y unas 65 letras por línea. Aquí va tu historia.]",
    },
  ];
  if (quote) {
    blocks.push({ kind: "quote", quoteId: quote.id, text: quote.text });
  }
  blocks.push(
    {
      kind: "paragraph",
      text: "[Más texto del capítulo… Selecciona cualquier oración para citarla, comentarla o reaccionar.] […y el texto continúa.]",
    },
    { kind: "paragraph", text: "[Texto del capítulo.]" },
  );
  return blocks;
}

function placeholderChapters(bookSlug: string): Chapter[] {
  return Array.from({ length: CHAPTERS_PER_BOOK }, (_, index) => {
    const number = index + 1;
    const blocks = chapterBlocks(bookSlug, number);
    return {
      number,
      title: "[Título del capítulo]",
      status: number <= LAST_PUBLISHED_CHAPTER ? "publicado" : "borrador",
      wordCount: countWords(blocks),
      blocks,
    };
  });
}

/**
 * Libro de maqueta con el texto de cada capítulo (en la base vive en `chapters.blocks`).
 * `catalog.ts` lo convierte en `Book`, que solo lleva la lista de capítulos sin texto.
 */
export type FixtureBook =
  | (OwnBookInfo & { chapters: readonly Chapter[] })
  | (ClassicBookInfo & { chapters: readonly Chapter[] });

const ownBookSeeds = [
  { category: "Romance", coverColor: "#8C2F39" },
  { category: "Anécdotas", coverColor: "#2F5D62" },
  { category: "Historias", coverColor: "#3B3F8C" },
  { category: "Romance", coverColor: "#6B3A5E" },
  { category: "Anécdotas", coverColor: "#9A4E24" },
] as const satisfies readonly Pick<OwnBookInfo, "category" | "coverColor">[];

const ownBooks: FixtureBook[] = ownBookSeeds.map((seed, index) => {
  const number = index + 1;
  const slug = `libro-${String(number).padStart(2, "0")}`;
  return {
    id: `own-${number}`,
    slug,
    shelf: "mine",
    number,
    title: "[Título del libro]",
    hook: "[Frase gancho: una línea que dé ganas de leerlo]",
    synopsis:
      "[Sinopsis: de qué trata el libro, en 2 o 3 líneas que inviten a abrirlo]",
    category: seed.category,
    coverColor: seed.coverColor,
    status: "en-curso",
    updatedAt: "2026-12-10",
    chapters: placeholderChapters(slug),
  };
});

const classicSeeds = [
  {
    slug: "tradiciones-peruanas",
    title: "Tradiciones peruanas",
    author: { name: "Ricardo Palma", bornYear: 1833, diedYear: 1919 },
    category: "Narrativa",
    coverColor: "#7A4A22",
  },
  {
    slug: "los-heraldos-negros",
    title: "Los heraldos negros",
    author: { name: "César Vallejo", bornYear: 1892, diedYear: 1938 },
    category: "Poesía",
    coverColor: "#3D4A5C",
  },
  {
    slug: "el-caballero-carmelo",
    title: "El caballero Carmelo",
    author: { name: "Abraham Valdelomar", bornYear: 1888, diedYear: 1919 },
    category: "Narrativa",
    coverColor: "#8A6A1F",
  },
  {
    slug: "aves-sin-nido",
    title: "Aves sin nido",
    author: {
      name: "Clorinda Matto de Turner",
      bornYear: 1852,
      diedYear: 1909,
    },
    category: "Narrativa",
    coverColor: "#3F5E3A",
  },
  {
    slug: "comentarios-reales",
    title: "Comentarios reales",
    author: {
      name: "Inca Garcilaso de la Vega",
      bornYear: 1539,
      diedYear: 1616,
    },
    category: "Crónica",
    coverColor: "#5C3A28",
  },
  {
    slug: "simbolicas",
    title: "Simbólicas",
    author: { name: "José María Eguren", bornYear: 1874, diedYear: 1942 },
    category: "Poesía",
    coverColor: "#4A3F6B",
  },
] as const satisfies readonly Pick<
  ClassicBookInfo,
  "slug" | "title" | "author" | "category" | "coverColor"
>[];

const classicBooks: FixtureBook[] = classicSeeds.map((seed, index) => ({
  id: `classic-${index + 1}`,
  slug: seed.slug,
  shelf: "classics",
  number: index + 1,
  title: seed.title,
  author: seed.author,
  // Fuente de maqueta: la real (URL y revisión importadas) está en la base.
  source: {
    url: `https://es.wikisource.org/wiki/${encodeURIComponent(seed.title)}`,
    revision: 1,
  },
  synopsis:
    "[Sinopsis: de qué trata la obra, en 2 o 3 líneas que inviten a abrirla]",
  category: seed.category,
  coverColor: seed.coverColor,
  status: "completo",
  updatedAt: "2026-12-01",
  chapters: placeholderChapters(seed.slug),
}));

export const fixtureBooks: readonly FixtureBook[] = [
  ...ownBooks,
  ...classicBooks,
];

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
