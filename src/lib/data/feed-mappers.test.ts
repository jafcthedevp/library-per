import { describe, expect, it } from "vitest";

import { CatalogRowError, type BookRow } from "@/lib/data/catalog-mappers";
import {
  toFeedReason,
  toForYouQuotes,
  type ForYouQuoteRow,
  type ForYouRankRow,
} from "@/lib/data/feed-mappers";

const book: BookRow = {
  id: "b1",
  slug: "los-heraldos-negros",
  shelf: "classics",
  position: 2,
  title: "Los heraldos negros",
  hook: null,
  synopsis: "Poemas",
  category: "Poesía",
  cover_color: "#2F3A4A",
  status: "completo",
  updated_at: "2026-12-17T08:34:07.010204+00:00",
  classic_author_name: "César Vallejo",
  classic_author_born: 1892,
  classic_author_died: 1938,
  source_url: "https://es.wikisource.org/wiki/Los_heraldos_negros",
  source_revision: 1,
};

function quoteRow(id: string, note: string | null = null): ForYouQuoteRow {
  return {
    id,
    text: `Fragmento ${id}`,
    missing_since: null,
    feed_position: null,
    hidden_at: null,
    note,
    owner: { id: "p1", username: "ana" },
    chapter: {
      number: 1,
      title: "Uno",
      status: "publicado",
      word_count: 10,
      book,
    },
  };
}

function rank(
  quoteId: string,
  reason: string,
  detail: string | null = null,
): ForYouRankRow {
  return { quote_id: quoteId, reason, reason_detail: detail };
}

describe("toFeedReason", () => {
  it("convierte los motivos con persona", () => {
    expect(toFeedReason(rank("q", "following", "ana"))).toEqual({
      kind: "following",
      username: "ana",
    });
    expect(toFeedReason(rank("q", "liked_by", "luis"))).toEqual({
      kind: "liked-by",
      username: "luis",
    });
  });

  it("convierte la afinidad con su categoría", () => {
    expect(toFeedReason(rank("q", "category", "Poesía"))).toEqual({
      kind: "category",
      category: "Poesía",
    });
  });

  it.each(["featured", "popular", "new", "discover"] as const)(
    "convierte %s sin detalle",
    (kind) => {
      expect(toFeedReason(rank("q", kind))).toEqual({ kind });
    },
  );

  it("un motivo con persona sin @usuario es una fila inválida", () => {
    expect(() => toFeedReason(rank("q", "following"))).toThrow(CatalogRowError);
    expect(() => toFeedReason(rank("q", "liked_by", ""))).toThrow(
      "rank.reason_detail",
    );
  });

  it("una categoría desconocida es una fila inválida", () => {
    expect(() => toFeedReason(rank("q", "category", "Fantasía"))).toThrow(
      "categoría desconocida: Fantasía",
    );
  });

  it("un motivo desconocido es una fila inválida", () => {
    expect(() => toFeedReason(rank("q", "trending"), "ranks[3]")).toThrow(
      "ranks[3].reason: motivo desconocido: trending",
    );
  });
});

describe("toForYouQuotes", () => {
  it("respeta el orden de feed_for_you y añade la nota y el motivo", () => {
    const quotes = toForYouQuotes(
      [rank("q2", "popular"), rank("q1", "following", "ana")],
      [quoteRow("q1", "Me encantó"), quoteRow("q2")],
    );
    expect(quotes.map((quote) => quote.quote.id)).toEqual(["q2", "q1"]);
    expect(quotes[1]?.note).toBe("Me encantó");
    expect(quotes[1]?.reason).toEqual({ kind: "following", username: "ana" });
    expect(quotes[0]?.owner).toEqual({ id: "p1", username: "ana" });
    expect(quotes[0]?.book.slug).toBe("los-heraldos-negros");
  });

  it("salta el Quote que ya no llegó en la segunda petición", () => {
    const quotes = toForYouQuotes(
      [rank("q1", "new"), rank("borrado", "new"), rank("q2", "new")],
      [quoteRow("q1"), quoteRow("q2")],
    );
    expect(quotes.map((quote) => quote.quote.id)).toEqual(["q1", "q2"]);
  });

  it("un Quote con un motivo inválido no se descarta: lanza", () => {
    expect(() =>
      toForYouQuotes([rank("q1", "category")], [quoteRow("q1")]),
    ).toThrow(CatalogRowError);
  });
});
