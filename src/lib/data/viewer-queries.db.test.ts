/**
 * Consultas de lo propio de cada persona contra la base REAL, como anónimo
 * (`pnpm test:db`). Las reacciones y los Me gusta se leen en público (RLS), así que el
 * anónimo puede ejecutarlas con un id cualquiera: comprueban que PostgREST acepta los
 * embebidos y filtros (un embebido mal resuelto falla aunque no haya datos) y que cada
 * una hace UNA petición. El filtro por usuario se comprueba con el id de nadie.
 */
import { beforeEach, describe, expect, it } from "vitest";

import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";
import {
  queryOwnCommentLikes,
  queryOwnFeedLikes,
  queryOwnQuoteLikes,
  queryOwnReaction,
} from "@/lib/data/viewer-queries";

const env = readSupabasePublicEnv(process.env);

let requests = 0;
const countingFetch: typeof fetch = (input, init) => {
  requests += 1;
  return fetch(input, init);
};
const client = createAnonClient(env, { fetch: countingFetch });

beforeEach(() => {
  requests = 0;
});

/** Un usuario que no existe: nada puede ser suyo. */
const NOBODY = "00000000-0000-4000-8000-000000000000";
const BOOK_SLUG = "tradiciones-peruanas";
const QUOTE_ID = "00000000-0000-4000-8000-000000000001";

describe("queryOwnReaction", () => {
  it("libro: sin reacción del usuario devuelve null en una petición", async () => {
    await expect(
      queryOwnReaction(client, NOBODY, { kind: "book", bookSlug: BOOK_SLUG }),
    ).resolves.toBeNull();
    expect(requests).toBe(1);
  });

  it("capítulo: sin reacción del usuario devuelve null en una petición", async () => {
    await expect(
      queryOwnReaction(client, NOBODY, {
        kind: "chapter",
        bookSlug: BOOK_SLUG,
        chapterNumber: 1,
      }),
    ).resolves.toBeNull();
    expect(requests).toBe(1);
  });
});

describe("queryOwnCommentLikes", () => {
  it.each([
    { kind: "book", bookSlug: BOOK_SLUG },
    { kind: "chapter", bookSlug: BOOK_SLUG, chapterNumber: 1 },
    { kind: "quote", quoteId: QUOTE_ID },
    { kind: "thread", bookSlug: BOOK_SLUG, threadId: QUOTE_ID },
  ] as const)("$kind: lista vacía en una petición", async (target) => {
    await expect(queryOwnCommentLikes(client, NOBODY, target)).resolves.toEqual(
      [],
    );
    expect(requests).toBe(1);
  });
});

describe("queryOwnFeedLikes", () => {
  it("lista vacía en una petición", async () => {
    await expect(queryOwnFeedLikes(client, NOBODY)).resolves.toEqual([]);
    expect(requests).toBe(1);
  });
});

describe("queryOwnQuoteLikes", () => {
  it("lista vacía en una petición", async () => {
    await expect(
      queryOwnQuoteLikes(client, NOBODY, [QUOTE_ID, NOBODY]),
    ).resolves.toEqual([]);
    expect(requests).toBe(1);
  });

  it("sin Quotes no pide nada", async () => {
    await expect(queryOwnQuoteLikes(client, NOBODY, [])).resolves.toEqual([]);
    expect(requests).toBe(0);
  });
});
