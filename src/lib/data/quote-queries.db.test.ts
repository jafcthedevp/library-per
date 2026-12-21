/**
 * Quotes por persona contra la base REAL, como anónimo (`pnpm test:db`). Leer los de un
 * perfil es público; publicar, borrar, reportar, volver a mostrar y Siguiendo exigen
 * sesión: cada petición debe llegar a la base y ser rechazada (42501), lo que demuestra
 * que PostgREST acepta las columnas y los embebidos. Con sesión lo prueba
 * `supabase/tests/0006_quotes_de_lectores.sql`.
 */
import { describe, expect, it } from "vitest";

import { CatalogQueryError } from "@/lib/data/catalog-queries";
import {
  queryFollowingQuotes,
  queryHiddenQuotes,
  queryProfileQuotes,
} from "@/lib/data/quote-queries";
import {
  deleteQuote,
  insertQuoteReport,
  publishQuote,
  unhideQuote,
} from "@/lib/data/quote-writes";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";
import { QUOTE_PAGE_SIZE } from "@/lib/domain/quotes";

const client = createAnonClient(readSupabasePublicEnv(process.env));

const MISSING = "00000000-0000-4000-8000-000000000006";
const PERMISSION_DENIED = "42501";
const CURSOR = {
  createdAt: "2000-01-01T00:00:00.000001+00:00",
  quoteId: MISSING,
};

/** El perfil del autor: siempre existe y es quien puede tener Quotes desde el inicio. */
async function authorId(): Promise<string> {
  const { data, error } = await client
    .from("profiles")
    .select("id")
    .eq("role", "author")
    .order("created_at")
    .limit(1)
    .single();
  if (error) throw new Error(`authorId: ${error.message}`);
  return data.id;
}

describe("Quotes de un perfil como anónimo", () => {
  it("trae como mucho una página, de lo más nuevo a lo más antiguo", async () => {
    const id = await authorId();
    const { count, error } = await client
      .from("quotes")
      .select("id", { count: "exact" })
      .eq("owner_id", id)
      .limit(0);
    expect(error).toBeNull();
    const total = count ?? 0;

    const page = await queryProfileQuotes(client, id, null);
    expect(page.items).toHaveLength(Math.min(total, QUOTE_PAGE_SIZE));
    expect(page.next === null).toBe(total <= QUOTE_PAGE_SIZE);
    expect(page.items.every((quote) => quote.owner.id === id)).toBe(true);
    expect(page.items.some((quote) => quote.isHidden)).toBe(false);
    const dates = page.items.map((quote) => Date.parse(quote.createdAt));
    expect(dates).toEqual([...dates].sort((a, b) => b - a));
  });

  it("acepta el filtro del cursor (keyset)", async () => {
    await expect(
      queryProfileQuotes(client, await authorId(), CURSOR),
    ).resolves.toEqual({ items: [], next: null });
  });

  it("no puede leer los ocultos", async () => {
    await expect(queryHiddenQuotes(client, await authorId())).resolves.toEqual({
      items: [],
      hasMore: false,
    });
  });

  it("rechaza un cursor inválido antes de consultar", async () => {
    await expect(
      queryProfileQuotes(client, MISSING, { ...CURSOR, createdAt: "hoy" }),
    ).rejects.toThrow(RangeError);
  });
});

describe("Siguiendo como anónimo", () => {
  it("no puede pedir ninguna página", async () => {
    for (const cursor of [null, CURSOR]) {
      const failure = queryFollowingQuotes(client, cursor);
      await expect(failure).rejects.toThrow(CatalogQueryError);
      await expect(failure).rejects.toThrow(`(${PERMISSION_DENIED})`);
    }
  });
});

describe("escrituras de Quotes como anónimo", () => {
  it("no puede publicar", async () => {
    const { data, error } = await client
      .from("chapters")
      .select("number, book:books!inner(slug)")
      .limit(1)
      .single();
    if (error) throw new Error(error.message);
    const result = await publishQuote(client, {
      bookSlug: data.book.slug,
      chapterNumber: data.number,
      text: "Intruso",
      color: "vino",
      note: null,
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: PERMISSION_DENIED },
    });
  });

  it("un capítulo que no existe no llega a la función", async () => {
    await expect(
      publishQuote(client, {
        bookSlug: "no-existe",
        chapterNumber: 1,
        text: "Intruso",
        color: "vino",
        note: "Nota",
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { message: "jf_target_unavailable" },
    });
  });

  it("no puede borrar ni volver a mostrar", async () => {
    for (const write of [deleteQuote, unhideQuote]) {
      await expect(write(client, MISSING)).resolves.toMatchObject({
        ok: false,
        error: { code: PERMISSION_DENIED },
      });
    }
  });

  it("reportar un Quote que no existe no escribe nada", async () => {
    await expect(insertQuoteReport(client, MISSING)).resolves.toEqual({
      ok: true,
      value: { kind: "missing" },
    });
  });

  it("no puede reportar", async () => {
    const { error } = await client
      .from("reports")
      .insert({ quote_id: MISSING });
    expect(error?.code).toBe(PERMISSION_DENIED);
  });
});
