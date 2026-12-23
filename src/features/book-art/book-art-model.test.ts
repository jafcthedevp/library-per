import { describe, expect, it } from "vitest";

import { BOOK_CATEGORIES, type BookCategory } from "@/lib/domain/types";
import {
  type BookArtSource,
  composeBookArt,
  mixColors,
} from "@/features/book-art/book-art-model";

function source(category: BookCategory, number = 1): BookArtSource {
  return { category, number, coverColor: "#7A4A22" };
}

describe("mixColors", () => {
  it("va del primer color al segundo", () => {
    expect(mixColors("#000000", "#ffffff", 0)).toBe("rgb(0 0 0)");
    expect(mixColors("#000000", "#ffffff", 0.5)).toBe("rgb(128 128 128)");
    expect(mixColors("#000000", "#FFFFFF", 1)).toBe("rgb(255 255 255)");
  });

  it("rechaza un color que no es #rrggbb", () => {
    expect(() => mixColors("#fff", "#000000", 0.5)).toThrow(RangeError);
  });
});

describe("composeBookArt", () => {
  it("dibuja una escena distinta para cada categoría", () => {
    const scenes = BOOK_CATEGORIES.map((category) =>
      JSON.stringify(composeBookArt(source(category))),
    );
    expect(new Set(scenes).size).toBe(BOOK_CATEGORIES.length);
  });

  it.each(BOOK_CATEGORIES)("%s: el mismo libro da el mismo dibujo", (name) => {
    expect(composeBookArt(source(name, 7))).toEqual(
      composeBookArt(source(name, 7)),
    );
  });

  it.each(BOOK_CATEGORIES)("%s: sin coordenadas inválidas", (name) => {
    for (const number of [0, 1, 2, 3, 40]) {
      expect(JSON.stringify(composeBookArt(source(name, number)))).not.toMatch(
        /NaN|Infinity|undefined|null/u,
      );
    }
  });

  it("el número elige la variante de Narrativa", () => {
    const pieces = (number: number) =>
      composeBookArt(source("Narrativa", number)).nodes.length;
    expect(pieces(3)).not.toBe(pieces(1));
  });

  it("los colores salen de la portada", () => {
    const wine = composeBookArt({ ...source("Poesía"), coverColor: "#8C2F39" });
    expect(wine.sky).not.toEqual(composeBookArt(source("Poesía")).sky);
  });
});
