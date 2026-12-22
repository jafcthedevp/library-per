import { describe, expect, it } from "vitest";

import { feedItem, readerFeedItem } from "@/test/feed";
import {
  appendPage,
  positionLabel,
  quoteReadLink,
  shouldPrefetch,
  shownOwner,
  startThisBook,
  withQuoteLike,
  type FeedList,
} from "@/features/quotes/quote-feed-model";

function list(count: number, hasMore: boolean): FeedList {
  return {
    items: Array.from({ length: count }, (_, index) => feedItem(index + 1)),
    hasMore,
  };
}

describe("quoteReadLink", () => {
  it("un destacado va a su ancla del lector", () => {
    expect(quoteReadLink(feedItem(1))).toEqual({
      kind: "page",
      href: "/libros/a/leer/1#quote-q-1",
    });
  });

  it("uno de lector va a la frase con un fragmento de texto", () => {
    expect(quoteReadLink(readerFeedItem(2))).toEqual({
      kind: "text-fragment",
      href: "/libros/a/leer/2#:~:text=Fragmento%202",
    });
  });

  it("si el fragmento ya no está, lleva al inicio del capítulo", () => {
    expect(
      quoteReadLink({ ...readerFeedItem(1), fragmentMissing: true }),
    ).toEqual({ kind: "page", href: "/libros/a/leer/1" });
  });
});

describe("shownOwner", () => {
  it("muestra el @usuario de los Quotes de lectores", () => {
    expect(shownOwner(readerFeedItem(1))).toBe("ana");
  });

  it("los destacados del autor no lo llevan", () => {
    expect(shownOwner(feedItem(1))).toBeNull();
  });
});

describe("appendPage", () => {
  it("añade la página sin repetir y toma su hasMore", () => {
    const merged = appendPage(list(2, true), {
      items: [feedItem(2), feedItem(3)],
      hasMore: false,
    });
    expect(merged.items.map((item) => item.quoteId)).toEqual([
      "q-1",
      "q-2",
      "q-3",
    ]);
    expect(merged.hasMore).toBe(false);
  });
});

describe("shouldPrefetch", () => {
  it("pide más a 3 Quotes del final si la base tiene más", () => {
    expect(shouldPrefetch(list(20, true), 16)).toBe(false);
    expect(shouldPrefetch(list(20, true), 17)).toBe(true);
  });

  it("no pide más si la base no tiene más", () => {
    expect(shouldPrefetch(list(20, false), 19)).toBe(false);
  });
});

describe("startThisBook", () => {
  it("empieza por el Quote actual y espera el resto", () => {
    expect(startThisBook(feedItem(5))).toEqual({
      items: [feedItem(5)],
      hasMore: true,
    });
  });
});

describe("positionLabel", () => {
  it("sin el total mientras hay más", () => {
    expect(positionLabel(list(20, true), 0)).toBe("Fragmento 1");
  });

  it("con el total cuando ya no hay más", () => {
    expect(positionLabel(list(3, false), 2)).toBe("Fragmento 3 de 3");
  });
});

describe("withQuoteLike", () => {
  it("marca y quita sin repetir", () => {
    expect([...withQuoteLike(new Set(["q-1"]), "q-2", true)]).toEqual([
      "q-1",
      "q-2",
    ]);
    expect([...withQuoteLike(new Set(["q-1"]), "q-1", true)]).toEqual(["q-1"]);
    expect([...withQuoteLike(new Set(["q-1", "q-2"]), "q-1", false)]).toEqual([
      "q-2",
    ]);
    expect([...withQuoteLike(new Set(), "q-1", false)]).toEqual([]);
  });
});
