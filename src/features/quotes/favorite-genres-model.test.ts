import { describe, expect, it } from "vitest";

import type { BookCategory } from "@/lib/domain/types";
import {
  isGenreLocked,
  toggleGenre,
} from "@/features/quotes/favorite-genres-model";

const three: ReadonlySet<BookCategory> = new Set([
  "Romance",
  "Poesía",
  "Crónica",
]);

describe("isGenreLocked", () => {
  it("con menos de 3 ninguno se bloquea", () => {
    expect(isGenreLocked(new Set(["Romance"]), "Poesía")).toBe(false);
  });

  it("con 3 se bloquean los no marcados", () => {
    expect(isGenreLocked(three, "Narrativa")).toBe(true);
  });

  it("con 3 los marcados se pueden desmarcar", () => {
    expect(isGenreLocked(three, "Poesía")).toBe(false);
  });
});

describe("toggleGenre", () => {
  it("marca y desmarca", () => {
    const one = toggleGenre(new Set(), "Romance");
    expect([...one]).toEqual(["Romance"]);
    expect(toggleGenre(one, "Romance").size).toBe(0);
  });

  it("no pasa de 3", () => {
    expect(toggleGenre(three, "Narrativa")).toEqual(three);
  });

  it("no cambia el conjunto original", () => {
    const original: ReadonlySet<BookCategory> = new Set(["Romance"]);
    toggleGenre(original, "Poesía");
    expect([...original]).toEqual(["Romance"]);
  });
});
