/**
 * Consultas de la comunidad contra la base REAL de Supabase, como anónimo
 * (`pnpm test:db`). Solo leen. Comprueban que PostgREST acepta cada consulta (un
 * embebido mal resuelto falla aunque no haya datos), que hace UNA petición y que lo
 * que devuelve cumple el orden y los límites de la spec, haya o no comentarios.
 */
import { beforeEach, describe, expect, it } from "vitest";

import {
  queryComments,
  queryReactionCounts,
  queryThread,
  queryThreads,
} from "@/lib/data/community-queries";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";
import { COMMUNITY_LIST_LIMIT } from "@/lib/domain/limited-list";
import {
  REACTION_KINDS,
  type Comment,
  type LimitedList,
} from "@/lib/domain/types";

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

const BOOK_SLUG = "tradiciones-peruanas";
const MISSING_SLUG = "libro-que-no-existe";
const MISSING_QUOTE_ID = "00000000-0000-4000-8000-000000000000";

/** Fijados primero; dentro de cada grupo, del más nuevo al más antiguo. */
function expectRootOrder(comments: readonly Comment[]): void {
  for (let i = 1; i < comments.length; i++) {
    const previous = comments[i - 1];
    const current = comments[i];
    if (!previous || !current) throw new Error(`falta el comentario ${i}`);
    if (previous.pinned !== current.pinned) {
      expect(previous.pinned).toBe(true);
    } else {
      expect(Date.parse(previous.createdAt)).toBeGreaterThanOrEqual(
        Date.parse(current.createdAt),
      );
    }
  }
}

function expectValidList(list: LimitedList<Comment>): void {
  expect(list.items.length).toBeLessThanOrEqual(COMMUNITY_LIST_LIMIT);
  if (list.hasMore) expect(list.items).toHaveLength(COMMUNITY_LIST_LIMIT);
  expectRootOrder(list.items);
  for (const comment of list.items) {
    const times = comment.replies.map((reply) => Date.parse(reply.createdAt));
    expect(times).toEqual(times.toSorted((a, b) => a - b));
    for (const reply of comment.replies) expect(reply.replies).toEqual([]);
  }
}

describe("comunidad en Supabase (anónimo)", () => {
  it("los comentarios de un libro llegan en una petición, en orden y con límite", async () => {
    const list = await queryComments(client, {
      kind: "book",
      bookSlug: BOOK_SLUG,
    });
    expect(requests).toHaveLength(1);
    expectValidList(list);
  });

  it("los comentarios de un capítulo llegan en una petición, en orden y con límite", async () => {
    const list = await queryComments(client, {
      kind: "chapter",
      bookSlug: BOOK_SLUG,
      chapterNumber: 1,
    });
    expect(requests).toHaveLength(1);
    expectValidList(list);
  });

  it("un Quote o un libro inexistentes no tienen comentarios", async () => {
    const ofQuote = await queryComments(client, {
      kind: "quote",
      quoteId: MISSING_QUOTE_ID,
    });
    const ofBook = await queryComments(client, {
      kind: "book",
      bookSlug: MISSING_SLUG,
    });
    expect(requests).toHaveLength(2);
    expect(ofQuote).toEqual({ items: [], hasMore: false });
    expect(ofBook).toEqual({ items: [], hasMore: false });
  });

  it("los hilos de un libro llegan en una petición y con límite", async () => {
    const threads = await queryThreads(client, BOOK_SLUG);
    expect(requests).toHaveLength(1);
    expect(threads.items.length).toBeLessThanOrEqual(COMMUNITY_LIST_LIMIT);
    if (threads.hasMore) {
      expect(threads.items).toHaveLength(COMMUNITY_LIST_LIMIT);
    }
    expect(await queryThreads(client, MISSING_SLUG)).toEqual({
      items: [],
      hasMore: false,
    });
  });

  it("un hilo inexistente: sin detalle y sin respuestas, una petición cada uno", async () => {
    await expect(
      queryThread(client, BOOK_SLUG, MISSING_QUOTE_ID),
    ).resolves.toBeNull();
    expect(requests).toHaveLength(1);
    const replies = await queryComments(client, {
      kind: "thread",
      bookSlug: BOOK_SLUG,
      threadId: MISSING_QUOTE_ID,
    });
    expect(requests).toHaveLength(2);
    expect(replies).toEqual({ items: [], hasMore: false });
  });

  it("un hilo existente llega con su libro; con otro libro no", async () => {
    const [first] = (await queryThreads(client, BOOK_SLUG)).items;
    // Sin hilos publicados en la base no hay nada más que comprobar aquí.
    if (first === undefined) return;
    requests = [];
    const detail = await queryThread(client, BOOK_SLUG, first.id);
    expect(requests).toHaveLength(1);
    expect(detail?.id).toBe(first.id);
    expect(detail?.topic).toBe(first.topic);
    expectValidList(
      await queryComments(client, {
        kind: "thread",
        bookSlug: BOOK_SLUG,
        threadId: first.id,
      }),
    );
    await expect(
      queryThread(client, MISSING_SLUG, first.id),
    ).resolves.toBeNull();
  });

  it("el recuento de reacciones se calcula en la base en una petición", async () => {
    const counts = await queryReactionCounts(client, BOOK_SLUG);
    expect(requests).toHaveLength(1);
    for (const kind of REACTION_KINDS) {
      expect(Number.isInteger(counts[kind])).toBe(true);
      expect(counts[kind]).toBeGreaterThanOrEqual(0);
    }
    expect(await queryReactionCounts(client, MISSING_SLUG)).toEqual({
      "Me encantó": 0,
      "Me hizo reír": 0,
      "Me dejó pensando": 0,
    });
  });
});
