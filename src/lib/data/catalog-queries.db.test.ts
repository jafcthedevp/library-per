/**
 * Consultas del catálogo contra la base REAL de Supabase, como anónimo (`pnpm test:db`).
 * Solo leen. Comprueban que cada consulta es veraz con los datos cargados, que hace UNA
 * petición (sin N+1) y que `word_count` coincide con `countWords`.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";

import {
  queryAllBooks,
  queryBookBySlug,
  queryPublishedChapter,
  queryQuoteById,
  queryQuoteFeed,
  queryShelfBooks,
} from "@/lib/data/catalog-queries";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";
import { parseClassicBookFile } from "@/lib/classics/classic-book";
import { countWords } from "@/lib/domain/books";
import { parseChapterBlocks } from "@/lib/domain/chapter-blocks";

const env = readSupabasePublicEnv(process.env);

let requests: string[] = [];
const countingFetch: typeof fetch = (input, init) => {
  const url =
    input instanceof Request
      ? input.url
      : input instanceof URL
        ? input.href
        : input;
  requests.push(url);
  return fetch(input, init);
};
const client = createAnonClient(env, { fetch: countingFetch });

beforeEach(() => {
  requests = [];
});

/** Un clásico importado: su texto en git es la referencia de lo que se cargó. */
const REFERENCE_SLUG = "tradiciones-peruanas";
const reference = parseClassicBookFile(
  JSON.parse(readFileSync(`content/classics/${REFERENCE_SLUG}.json`, "utf8")),
);

describe("catálogo en Supabase (anónimo)", () => {
  it("los estantes traen solo sus libros, con capítulos publicados en orden y en una petición", async () => {
    const classics = await queryShelfBooks(client, "classics");
    expect(requests).toHaveLength(1);
    expect(classics.length).toBeGreaterThan(0);
    for (const book of classics) {
      expect(book.shelf).toBe("classics");
      expect(book.chapters.length).toBeGreaterThan(0);
      expect(book.chapters.every((c) => c.status === "publicado")).toBe(true);
      const numbers = book.chapters.map((c) => c.number);
      expect(numbers).toEqual(numbers.toSorted((a, b) => a - b));
    }
    const positions = classics.map((b) => b.number);
    expect(positions).toEqual(positions.toSorted((a, b) => a - b));

    requests = [];
    const mine = await queryShelfBooks(client, "mine");
    expect(requests).toHaveLength(1);
    expect(mine.every((b) => b.shelf === "mine")).toBe(true);
  });

  it("todos los libros = los dos estantes, en una petición", async () => {
    const all = await queryAllBooks(client);
    expect(requests).toHaveLength(1);
    const [mine, classics] = await Promise.all([
      queryShelfBooks(client, "mine"),
      queryShelfBooks(client, "classics"),
    ]);
    expect(all.map((b) => b.slug).toSorted()).toEqual(
      [...mine, ...classics].map((b) => b.slug).toSorted(),
    );
  });

  it("un libro por slug trae la lista de capítulos sin texto", async () => {
    const book = await queryBookBySlug(client, REFERENCE_SLUG);
    expect(requests).toHaveLength(1);
    expect(book?.shelf).toBe("classics");
    expect(book?.chapters.map((c) => c.number)).toEqual(
      reference.chapters.map((c) => c.number),
    );
    for (const chapter of book?.chapters ?? []) {
      expect(chapter).not.toHaveProperty("blocks");
    }
    await expect(queryBookBySlug(client, "no-existe")).resolves.toBeNull();
  });

  it("un capítulo trae su texto, la lista sin texto y su posición, en una petición", async () => {
    const first = reference.chapters[0];
    const second = reference.chapters[1];
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    if (!first || !second) return;

    const context = await queryPublishedChapter(
      client,
      REFERENCE_SLUG,
      second.number,
    );
    expect(requests).toHaveLength(1);
    expect(context?.position).toBe(2);
    expect(context?.chapter.title).toBe(second.title);
    expect(context?.chapter.blocks).toEqual(second.blocks);
    expect(context?.chapters).toHaveLength(reference.chapters.length);
    expect(context?.chapters.every((c) => !("blocks" in c))).toBe(true);
    expect(context?.book.chapters).toEqual(context?.chapters);

    await expect(
      queryPublishedChapter(client, REFERENCE_SLUG, 9999),
    ).resolves.toBeNull();
    await expect(
      queryPublishedChapter(client, "no-existe", 1),
    ).resolves.toBeNull();
  });

  it("un capítulo trae sus Quotes encontrados, en el orden del feed y en la misma petición", async () => {
    const feed = await queryQuoteFeed(client);
    const found = feed.find((item) => !item.fragmentMissing);
    const slug = found?.book.slug ?? REFERENCE_SLUG;
    const chapterNumber =
      found?.chapter.number ?? reference.chapters[0]?.number ?? 1;

    requests = [];
    const context = await queryPublishedChapter(client, slug, chapterNumber);
    expect(requests).toHaveLength(1);
    expect(context?.quotes).toEqual(
      feed
        .filter(
          (item) =>
            item.book.slug === slug &&
            item.chapter.number === chapterNumber &&
            !item.fragmentMissing,
        )
        .map(({ quote }) => ({ id: quote.id, text: quote.text })),
    );
  });

  it("el feed solo trae Quotes de capítulos publicados, en una petición", async () => {
    const feed = await queryQuoteFeed(client);
    expect(requests).toHaveLength(1);
    for (const { quote, book, chapter } of feed) {
      expect(quote.bookSlug).toBe(book.slug);
      expect(quote.chapterNumber).toBe(chapter.number);
      expect(chapter.status).toBe("publicado");
    }
    const [first] = feed;
    if (first) {
      await expect(
        queryQuoteById(client, first.quote.id),
      ).resolves.toMatchObject({ ...first, isFeatured: true, isHidden: false });
    }
    await expect(
      queryQuoteById(client, "00000000-0000-4000-8000-000000000000"),
    ).resolves.toBeNull();
  });

  it("el feed deja fuera los Quotes de lectores (sin posición)", async () => {
    const { count, error } = await client
      .from("quotes")
      .select("id", { count: "exact" })
      .not("feed_position", "is", null)
      .limit(0);
    expect(error).toBeNull();
    await expect(queryQuoteFeed(client)).resolves.toHaveLength(count ?? 0);
  });

  it("word_count coincide con countWords en todos los capítulos publicados", async () => {
    const { data, error } = await client
      .from("chapters")
      .select("number, word_count, blocks, book:books!inner(slug)")
      .order("book_id")
      .order("number");
    expect(error).toBeNull();
    expect(data?.length).toBeGreaterThan(0);
    const mismatches = (data ?? []).filter(
      (row) => row.word_count !== countWords(parseChapterBlocks(row.blocks)),
    );
    expect(mismatches.map((row) => `${row.book.slug} #${row.number}`)).toEqual(
      [],
    );
  });
});
