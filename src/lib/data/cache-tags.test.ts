import { describe, expect, it } from "vitest";
import {
  commentsTag,
  profileTag,
  quoteTag,
  reactionsTag,
  threadsTag,
  usernameTag,
} from "@/lib/data/cache-tags";

describe("etiquetas de caché de la comunidad", () => {
  it("separa los comentarios por destino", () => {
    expect(commentsTag({ kind: "book", bookSlug: "tradiciones" })).toBe(
      "comments:book:tradiciones",
    );
    expect(
      commentsTag({
        kind: "chapter",
        bookSlug: "tradiciones",
        chapterNumber: 3,
      }),
    ).toBe("comments:chapter:tradiciones:3");
    expect(
      commentsTag({
        kind: "quote",
        quoteId: "0b6c9a52-3f4e-4f1a-9a39-6c2a1f0e7d11",
      }),
    ).toBe("comments:quote:0b6c9a52-3f4e-4f1a-9a39-6c2a1f0e7d11");
    expect(
      commentsTag({
        kind: "thread",
        bookSlug: "tradiciones",
        threadId: "0b6c9a52-3f4e-4f1a-9a39-6c2a1f0e7d11",
      }),
    ).toBe("comments:thread:0b6c9a52-3f4e-4f1a-9a39-6c2a1f0e7d11");
  });

  it("el libro y uno de sus capítulos no comparten etiqueta", () => {
    expect(commentsTag({ kind: "book", bookSlug: "a" })).not.toBe(
      commentsTag({ kind: "chapter", bookSlug: "a", chapterNumber: 1 }),
    );
  });

  it("hilos y reacciones van por libro", () => {
    expect(threadsTag("tradiciones")).toBe("threads:tradiciones");
    expect(reactionsTag("tradiciones")).toBe("reactions:tradiciones");
  });
});

describe("etiqueta de caché de un Quote", () => {
  it("es distinta de la de sus comentarios", () => {
    const quoteId = "0b6c9a52-3f4e-4f1a-9a39-6c2a1f0e7d11";
    expect(quoteTag(quoteId)).toBe(`quote:${quoteId}`);
    expect(quoteTag(quoteId)).not.toBe(commentsTag({ kind: "quote", quoteId }));
  });
});

describe("etiquetas de caché de los perfiles", () => {
  it("separan el perfil por id y la búsqueda por @usuario", () => {
    expect(profileTag("0b6c9a52-3f4e-4f1a-9a39-6c2a1f0e7d11")).toBe(
      "profile:0b6c9a52-3f4e-4f1a-9a39-6c2a1f0e7d11",
    );
    expect(usernameTag("lucia")).toBe("username:lucia");
  });
});
