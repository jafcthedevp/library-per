import { describe, expect, it } from "vitest";

import {
  isBookSlug,
  isChapterNumber,
  isQuoteId,
  isReactionKind,
  isTimestamp,
  isUuid,
  isValidCommentTarget,
  isValidReactionTarget,
  parseReactionTarget,
} from "@/lib/domain/identifiers";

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

describe("isChapterNumber", () => {
  it.each([1, 12, 9999])("acepta %j", (value) => {
    expect(isChapterNumber(value)).toBe(true);
  });

  it.each([0, -1, 1.5, 10000, Number.NaN, Number.POSITIVE_INFINITY])(
    "rechaza %j",
    (value) => {
      expect(isChapterNumber(value)).toBe(false);
    },
  );
});

const QUOTE_ID = "0b6f8a52-3c1d-4e2f-9a7b-1c2d3e4f5a6b";

describe("isValidCommentTarget", () => {
  it("acepta un libro, un capítulo y un Quote bien formados", () => {
    expect(
      isValidCommentTarget({ kind: "book", bookSlug: "tradiciones-peruanas" }),
    ).toBe(true);
    expect(
      isValidCommentTarget({
        kind: "chapter",
        bookSlug: "tradiciones-peruanas",
        chapterNumber: 3,
      }),
    ).toBe(true);
    expect(isValidCommentTarget({ kind: "quote", quoteId: QUOTE_ID })).toBe(
      true,
    );
  });

  it("rechaza slugs, números de capítulo e ids mal formados", () => {
    expect(isValidCommentTarget({ kind: "book", bookSlug: "_sin-datos" })).toBe(
      false,
    );
    expect(
      isValidCommentTarget({
        kind: "chapter",
        bookSlug: "tradiciones-peruanas",
        chapterNumber: 0,
      }),
    ).toBe(false);
    expect(
      isValidCommentTarget({ kind: "quote", quoteId: QUOTE_ID.toUpperCase() }),
    ).toBe(false);
  });

  it("un hilo necesita un slug y un id bien formados", () => {
    expect(
      isValidCommentTarget({
        kind: "thread",
        bookSlug: "tradiciones-peruanas",
        threadId: QUOTE_ID,
      }),
    ).toBe(true);
    expect(
      isValidCommentTarget({
        kind: "thread",
        bookSlug: "_sin-datos",
        threadId: QUOTE_ID,
      }),
    ).toBe(false);
    expect(
      isValidCommentTarget({
        kind: "thread",
        bookSlug: "tradiciones-peruanas",
        threadId: "no-es-uuid",
      }),
    ).toBe(false);
  });
});

describe("isValidReactionTarget", () => {
  it("acepta un libro y un capítulo bien formados", () => {
    expect(isValidReactionTarget({ kind: "book", bookSlug: "a" })).toBe(true);
    expect(
      isValidReactionTarget({
        kind: "chapter",
        bookSlug: "a",
        chapterNumber: 1,
      }),
    ).toBe(true);
  });

  it("rechaza un capítulo sin número válido o un slug inválido", () => {
    expect(
      isValidReactionTarget({
        kind: "chapter",
        bookSlug: "a",
        chapterNumber: 2.5,
      }),
    ).toBe(false);
    expect(isValidReactionTarget({ kind: "book", bookSlug: "" })).toBe(false);
  });
});

describe("isUuid", () => {
  it("acepta un UUID en minúsculas y rechaza lo demás", () => {
    expect(isUuid(QUOTE_ID)).toBe(true);
    expect(isUuid(QUOTE_ID.toUpperCase())).toBe(false);
    expect(isUuid("")).toBe(false);
  });
});

describe("isReactionKind", () => {
  it("acepta solo las reacciones que existen", () => {
    expect(isReactionKind("Me encantó")).toBe(true);
    expect(isReactionKind("Me dejó pensando")).toBe(true);
    expect(isReactionKind("me encantó")).toBe(false);
    expect(isReactionKind("")).toBe(false);
    expect(isReactionKind(null)).toBe(false);
    expect(isReactionKind(1)).toBe(false);
  });
});

describe("parseReactionTarget", () => {
  it("lee un libro o un capítulo bien formados", () => {
    expect(
      parseReactionTarget({ kind: "book", bookSlug: "tradiciones-peruanas" }),
    ).toEqual({ kind: "book", bookSlug: "tradiciones-peruanas" });
    expect(
      parseReactionTarget({ kind: "chapter", bookSlug: "a", chapterNumber: 3 }),
    ).toEqual({ kind: "chapter", bookSlug: "a", chapterNumber: 3 });
  });

  it("rechaza lo que no es un objeto o no tiene un tipo conocido", () => {
    expect(parseReactionTarget(null)).toBeNull();
    expect(parseReactionTarget("libro")).toBeNull();
    expect(parseReactionTarget({ bookSlug: "a" })).toBeNull();
    expect(parseReactionTarget({ kind: "quote", quoteId: "x" })).toBeNull();
  });

  it("rechaza identificadores mal formados o de otro tipo", () => {
    expect(parseReactionTarget({ kind: "book", bookSlug: "A B" })).toBeNull();
    expect(parseReactionTarget({ kind: "book", bookSlug: 7 })).toBeNull();
    expect(
      parseReactionTarget({ kind: "chapter", bookSlug: "a", chapterNumber: 0 }),
    ).toBeNull();
    expect(
      parseReactionTarget({
        kind: "chapter",
        bookSlug: "a",
        chapterNumber: "2",
      }),
    ).toBeNull();
  });

  it("rechaza campos de más o que faltan", () => {
    expect(
      parseReactionTarget({ kind: "book", bookSlug: "a", chapterNumber: 1 }),
    ).toBeNull();
    expect(parseReactionTarget({ kind: "chapter", bookSlug: "a" })).toBeNull();
    expect(parseReactionTarget({ kind: "book" })).toBeNull();
  });
});

describe("isTimestamp", () => {
  it.each([
    "2026-12-19T23:55:56.123456+00:00",
    "2026-12-19T23:55:56+00:00",
    "2026-12-19T23:55:56.1Z",
    "2026-12-19T18:55:56.5-05:00",
  ])("acepta %j", (value) => {
    expect(isTimestamp(value)).toBe(true);
  });

  it.each([
    "",
    "2026-12-19",
    "2026-12-19 23:55:56+00",
    "2026-12-19T23:55:56",
    "2026-12-19T23:55:56.1234567+00:00",
    "2026-13-40T23:55:56+00:00",
    "ayer",
  ])("rechaza %j", (value) => {
    expect(isTimestamp(value)).toBe(false);
  });
});
