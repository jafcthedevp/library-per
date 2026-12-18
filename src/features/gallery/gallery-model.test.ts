import { describe, expect, it } from "vitest";
import type { ClassicBook, OwnBook } from "@/lib/domain/types";
import {
  ALL_FILTER,
  clampActiveIndex,
  emptyGalleryMessage,
  filterCards,
  filtersFor,
  toGalleryCard,
} from "@/features/gallery/gallery-model";

const ownBook: OwnBook = {
  id: "own-1",
  slug: "libro-01",
  shelf: "mine",
  number: 1,
  title: "Mi libro",
  hook: "Gancho",
  synopsis: "Sinopsis",
  category: "Romance",
  coverColor: "#8C2F39",
  status: "en-curso",
  updatedAt: "2026-12-10",
  chapters: [
    { number: 1, title: "Uno", status: "publicado", wordCount: 120 },
    { number: 2, title: "Dos", status: "borrador", wordCount: 80 },
  ],
};

const classicBook: ClassicBook = {
  id: "classic-1",
  slug: "tradiciones-peruanas",
  shelf: "classics",
  number: 1,
  title: "Tradiciones peruanas",
  author: { name: "Ricardo Palma", bornYear: 1833, diedYear: 1919 },
  source: {
    url: "https://es.wikisource.org/wiki/Tradiciones_peruanas_-_Primera_serie",
    revision: 1,
  },
  synopsis: "Sinopsis",
  category: "Narrativa",
  coverColor: "#7A4A22",
  status: "completo",
  updatedAt: "2026-12-01",
  chapters: [],
};

describe("filtersFor", () => {
  it("ofrece las categorías del estante precedidas por Todos", () => {
    expect(filtersFor("mine")).toEqual([
      ALL_FILTER,
      "Romance",
      "Anécdotas",
      "Historias",
    ]);
    expect(filtersFor("classics")).toEqual([
      ALL_FILTER,
      "Narrativa",
      "Poesía",
      "Crónica",
    ]);
  });
});

describe("toGalleryCard", () => {
  it("cuenta solo los capítulos publicados de un libro propio", () => {
    const card = toGalleryCard(ownBook);
    expect(card.eyebrow).toBe("Libro 01 · Romance · 1 capítulo");
    expect(card.sideLabel).toBe("Romance");
    expect(card.line).toBe("Gancho");
  });

  it("acredita al autor de un clásico con sus años", () => {
    const card = toGalleryCard(classicBook);
    expect(card.eyebrow).toBe("Clásico · Narrativa");
    expect(card.sideLabel).toBe("Ricardo Palma");
    expect(card.line).toBe("Ricardo Palma (1833–1919)");
    expect(card.badge).toBe("Clásico · Dominio público");
  });
});

describe("filterCards", () => {
  const cards = [
    toGalleryCard(ownBook),
    toGalleryCard({ ...ownBook, slug: "x", category: "Historias" }),
  ];

  it("Todos devuelve todas las tarjetas", () => {
    expect(filterCards(cards, ALL_FILTER)).toHaveLength(2);
  });

  it("filtra por categoría", () => {
    expect(filterCards(cards, "Historias").map((c) => c.slug)).toEqual(["x"]);
    expect(filterCards(cards, "Anécdotas")).toEqual([]);
  });
});

describe("clampActiveIndex", () => {
  it("mantiene el índice dentro de la lista", () => {
    expect(clampActiveIndex(5, 3)).toBe(2);
    expect(clampActiveIndex(-1, 3)).toBe(0);
    expect(clampActiveIndex(1, 3)).toBe(1);
  });

  it("devuelve -1 si la lista está vacía", () => {
    expect(clampActiveIndex(0, 0)).toBe(-1);
  });
});

describe("emptyGalleryMessage", () => {
  it("distingue el estante vacío de un filtro sin libros", () => {
    expect(emptyGalleryMessage(0)).toBe("Aún no hay libros en este estante.");
    expect(emptyGalleryMessage(3)).toBe(
      "No hay libros en esta categoría todavía.",
    );
  });
});
