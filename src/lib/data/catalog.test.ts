import { describe, expect, it } from "vitest";
import {
  getBookBySlug,
  getPublishedChapter,
  getQuoteById,
  getQuoteFeed,
  getShelfBooks,
  getStudioChapter,
} from "@/lib/data/catalog";
import { publishedChapterParams } from "@/lib/data/static-params";

describe("catálogo (integración con los datos de maqueta)", () => {
  it("separa los estantes", async () => {
    const mine = await getShelfBooks("mine");
    const classics = await getShelfBooks("classics");
    expect(mine.length).toBeGreaterThan(0);
    expect(classics.length).toBeGreaterThan(0);
    expect(mine.every((b) => b.shelf === "mine")).toBe(true);
    expect(classics.every((b) => b.shelf === "classics")).toBe(true);
  });

  it("devuelve null para un libro que no existe", async () => {
    await expect(getBookBySlug("no-existe")).resolves.toBeNull();
  });

  it("no expone capítulos en borrador al lector", async () => {
    const book = await getBookBySlug("libro-01");
    const draft = book?.chapters.find((c) => c.status === "borrador");
    expect(draft).toBeDefined();
    if (!draft) return;
    await expect(
      getPublishedChapter("libro-01", draft.number),
    ).resolves.toBeNull();
  });

  it("calcula la posición del capítulo entre los publicados", async () => {
    const context = await getPublishedChapter("libro-01", 3);
    expect(context?.position).toBe(3);
    expect(context?.chapters.every((c) => c.status === "publicado")).toBe(true);
  });

  it("el feed solo trae Quotes de capítulos publicados y con su libro", async () => {
    const feed = await getQuoteFeed();
    expect(feed.length).toBeGreaterThan(0);
    for (const item of feed) {
      expect(item.book.slug).toBe(item.quote.bookSlug);
      expect(item.chapter.number).toBe(item.quote.chapterNumber);
      expect(item.chapter.status).toBe("publicado");
    }
  });

  it("cada Quote aparece dentro del texto de su capítulo", async () => {
    const feed = await getQuoteFeed();
    for (const { quote } of feed) {
      const context = await getPublishedChapter(
        quote.bookSlug,
        quote.chapterNumber,
      );
      expect(
        context?.chapter.blocks.some(
          (b) => b.kind === "quote" && b.quoteId === quote.id,
        ),
      ).toBe(true);
    }
  });

  it("la lista de capítulos de un libro no lleva el texto", async () => {
    const book = await getBookBySlug("libro-01");
    expect(book?.chapters.length).toBeGreaterThan(0);
    for (const chapter of book?.chapters ?? []) {
      expect(chapter).not.toHaveProperty("blocks");
      expect(chapter.wordCount).toBeGreaterThan(0);
    }
  });

  it("el feed trae el libro sin su lista de capítulos", async () => {
    const [first] = await getQuoteFeed();
    expect(first?.book).not.toHaveProperty("chapters");
  });

  it("busca un Quote por id", async () => {
    await expect(getQuoteById("q-01")).resolves.not.toBeNull();
    await expect(getQuoteById("no-existe")).resolves.toBeNull();
  });

  it("el Estudio solo abre libros propios, incluidos borradores", async () => {
    const own = await getStudioChapter("libro-01", 6);
    expect(own?.chapter.status).toBe("borrador");
    await expect(
      getStudioChapter("tradiciones-peruanas", 1),
    ).resolves.toBeNull();
  });

  it("los parámetros estáticos cubren solo capítulos publicados", async () => {
    const params = await publishedChapterParams();
    const resolved = await Promise.all(
      params.map(({ slug, capitulo }) =>
        getPublishedChapter(slug, Number(capitulo)),
      ),
    );
    expect(resolved.every((context) => context !== null)).toBe(true);
  });
});
