/**
 * Escrituras de la comunidad contra la base REAL, como anónimo (`pnpm test:db`). El
 * anónimo no puede escribir: cada escritura debe llegar a la base y ser rechazada por
 * permisos (42501). Que llegue hasta ahí demuestra que PostgREST acepta las consultas y
 * sus embebidos (un embebido mal resuelto falla antes, con otro código). Un destino que
 * no existe se detecta antes de escribir.
 */
import { describe, expect, it } from "vitest";

import {
  deleteComment,
  insertComment,
  insertCommentReport,
  readIsAuthor,
  setCommentLike,
  TARGET_UNAVAILABLE,
  updateCommentBody,
  updateCommentPinned,
} from "@/lib/data/community-writes";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";

const client = createAnonClient(readSupabasePublicEnv(process.env));

const BOOK_SLUG = "tradiciones-peruanas";
const NOBODY = "00000000-0000-4000-8000-000000000000";
const MISSING_COMMENT = "00000000-0000-4000-8000-000000000002";
const PERMISSION_DENIED = "42501";

function comment(target: Parameters<typeof insertComment>[1]["target"]) {
  return { target, parentId: null, body: "Prueba", citationText: null };
}

describe("insertComment como anónimo", () => {
  it("libro y capítulo existentes: la base rechaza la escritura", async () => {
    for (const target of [
      { kind: "book", bookSlug: BOOK_SLUG },
      { kind: "chapter", bookSlug: BOOK_SLUG, chapterNumber: 1 },
    ] as const) {
      const result = await insertComment(client, comment(target));
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe(PERMISSION_DENIED);
    }
  });

  it("un hilo que no existe (o de otro libro) no llega a escribirse", async () => {
    const result = await insertComment(
      client,
      comment({
        kind: "thread",
        bookSlug: BOOK_SLUG,
        threadId: MISSING_COMMENT,
      }),
    );
    expect(result).toEqual({ ok: false, error: TARGET_UNAVAILABLE });
  });

  it("un destino que no existe no llega a escribirse", async () => {
    const result = await insertComment(
      client,
      comment({ kind: "chapter", bookSlug: BOOK_SLUG, chapterNumber: 9999 }),
    );
    expect(result).toEqual({ ok: false, error: TARGET_UNAVAILABLE });
  });
});

describe("setCommentLike como anónimo", () => {
  it.each([true, false])(
    "liked=%s: la base rechaza la escritura",
    async (liked) => {
      const result = await setCommentLike(
        client,
        NOBODY,
        MISSING_COMMENT,
        liked,
      );
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe(PERMISSION_DENIED);
    },
  );
});

describe("cambiar comentarios como anónimo", () => {
  it.each([
    ["editar", () => updateCommentBody(client, MISSING_COMMENT, "Otro texto")],
    ["borrar", () => deleteComment(client, MISSING_COMMENT)],
    ["fijar", () => updateCommentPinned(client, MISSING_COMMENT, true)],
  ] as const)("%s: la base rechaza la escritura", async (_name, write) => {
    const result = await write();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe(PERMISSION_DENIED);
  });

  it("reportar un comentario que no existe no llega a escribirse", async () => {
    await expect(insertCommentReport(client, MISSING_COMMENT)).resolves.toEqual(
      { ok: true, value: { kind: "missing" } },
    );
  });
});

describe("readIsAuthor", () => {
  it("un usuario que no existe no es autor", async () => {
    await expect(readIsAuthor(client, NOBODY)).resolves.toEqual({
      ok: true,
      value: false,
    });
  });
});
