/**
 * Cola de moderación contra la base REAL, como anónimo (`pnpm test:db`). El anónimo no
 * tiene permiso sobre la vista `moderation_queue` ni puede borrar reportes o volver a
 * mostrar lo oculto: cada petición debe llegar a la base y ser rechazada (42501). Que
 * llegue hasta ahí demuestra que PostgREST acepta las columnas, el orden y los embebidos.
 * Como autor y como lector lo prueba `supabase/tests/0009_moderacion.sql`.
 */
import { describe, expect, it } from "vitest";

import { CatalogQueryError } from "@/lib/data/catalog-queries";
import { unhideComment } from "@/lib/data/community-writes";
import {
  queryModerationCount,
  queryModerationQueue,
} from "@/lib/data/moderation-queries";
import { dismissReports } from "@/lib/data/moderation-writes";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";
import { unhideThread } from "@/lib/data/thread-writes";

const client = createAnonClient(readSupabasePublicEnv(process.env));

const MISSING = "00000000-0000-4000-8000-000000000003";
const PERMISSION_DENIED = "42501";

describe("la cola como anónimo", () => {
  it("no puede leerla", async () => {
    const failure = queryModerationQueue(client);
    await expect(failure).rejects.toThrow(CatalogQueryError);
    await expect(failure).rejects.toThrow(`(${PERMISSION_DENIED})`);
  });

  it("no puede contarla", async () => {
    await expect(queryModerationCount(client)).rejects.toThrow(
      `(${PERMISSION_DENIED})`,
    );
  });
});

describe("resolver como anónimo", () => {
  it("no puede descartar reportes de comentarios, hilos ni Quotes", async () => {
    for (const kind of ["comment", "thread", "quote"] as const) {
      const result = await dismissReports(client, { kind, id: MISSING });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe(PERMISSION_DENIED);
    }
  });

  it("no puede volver a mostrar un comentario ni un hilo", async () => {
    const comment = await unhideComment(client, MISSING);
    expect(comment.ok).toBe(false);
    if (!comment.ok) expect(comment.error.code).toBe(PERMISSION_DENIED);

    const thread = await unhideThread(client, MISSING);
    expect(thread.ok).toBe(false);
    if (!thread.ok) expect(thread.error.code).toBe(PERMISSION_DENIED);
  });
});
