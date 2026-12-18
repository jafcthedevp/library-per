import { describe, expect, it } from "vitest";

import { isBookSlug, isQuoteId } from "@/lib/domain/identifiers";

describe("isBookSlug", () => {
  it.each(["tradiciones-peruanas", "libro-01", "a"])("acepta %j", (slug) => {
    expect(isBookSlug(slug)).toBe(true);
  });

  it.each([
    "",
    "Mayusculas",
    "-empieza",
    "termina-",
    "doble--guion",
    "con espacio",
    "_sin-datos",
    "ñandú",
    "a".repeat(121),
  ])("rechaza %j", (slug) => {
    expect(isBookSlug(slug)).toBe(false);
  });
});

describe("isQuoteId", () => {
  it("acepta un UUID en minúsculas", () => {
    expect(isQuoteId("0b6f8a52-3c1d-4e2f-9a7b-1c2d3e4f5a6b")).toBe(true);
  });

  it.each([
    "",
    "q-01",
    "0B6F8A52-3C1D-4E2F-9A7B-1C2D3E4F5A6B",
    "0b6f8a52-3c1d-4e2f-9a7b-1c2d3e4f5a6",
    "_sin-datos",
  ])("rechaza %j", (id) => {
    expect(isQuoteId(id)).toBe(false);
  });
});
