/**
 * Escrituras del Estudio contra la base REAL, como anónimo (`pnpm test:db`). El anónimo
 * no puede ejecutar las funciones de crear libros y capítulos ni la de guardar (42501, sin
 * permiso de ejecución): eso comprueba que existen con esos nombres y argumentos (si no,
 * PostgREST respondería PGRST202) y que no escriben nada. Lo que hace el autor lo cubren
 * `supabase/tests/0004_estudio.sql` y `0004_guardar_capitulo.sql`.
 */
import { describe, expect, it } from "vitest";

import {
  createOwnBook,
  createOwnChapter,
  saveChapter,
} from "@/lib/data/studio-writes";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";

const client = createAnonClient(readSupabasePublicEnv(process.env));

describe("escrituras del Estudio (anónimo)", () => {
  it("el anónimo no puede crear libros", async () => {
    const result = await createOwnBook(client, {
      title: "Intruso",
      hook: "Gancho",
      synopsis: "Sinopsis",
      category: "Romance",
      coverColor: "#8C2F39",
      baseSlug: "zz-intruso-anonimo",
    });
    expect(result).toMatchObject({ ok: false, error: { code: "42501" } });
  });

  it("el anónimo no puede crear capítulos", async () => {
    const result = await createOwnChapter(client, "tradiciones-peruanas");
    expect(result).toMatchObject({ ok: false, error: { code: "42501" } });
  });

  it("el anónimo no puede guardar capítulos", async () => {
    const result = await saveChapter(client, {
      chapterId: "00000000-0000-4000-8000-000000000000",
      title: "Intruso",
      blocks: [{ kind: "paragraph", text: "Texto" }, { kind: "scene-break" }],
      expectedVersion: "2026-12-19T23:55:56.123456+00:00",
    });
    expect(result).toMatchObject({ ok: false, error: { code: "42501" } });
  });
});
