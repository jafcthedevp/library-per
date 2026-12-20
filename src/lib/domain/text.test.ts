import { describe, expect, it } from "vitest";

import { characterCount } from "@/lib/domain/text";

describe("characterCount", () => {
  it("cuenta puntos de código, como char_length de la base", () => {
    expect(characterCount("Hola 😀")).toBe(6);
    expect(characterCount("ñandú")).toBe(5);
    expect(characterCount("")).toBe(0);
  });
});
