import { describe, expect, it } from "vitest";

import { reader, readerQuote } from "@/test/builders";
import { ANONYMOUS, member } from "@/test/community";
import { FRAGMENT_MISSING_NOTICE } from "@/features/quotes/quote-feed-model";
import {
  emptyProfileQuotes,
  HIDDEN_QUOTE_NOTICE,
  mergeReaderQuotes,
  quoteCommentsCloseHref,
  quoteCommentsNotice,
  quotePermissions,
  readerQuoteLink,
} from "@/features/quotes/reader-quote-model";

describe("mergeReaderQuotes", () => {
  it("añade al final sin repetir los que ya están", () => {
    const merged = mergeReaderQuotes(
      [readerQuote("a"), readerQuote("b")],
      [readerQuote("b"), readerQuote("c")],
    );
    expect(merged.map((quote) => quote.id)).toEqual(["a", "b", "c"]);
  });
});

describe("readerQuoteLink", () => {
  it("el de un lector baja hasta la frase con un fragmento de texto", () => {
    expect(readerQuoteLink(readerQuote("a", { text: "Era tarde" }))).toEqual({
      kind: "text-fragment",
      href: "/libros/amor-en-lima/leer/1#:~:text=Era%20tarde",
    });
  });

  it("el destacado va a su ancla del lector", () => {
    expect(readerQuoteLink(readerQuote("a", { isFeatured: true }))).toEqual({
      kind: "page",
      href: "/libros/amor-en-lima/leer/1#quote-a",
    });
  });

  it("si el fragmento ya no está va al inicio del capítulo", () => {
    expect(
      readerQuoteLink(
        readerQuote("a", { fragmentMissing: true, isFeatured: true }),
      ),
    ).toEqual({ kind: "page", href: "/libros/amor-en-lima/leer/1" });
  });
});

describe("quotePermissions", () => {
  const own = readerQuote("a", { owner: reader("yo") });
  const other = readerQuote("b", { owner: reader("otra") });

  it("sin sesión no hay acciones", () => {
    expect(quotePermissions(ANONYMOUS, other)).toEqual({
      remove: false,
      report: false,
    });
  });

  it("el dueño borra el suyo, esté o no destacado, y no lo reporta", () => {
    const expected = { remove: true, report: false };
    expect(quotePermissions(member(), own)).toEqual(expected);
    expect(quotePermissions(member(), { ...own, isFeatured: true })).toEqual(
      expected,
    );
  });

  it("los demás lectores reportan", () => {
    expect(quotePermissions(member(), other)).toEqual({
      remove: false,
      report: true,
    });
  });

  it("el autor borra los de lectores, no los destacados de otra persona", () => {
    const author = member({ isAuthor: true });
    expect(quotePermissions(author, other)).toEqual({
      remove: true,
      report: false,
    });
    expect(quotePermissions(author, { ...other, isFeatured: true })).toEqual({
      remove: false,
      report: false,
    });
  });
});

describe("página de comentarios de un Quote", () => {
  it("avisa si está oculto o si su párrafo ya no está", () => {
    expect(quoteCommentsNotice({ isHidden: true, fragmentMissing: true })).toBe(
      HIDDEN_QUOTE_NOTICE,
    );
    expect(
      quoteCommentsNotice({ isHidden: false, fragmentMissing: true }),
    ).toBe(FRAGMENT_MISSING_NOTICE);
    expect(
      quoteCommentsNotice({ isHidden: false, fragmentMissing: false }),
    ).toBeNull();
  });

  it("al cerrar vuelve al feed o al perfil de quien lo publicó", () => {
    const owner = { id: "p1", username: "lucia" };
    expect(quoteCommentsCloseHref({ isFeatured: true, owner })).toBe("/quotes");
    expect(quoteCommentsCloseHref({ isFeatured: false, owner })).toBe(
      "/@lucia",
    );
    expect(
      quoteCommentsCloseHref({
        isFeatured: false,
        owner: { id: "p1", username: null },
      }),
    ).toBe("/quotes");
  });
});

describe("emptyProfileQuotes", () => {
  it("a su dueño le dice cómo publicar el primero", () => {
    expect(emptyProfileQuotes(true)).toContain("Selecciona una frase");
    expect(emptyProfileQuotes(false)).toBe("Todavía no publicó ningún Quote.");
  });
});
