/**
 * Reacciones y Me gusta de Quotes contra la base REAL, como anónimo (`pnpm test:db`). El
 * anónimo no puede escribir: cada escritura debe llegar a la base y ser rechazada por
 * permisos (42501), lo que demuestra que PostgREST acepta la consulta. Un destino que no
 * existe se detecta antes de escribir.
 */
import { describe, expect, it } from "vitest";

import { TARGET_UNAVAILABLE } from "@/lib/data/community-writes";
import { writeQuoteLike, writeReaction } from "@/lib/data/reaction-writes";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";

const client = createAnonClient(readSupabasePublicEnv(process.env));

const BOOK_SLUG = "tradiciones-peruanas";
const NOBODY = "00000000-0000-4000-8000-000000000000";
const MISSING_QUOTE = "00000000-0000-4000-8000-000000000003";
const PERMISSION_DENIED = "42501";

describe("writeReaction como anónimo", () => {
  it("reaccionar al libro o al capítulo: la base lo rechaza", async () => {
    for (const target of [
      { kind: "book", bookSlug: BOOK_SLUG },
      { kind: "chapter", bookSlug: BOOK_SLUG, chapterNumber: 1 },
    ] as const) {
      const result = await writeReaction(client, NOBODY, target, "Me encantó");
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe(PERMISSION_DENIED);
    }
  });

  it("quitar la reacción: la base lo rechaza", async () => {
    const result = await writeReaction(
      client,
      NOBODY,
      { kind: "book", bookSlug: BOOK_SLUG },
      null,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe(PERMISSION_DENIED);
  });

  it("un destino que no existe no llega a escribirse", async () => {
    const result = await writeReaction(
      client,
      NOBODY,
      { kind: "chapter", bookSlug: BOOK_SLUG, chapterNumber: 9999 },
      "Me encantó",
    );
    expect(result).toEqual({ ok: false, error: TARGET_UNAVAILABLE });
  });
});

describe("writeQuoteLike como anónimo", () => {
  it("marcar y quitar: la base lo rechaza", async () => {
    for (const liked of [true, false]) {
      const result = await writeQuoteLike(client, NOBODY, MISSING_QUOTE, liked);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe(PERMISSION_DENIED);
    }
  });
});
