import { describe, expect, it } from "vitest";
import {
  nextIndex,
  visibleItems,
  withQuoteLike,
  type FeedItem,
} from "@/features/quotes/quote-feed-model";

function item(quoteId: string, bookSlug: string): FeedItem {
  return {
    quoteId,
    text: quoteId,
    bookSlug,
    bookTitle: bookSlug,
    bookNumberLabel: "01",
    category: "Romance",
    chapterNumber: 1,
    chapterTitle: "Cap",
    coverColor: "#000000",
  };
}

const feed = [item("q1", "a"), item("q2", "b"), item("q3", "a")];

describe("visibleItems", () => {
  it("Para ti muestra todo el feed", () => {
    expect(visibleItems(feed, "for-you", "a")).toHaveLength(3);
  });

  it("Este libro filtra por el libro ancla", () => {
    expect(visibleItems(feed, "this-book", "a").map((i) => i.quoteId)).toEqual([
      "q1",
      "q3",
    ]);
  });

  it("sin libro ancla muestra todo", () => {
    expect(visibleItems(feed, "this-book", null)).toHaveLength(3);
  });
});

describe("nextIndex", () => {
  it("avanza y vuelve al inicio", () => {
    expect(nextIndex(0, 3)).toBe(1);
    expect(nextIndex(2, 3)).toBe(0);
    expect(nextIndex(0, 0)).toBe(0);
  });
});

describe("withQuoteLike", () => {
  it("marca un Quote sin repetirlo", () => {
    expect(withQuoteLike(["q-1"], "q-2", true)).toEqual(["q-1", "q-2"]);
    expect(withQuoteLike(["q-1"], "q-1", true)).toEqual(["q-1"]);
  });

  it("quita el Me gusta y deja los demás", () => {
    expect(withQuoteLike(["q-1", "q-2"], "q-1", false)).toEqual(["q-2"]);
    expect(withQuoteLike([], "q-1", false)).toEqual([]);
  });
});
