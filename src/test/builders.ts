/**
 * Constructores de datos para las pruebas de componentes. Devuelven tipos del dominio
 * válidos con valores por defecto; cada prueba cambia solo lo que le importa.
 */
import type { ChapterSummary, ClassicBook, OwnBook } from "@/lib/domain/types";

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
