/**
 * Escrituras del Estudio contra la base REAL, como anónimo (`pnpm test:db`). El anónimo
 * no puede ejecutar las funciones de crear, guardar ni publicar, ni borrar capítulos,
 * cambios sin publicar o Quotes (42501, sin permiso): eso comprueba que existen con esos
 * nombres y argumentos (si no, PostgREST respondería PGRST202) y que no escriben nada. Lo
 * que hace el autor lo cubren las pruebas SQL `0004_*.sql`.
 */
import { describe, expect, it } from "vitest";

import {
  createOwnBook,
  createOwnChapter,
  createQuotes,
  deleteLastChapter,
  deleteQuote,
  discardChapterChanges,
  publishChapter,
  saveChapter,
} from "@/lib/data/studio-writes";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";

const client = createAnonClient(readSupabasePublicEnv(process.env));

/** Un capítulo que no existe y una versión cualquiera. */
const NO_CHAPTER = "00000000-0000-4000-8000-000000000000";
const VERSION = "2026-12-19T23:55:56.123456+00:00";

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
      chapterId: NO_CHAPTER,
      title: "Intruso",
      blocks: [{ kind: "paragraph", text: "Texto" }, { kind: "scene-break" }],
      expectedVersion: VERSION,
    });
    expect(result).toMatchObject({ ok: false, error: { code: "42501" } });
  });

  it("el anónimo no puede publicar", async () => {
    const result = await publishChapter(client, NO_CHAPTER, VERSION);
    expect(result).toMatchObject({ ok: false, error: { code: "42501" } });
  });

  it("el anónimo no puede descartar cambios sin publicar", async () => {
    const result = await discardChapterChanges(client, NO_CHAPTER);
    expect(result).toMatchObject({ ok: false, error: { code: "42501" } });
  });

  it("el anónimo no puede borrar capítulos", async () => {
    const result = await deleteLastChapter(client, NO_CHAPTER);
    expect(result).toMatchObject({ ok: false, error: { code: "42501" } });
  });

  it("el anónimo no puede crear Quotes", async () => {
    const result = await createQuotes(client, NO_CHAPTER, ["Un fragmento."]);
    expect(result).toMatchObject({ ok: false, error: { code: "42501" } });
  });

  it("el anónimo no puede quitar Quotes", async () => {
    const result = await deleteQuote(client, NO_CHAPTER);
    expect(result).toMatchObject({ ok: false, error: { code: "42501" } });
  });
});
