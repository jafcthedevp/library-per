import { describe, expect, it } from "vitest";

import { CatalogRowError } from "@/lib/data/catalog-mappers";
import { toReaderQuote, type ReaderQuoteRow } from "@/lib/data/quote-mappers";

const QUOTE_ID = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c03";
const OWNER_ID = "3c1f2a9b-8d4e-4b6a-9f0c-2e7d1a5b8c01";

function row(overrides: Partial<ReaderQuoteRow> = {}): ReaderQuoteRow {
  return {
    id: QUOTE_ID,
    text: "Era muy tarde",
    color: "indigo",
    note: "Me encantó.",
    created_at: "2026-12-20T10:00:00.123456+00:00",
    missing_since: null,
    hidden_at: null,
    feed_position: null,
    owner: {
      id: OWNER_ID,
      username: "lucia",
      display_name: "Lucía Ramos",
      initials: "LR",
      role: "reader",
    },
    chapter: {
      number: 3,
      book: { slug: "amor-en-lima", title: "Amor en Lima" },
    },
    likes: [{ count: 4 }],
    ...overrides,
  };
}

describe("toReaderQuote", () => {
  it("convierte un Quote con su dueño, su lugar y sus Me gusta", () => {
    expect(toReaderQuote(row())).toEqual({
      id: QUOTE_ID,
      bookSlug: "amor-en-lima",
      bookTitle: "Amor en Lima",
      chapterNumber: 3,
      text: "Era muy tarde",
      owner: {
        id: OWNER_ID,
        username: "lucia",
        displayName: "Lucía Ramos",
        initials: "LR",
        isAuthor: false,
      },
      color: "indigo",
      note: "Me encantó.",
      createdAt: "2026-12-20T10:00:00.123456+00:00",
      likeCount: 4,
      fragmentMissing: false,
      isHidden: false,
      isFeatured: false,
    });
  });

  it("dice si el fragmento ya no está, si está oculto o si el autor lo destaca", () => {
    const at = "2026-12-20T11:00:00+00:00";
    expect(toReaderQuote(row({ missing_since: at })).fragmentMissing).toBe(
      true,
    );
    expect(toReaderQuote(row({ hidden_at: at })).isHidden).toBe(true);
    expect(toReaderQuote(row({ feed_position: 1 })).isFeatured).toBe(true);
  });

  it("rechaza filas inválidas con su ruta", () => {
    expect(() => toReaderQuote(row({ color: "fucsia" }))).toThrow(
      CatalogRowError,
    );
    expect(() => toReaderQuote(row({ color: "fucsia" }), "quotes[2]")).toThrow(
      "quotes[2].color",
    );
    expect(() => toReaderQuote(row({ owner: null }))).toThrow("quote.owner");
    expect(() => toReaderQuote(row({ created_at: "ayer" }))).toThrow(
      "quote.created_at",
    );
    expect(() => toReaderQuote(row({ likes: [] }))).toThrow("quote.likes");
  });
});
