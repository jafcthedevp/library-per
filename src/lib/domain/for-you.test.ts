import { describe, expect, it } from "vitest";

import {
  canRequestMore,
  feedReasonLabel,
  FOR_YOU_SEEN_LIMIT,
  isBookCategory,
  parseFavoriteCategories,
  parseSeenIds,
  withSeen,
  hasPersonalReason,
} from "@/lib/domain/for-you";
import type { FeedReason } from "@/lib/domain/types";

describe("isBookCategory", () => {
  it("acepta las seis categorías y nada más", () => {
    expect(isBookCategory("Poesía")).toBe(true);
    expect(isBookCategory("Romance")).toBe(true);
    expect(isBookCategory("poesía")).toBe(false);
    expect(isBookCategory("Fantasía")).toBe(false);
    expect(isBookCategory(3)).toBe(false);
  });
});

describe("parseFavoriteCategories", () => {
  it("ninguno es válido", () => {
    expect(parseFavoriteCategories([])).toEqual({ ok: true, categories: [] });
  });

  it("devuelve los elegidos en el orden de las categorías, sin repetir", () => {
    expect(parseFavoriteCategories(["Poesía", "Romance", "Poesía"])).toEqual({
      ok: true,
      categories: ["Romance", "Poesía"],
    });
  });

  it("acepta hasta 3", () => {
    expect(
      parseFavoriteCategories(["Crónica", "Narrativa", "Historias"]),
    ).toEqual({ ok: true, categories: ["Historias", "Narrativa", "Crónica"] });
  });

  it("rechaza más de 3", () => {
    expect(
      parseFavoriteCategories(["Romance", "Anécdotas", "Historias", "Poesía"]),
    ).toEqual({ ok: false, reason: "too-many" });
  });

  it("rechaza una categoría desconocida aunque sean pocas", () => {
    expect(parseFavoriteCategories(["Poesía", "Fantasía"])).toEqual({
      ok: false,
      reason: "unknown-category",
    });
  });
});

describe("parseSeenIds", () => {
  const ID = "6f1c2a8e-3b4d-4c5e-9f60-718293a4b5c6";

  it("acepta una lista de ids, también vacía", () => {
    expect(parseSeenIds([])).toEqual([]);
    expect(parseSeenIds([ID])).toEqual([ID]);
  });

  it("rechaza lo que no es una lista de ids", () => {
    expect(parseSeenIds(ID)).toBeNull();
    expect(parseSeenIds([ID, "otro"])).toBeNull();
    expect(parseSeenIds([3])).toBeNull();
    expect(parseSeenIds(null)).toBeNull();
  });

  it("rechaza más de los que acepta la base", () => {
    expect(
      parseSeenIds(Array.from({ length: FOR_YOU_SEEN_LIMIT + 1 }, () => ID)),
    ).toBeNull();
  });
});

describe("withSeen", () => {
  it("suma la página nueva sin repetir y conserva el orden", () => {
    expect(withSeen(["a", "b"], ["c", "a", "d"])).toEqual(["a", "b", "c", "d"]);
  });

  it("con nada visto devuelve la página", () => {
    expect(withSeen([], ["x"])).toEqual(["x"]);
  });
});

describe("canRequestMore", () => {
  it("pide más si la base tiene más y lo visto cabe en la petición", () => {
    expect(canRequestMore(20, true)).toBe(true);
    expect(canRequestMore(FOR_YOU_SEEN_LIMIT, true)).toBe(true);
  });

  it("no pide más si la base no tiene más", () => {
    expect(canRequestMore(20, false)).toBe(false);
  });

  it("no pide más si lo visto pasa del tope de la base", () => {
    expect(canRequestMore(FOR_YOU_SEEN_LIMIT + 1, true)).toBe(false);
  });
});

describe("feedReasonLabel", () => {
  const cases: readonly [FeedReason, string][] = [
    [{ kind: "following", username: "ana" }, "Porque sigues a @ana"],
    [{ kind: "liked-by", username: "luis" }, "Le gustó a @luis"],
    [{ kind: "category", category: "Poesía" }, "Porque te gusta Poesía"],
    [{ kind: "featured" }, "Destacado por el autor"],
    [{ kind: "popular" }, "Popular esta semana"],
    [{ kind: "new" }, "Nuevo"],
    [{ kind: "discover" }, "Para descubrir"],
  ];

  it.each(cases)("%o → %s", (reason, label) => {
    expect(feedReasonLabel(reason)).toBe(label);
  });
});

describe("hasPersonalReason", () => {
  it("seguir, Me gusta de un seguido o un género son señales propias", () => {
    expect(hasPersonalReason([{ kind: "following", username: "ana" }])).toBe(
      true,
    );
    expect(hasPersonalReason([{ kind: "liked-by", username: "luis" }])).toBe(
      true,
    );
    expect(
      hasPersonalReason([
        { kind: "popular" },
        { kind: "category", category: "Poesía" },
      ]),
    ).toBe(true);
  });

  it("destacado, popular, nuevo y para descubrir no lo son", () => {
    expect(
      hasPersonalReason([
        { kind: "featured" },
        { kind: "popular" },
        { kind: "new" },
        { kind: "discover" },
      ]),
    ).toBe(false);
  });

  it("sin Quotes, no hay señal", () => {
    expect(hasPersonalReason([])).toBe(false);
  });
});
