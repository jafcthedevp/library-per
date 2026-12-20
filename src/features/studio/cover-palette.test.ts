import { describe, expect, it } from "vitest";

import { COVER_PALETTE, coverColorById } from "@/features/studio/cover-palette";

/** Luminancia relativa de WCAG 2.2 de un color `#RRGGBB`. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastWithWhite(hex: string): number {
  return (1 + 0.05) / (luminance(hex) + 0.05);
}

describe("COVER_PALETTE", () => {
  it.each(COVER_PALETTE.map((cover) => [cover.name, cover.color]))(
    "%s tiene contraste de al menos 4,5:1 con el texto blanco",
    (_, color) => {
      expect(contrastWithWhite(color)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("cada color tiene un id y un nombre únicos", () => {
    const ids = COVER_PALETTE.map((cover) => cover.id);
    const names = COVER_PALETTE.map((cover) => cover.name);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(names).size).toBe(names.length);
  });

  it("los colores cumplen el formato que exige la base (#RRGGBB)", () => {
    for (const cover of COVER_PALETTE) {
      expect(cover.color).toMatch(/^#[0-9A-F]{6}$/u);
    }
  });
});

describe("coverColorById", () => {
  it("encuentra un color por su id", () => {
    expect(coverColorById("ciruela")).toEqual({
      id: "ciruela",
      name: "Ciruela",
      color: "#5E3A6E",
    });
  });

  it("devuelve null con un id que no es de la paleta", () => {
    expect(coverColorById("#FF0000")).toBeNull();
    expect(coverColorById("")).toBeNull();
  });
});
