import { describe, expect, it } from "vitest";
import { es } from "@/lib/i18n/dictionaries/es";
import type { ClassicBook, OwnBook } from "@/lib/domain/types";
import {
  clampActiveIndex,
  nearestIndex,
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
      "all",
      "Romance",
      "Anécdotas",
      "Historias",
    ]);
    expect(filtersFor("classics")).toEqual([
      "all",
      "Narrativa",
      "Poesía",
      "Crónica",
    ]);
  });
});

describe("toGalleryCard", () => {
  it("resume un libro propio con su categoría y los minutos de lo publicado", () => {
    expect(toGalleryCard(ownBook, es)).toEqual({
      slug: "libro-01",
      title: "Mi libro",
      meta: "Romance · 1 min",
      art: { category: "Romance", coverColor: "#8C2F39", number: 1 },
    });
  });

  it("acredita al autor de un clásico y calla los minutos si aún no hay texto", () => {
    expect(toGalleryCard(classicBook, es).meta).toBe(
      "Ricardo Palma · Narrativa",
    );
  });
});

describe("filterCards", () => {
  const cards = [
    toGalleryCard(ownBook, es),
    toGalleryCard({ ...ownBook, slug: "x", category: "Historias" }, es),
  ];

  it("Todos devuelve todas las tarjetas", () => {
    expect(filterCards(cards, "all")).toHaveLength(2);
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

describe("nearestIndex", () => {
  it("elige la tarjeta más cercana al centro de la fila", () => {
    expect(nearestIndex([150, 470, 790], 160)).toBe(0);
    expect(nearestIndex([150, 470, 790], 500)).toBe(1);
    expect(nearestIndex([150, 470, 790], 2000)).toBe(2);
  });

  it("devuelve -1 sin tarjetas", () => {
    expect(nearestIndex([], 100)).toBe(-1);
  });
});
