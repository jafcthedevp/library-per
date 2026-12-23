/**
 * Para ti contra la base REAL, como anónimo (`pnpm test:db`). Sin sesión, Para ti es
 * igual para todos y solo usa los motivos sin persona; lo privado (géneros, silenciadas,
 * "No me interesa") no devuelve nada y no se puede escribir. Con sesión lo prueba
 * `supabase/tests/0007_feed_para_ti.sql`.
 */
import { describe, expect, it } from "vitest";

import {
  queryForYou,
  queryHasFeedSignals,
  queryMutedAccounts,
  queryOwnFavoriteCategories,
} from "@/lib/data/feed-queries";
import {
  dismissQuote,
  muteAccount,
  saveFavoriteCategories,
  undoDismissQuote,
  unmuteAccount,
} from "@/lib/data/feed-writes";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";
import { FOR_YOU_PAGE_SIZE, FOR_YOU_SEEN_LIMIT } from "@/lib/domain/for-you";

const client = createAnonClient(readSupabasePublicEnv(process.env));

const MISSING = "00000000-0000-4000-8000-000000000007";
const PERMISSION_DENIED = "42501";
const ANONYMOUS_REASONS = ["featured", "popular", "new", "discover"];

async function bookIdBySlug(slug: string): Promise<string> {
  const { data, error } = await client
    .from("books")
    .select("id")
    .eq("slug", slug)
    .single();
  if (error) throw new Error(`bookIdBySlug: ${error.message}`);
  return data.id;
}

describe("Para ti como anónimo", () => {
  it("trae como mucho una página, con el orden de feed_for_you", async () => {
    const page = await queryForYou(client, { seen: [], bookId: null });
    expect(page.items.length).toBeLessThanOrEqual(FOR_YOU_PAGE_SIZE);

    const { data, error } = await client.rpc("feed_for_you", {
      p_limit: FOR_YOU_PAGE_SIZE,
    });
    expect(error).toBeNull();
    expect(page.items.map((item) => item.quote.id)).toEqual(
      (data ?? []).map((rank) => rank.quote_id),
    );
  });

  it("solo usa motivos que no nombran a nadie", async () => {
    const page = await queryForYou(client, { seen: [], bookId: null });
    for (const item of page.items) {
      expect(ANONYMOUS_REASONS).toContain(item.reason.kind);
      expect(item.isHidden).toBe(false);
      expect(item.fragmentMissing).toBe(false);
    }
  });

  it("lo ya visto no se repite en la página siguiente", async () => {
    const first = await queryForYou(client, { seen: [], bookId: null });
    const seen = first.items.map((item) => item.quote.id);
    const next = await queryForYou(client, { seen, bookId: null });
    const repeated = next.items.filter((item) => seen.includes(item.quote.id));
    expect(repeated).toEqual([]);
  });

  it("Este libro trae solo Quotes del libro pedido", async () => {
    const first = await queryForYou(client, { seen: [], bookId: null });
    const slug = first.items[0]?.book.slug ?? "los-heraldos-negros";
    const page = await queryForYou(client, {
      seen: [],
      bookId: await bookIdBySlug(slug),
    });
    for (const item of page.items) expect(item.book.slug).toBe(slug);
  });

  it("rechaza sin pedir a la base lo que la función no acepta", async () => {
    await expect(
      queryForYou(client, { seen: ["no-es-un-id"], bookId: null }),
    ).rejects.toThrow(RangeError);
    await expect(
      queryForYou(client, {
        seen: Array.from({ length: FOR_YOU_SEEN_LIMIT + 1 }, () => MISSING),
        bookId: null,
      }),
    ).rejects.toThrow(RangeError);
    await expect(
      queryForYou(client, { seen: [], bookId: "libro" }),
    ).rejects.toThrow(RangeError);
  });
});

describe("Lo privado de Para ti como anónimo", () => {
  it("no lee géneros ni cuentas silenciadas de nadie", async () => {
    expect(await queryOwnFavoriteCategories(client, MISSING)).toEqual([]);
    expect(await queryMutedAccounts(client, MISSING)).toEqual({
      items: [],
      hasMore: false,
    });
  });

  it("una cuenta sin actividad no tiene señales", async () => {
    expect(await queryHasFeedSignals(client, MISSING)).toBe(false);
  });

  it("no puede escribir: la base rechaza cada petición", async () => {
    const results = await Promise.all([
      saveFavoriteCategories(client, MISSING, ["Poesía"]),
      dismissQuote(client, MISSING),
      undoDismissQuote(client, MISSING, MISSING),
      muteAccount(client, MISSING),
      unmuteAccount(client, MISSING, MISSING),
    ]);
    for (const result of results) {
      expect(result).toMatchObject({
        ok: false,
        error: { code: PERMISSION_DENIED },
      });
    }
  });
});
