import { describe, expect, it } from "vitest";

import type { FeedReason, Viewer } from "@/lib/domain/types";
import { es } from "@/lib/i18n/dictionaries/es";
import { ANONYMOUS, member } from "@/test/community";
import { feedItem, readerFeedItem } from "@/test/feed";
import {
  appendPage,
  feedMenuOptions,
  feedReasonLabel,
  isQuoteCommentsPath,
  withoutOwner,
  withPage,
  positionLabel,
  quoteReadLink,
  quoteTextSize,
  shouldPrefetch,
  shownOwner,
  sourceLabel,
  stageCards,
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
    expect(positionLabel(list(20, true), 0, es.quotes)).toBe("Quote 1");
  });

  it("con el total cuando ya no hay más", () => {
    expect(positionLabel(list(3, false), 2, es.quotes)).toBe("Quote 3 de 3");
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

describe("withPage", () => {
  const tab = { list: list(2, true), index: 1 };

  it("avanza si se pidió y llegó algo nuevo", () => {
    const next = withPage(tab, { items: [feedItem(3)], hasMore: false }, true);
    expect(next.index).toBe(2);
    expect(next.list.hasMore).toBe(false);
  });

  it("no avanza si la página no trajo nada nuevo", () => {
    expect(
      withPage(tab, { items: [feedItem(2)], hasMore: true }, true).index,
    ).toBe(1);
  });

  it("no avanza si no se pidió", () => {
    expect(
      withPage(tab, { items: [feedItem(3)], hasMore: true }, false).index,
    ).toBe(1);
  });
});

describe("withoutOwner", () => {
  const items = [
    feedItem(1),
    readerFeedItem(2),
    feedItem(3),
    readerFeedItem(4),
    feedItem(5),
  ];

  it("quita sus Quotes y queda en el siguiente que no es suyo", () => {
    const next = withoutOwner(
      { list: { items, hasMore: true }, index: 3 },
      "ana",
    );
    expect(next.list.items.map((item) => item.quoteId)).toEqual([
      "q-1",
      "q-3",
      "q-5",
    ]);
    expect(next.list.items[next.index]?.quoteId).toBe("q-5");
    expect(next.list.hasMore).toBe(true);
  });

  it("si era el último, queda al final", () => {
    const next = withoutOwner(
      {
        list: { items: [feedItem(1), readerFeedItem(2)], hasMore: false },
        index: 1,
      },
      "ana",
    );
    expect(next.index).toBe(1);
    expect(next.list.items).toHaveLength(1);
  });
});

describe("feedMenuOptions", () => {
  const reader: Viewer = member({ id: "luis" });

  it("sin sesión no hay menú", () => {
    expect(feedMenuOptions(ANONYMOUS, readerFeedItem(1))).toEqual({
      dismiss: false,
      muteUsername: null,
      report: false,
    });
  });

  it("en un Quote propio no hay menú", () => {
    expect(feedMenuOptions(member({ id: "ana" }), readerFeedItem(1))).toEqual({
      dismiss: false,
      muteUsername: null,
      report: false,
    });
  });

  it("en uno de otra lectora: no me interesa, silenciar y reportar", () => {
    expect(feedMenuOptions(reader, readerFeedItem(1))).toEqual({
      dismiss: true,
      muteUsername: "ana",
      report: true,
    });
  });

  it("en un destacado no se ofrece silenciar", () => {
    expect(feedMenuOptions(reader, feedItem(1)).muteUsername).toBeNull();
  });

  it("el autor no reporta: modera", () => {
    expect(
      feedMenuOptions(
        member({ id: "autor-2", isAuthor: true }),
        readerFeedItem(1),
      ).report,
    ).toBe(false);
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
    expect(feedReasonLabel(reason, es)).toBe(label);
  });
});

describe("sourceLabel", () => {
  it("dice el libro, la categoría y el capítulo", () => {
    expect(sourceLabel(feedItem(2), es)).toBe("Libro 01 · Romance · Cap. 2");
  });
});

describe("stageCards", () => {
  const places = (count: number, index: number, hasMore = false) =>
    stageCards({ list: list(count, hasMore), index }).map(
      ({ key, place }) => `${place}:${key}`,
    );

  it("en medio, el actual con dos a cada lado", () => {
    expect(places(5, 2)).toEqual([
      "before:q-1",
      "previous:q-2",
      "current:q-3",
      "next:q-4",
      "after:q-5",
    ]);
  });

  it("en el primero no hay anterior", () => {
    expect(places(3, 0)).toEqual(["current:q-1", "next:q-2", "after:q-3"]);
  });

  it("tras el último hay una tarjeta sin Quote", () => {
    expect(places(2, 1)).toEqual(["previous:q-1", "current:q-2", "next:fin"]);
    expect(places(1, 0, true)).toEqual(["current:q-1", "next:fin"]);
  });
});

describe("quoteTextSize", () => {
  it.each([
    [79, "short"],
    [80, "medium"],
    [159, "medium"],
    [160, "long"],
    [280, "long"],
  ] as const)("%i caracteres → %s", (length, size) => {
    expect(quoteTextSize("a".repeat(length))).toBe(size);
  });
});

describe("isQuoteCommentsPath", () => {
  it.each([
    ["/quotes/q-1/comentarios", true],
    ["/quotes", false],
    ["/quotes/siguiendo", false],
    ["/libros/a/leer/1/comentarios", false],
  ])("%s → %s", (pathname, expected) => {
    expect(isQuoteCommentsPath(pathname)).toBe(expected);
  });
});
