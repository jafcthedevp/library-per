import { describe, expect, it } from "vitest";

import {
  PLACEHOLDER_CHAPTER,
  PLACEHOLDER_SEGMENT,
  withPlaceholder,
} from "@/lib/data/placeholder-params";
import { isBookSlug, isQuoteId } from "@/lib/domain/identifiers";
import { parseChapterParam } from "@/features/reader/reader-model";

describe("withPlaceholder", () => {
  it("devuelve los parámetros tal cual si hay alguno", () => {
    const params = [{ slug: "a" }, { slug: "b" }];
    expect(withPlaceholder(params, { slug: PLACEHOLDER_SEGMENT })).toEqual(
      params,
    );
  });

  it("devuelve solo el relleno si la lista está vacía", () => {
    expect(withPlaceholder([], { slug: PLACEHOLDER_SEGMENT })).toEqual([
      { slug: PLACEHOLDER_SEGMENT },
    ]);
  });

  it("el relleno nunca supera la validación de la URL (responde 404 sin consultar)", () => {
    expect(isBookSlug(PLACEHOLDER_SEGMENT)).toBe(false);
    expect(isQuoteId(PLACEHOLDER_SEGMENT)).toBe(false);
    expect(parseChapterParam(PLACEHOLDER_CHAPTER)).toBeNull();
  });
});
