/**
 * Escrituras de hilos contra la base REAL, como anónimo (`pnpm test:db`). El anónimo no
 * puede escribir: cada escritura debe llegar a la base y ser rechazada por permisos
 * (42501), lo que demuestra que PostgREST acepta la consulta y sus embebidos. Lo que no
 * existe se detecta antes de escribir.
 */
import { describe, expect, it } from "vitest";

import { TARGET_UNAVAILABLE } from "@/lib/data/community-writes";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";
import {
  deleteThread,
  insertThread,
  insertThreadReport,
  updateThread,
} from "@/lib/data/thread-writes";

const client = createAnonClient(readSupabasePublicEnv(process.env));

const BOOK_SLUG = "tradiciones-peruanas";
const MISSING_THREAD = "00000000-0000-4000-8000-000000000004";
const PERMISSION_DENIED = "42501";

describe("hilos como anónimo", () => {
  it("abrir un hilo en un libro existente: la base lo rechaza", async () => {
    const result = await insertThread(client, {
      bookSlug: BOOK_SLUG,
      topic: "Prueba",
      body: "Prueba",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe(PERMISSION_DENIED);
  });

  it("abrir un hilo en un libro que no existe no llega a escribirse", async () => {
    const result = await insertThread(client, {
      bookSlug: "libro-que-no-existe",
      topic: "Prueba",
      body: "Prueba",
    });
    expect(result).toEqual({ ok: false, error: TARGET_UNAVAILABLE });
  });

  it("editar y borrar: la base lo rechaza", async () => {
    for (const result of [
      await updateThread(client, MISSING_THREAD, "Tema", "Mensaje"),
      await deleteThread(client, MISSING_THREAD),
    ]) {
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe(PERMISSION_DENIED);
    }
  });

  it("reportar un hilo que no existe no escribe nada", async () => {
    await expect(insertThreadReport(client, MISSING_THREAD)).resolves.toEqual({
      ok: true,
      value: { kind: "missing" },
    });
  });
});
