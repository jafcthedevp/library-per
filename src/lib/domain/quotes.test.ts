import { describe, expect, it } from "vitest";

import {
  isQuoteColor,
  normalizeQuoteNote,
  parseQuoteCursor,
  QUOTE_NOTE_MAX_LENGTH,
  QUOTE_PAGE_SIZE,
  toReaderQuotePage,
} from "@/lib/domain/quotes";
import { readerQuote } from "@/test/builders";

const QUOTE_ID = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c03";
const AT = "2026-12-20T10:00:00.123456+00:00";

describe("isQuoteColor", () => {
  it("acepta los colores de la tarjeta y nada más", () => {
    expect(isQuoteColor("vino")).toBe(true);
    expect(isQuoteColor("verde-azulado")).toBe(true);
    expect(isQuoteColor("indigo")).toBe(true);
    expect(isQuoteColor("Vino")).toBe(false);
    expect(isQuoteColor("#5A1F27")).toBe(false);
    expect(isQuoteColor(null)).toBe(false);
  });
});

describe("normalizeQuoteNote", () => {
  it("recorta y conserva los saltos de línea de dentro", () => {
    expect(normalizeQuoteNote("  Me gustó.\nMucho. \n")).toEqual({
      ok: true,
      note: "Me gustó.\nMucho.",
    });
  });

  it("vacía es sin nota", () => {
    expect(normalizeQuoteNote(" \n ")).toEqual({ ok: true, note: null });
  });

  it("cuenta caracteres como la base: un emoji es uno", () => {
    const note = "📖".repeat(QUOTE_NOTE_MAX_LENGTH);
    expect(normalizeQuoteNote(note)).toEqual({ ok: true, note });
    expect(normalizeQuoteNote(`${note}a`)).toEqual({
      ok: false,
      reason: "too-long",
    });
  });
});

describe("parseQuoteCursor", () => {
  it("lee un cursor bien formado y descarta lo que sobra", () => {
    expect(
      parseQuoteCursor({ createdAt: AT, quoteId: QUOTE_ID, extra: 1 }),
    ).toEqual({ createdAt: AT, quoteId: QUOTE_ID });
  });

  it("rechaza lo que no es un cursor", () => {
    expect(parseQuoteCursor(null)).toBeNull();
    expect(parseQuoteCursor("cursor")).toBeNull();
    expect(parseQuoteCursor({ createdAt: AT })).toBeNull();
    expect(parseQuoteCursor({ createdAt: 1, quoteId: QUOTE_ID })).toBeNull();
    expect(parseQuoteCursor({ createdAt: AT, quoteId: "1" })).toBeNull();
    expect(
      parseQuoteCursor({ createdAt: "2026-12-20", quoteId: QUOTE_ID }),
    ).toBeNull();
  });

  it("no deja pasar texto que cambie el filtro de PostgREST", () => {
    expect(
      parseQuoteCursor({
        createdAt: '2026-12-20T10:00:00Z",id.gt.0,(',
        quoteId: QUOTE_ID,
      }),
    ).toBeNull();
  });
});

describe("toReaderQuotePage", () => {
  const quotes = ["a", "b", "c"].map((id) => readerQuote(id));

  it("con una fila de más, sigue desde la última que se muestra", () => {
    const page = toReaderQuotePage(quotes, 2);
    expect(page.items.map((quote) => quote.id)).toEqual(["a", "b"]);
    expect(page.next).toEqual({
      createdAt: quotes[1]?.createdAt,
      quoteId: "b",
    });
  });

  it("si caben todas no hay más", () => {
    expect(toReaderQuotePage(quotes, 3).next).toBeNull();
    expect(toReaderQuotePage([])).toEqual({ items: [], next: null });
  });

  it("la página es de 20", () => {
    expect(QUOTE_PAGE_SIZE).toBe(20);
  });
});
