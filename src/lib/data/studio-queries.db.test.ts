/**
 * Consultas del Estudio contra la base REAL, como anónimo (`pnpm test:db`). El anónimo
 * nunca debe recibir borradores aunque la consulta no filtre por estado: eso lo decide
 * RLS (y los cambios sin publicar, además, el permiso de la tabla). También comprueban
 * que PostgREST acepta los embebidos y filtros, que cada una hace UNA petición y que el
 * filtro por dueño deja fuera los libros de otros (los clásicos no tienen dueño).
 */
import { beforeEach, describe, expect, it } from "vitest";

import {
  queryChapterText,
  queryChapterVersion,
  queryIsAuthor,
  queryStudioBooks,
  queryStudioChapter,
} from "@/lib/data/studio-queries";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";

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

/** Un usuario que no existe: no tiene libros. */
const NOBODY = "00000000-0000-4000-8000-000000000000";
const CLASSIC_SLUG = "tradiciones-peruanas";

/** Dueños de los libros propios publicados, leídos como anónimo (los libros son públicos). */
async function ownerIds(): Promise<string[]> {
  const { data, error } = await client
    .from("books")
    .select("owner_id")
    .eq("shelf", "mine");
  if (error) throw new Error(`${error.message} (${error.code})`);
  return [
    ...new Set(
      data.flatMap((row) => (row.owner_id === null ? [] : [row.owner_id])),
    ),
  ];
}

describe("queryStudioBooks (anónimo)", () => {
  it("sin libros del dueño devuelve una lista vacía en una petición", async () => {
    await expect(queryStudioBooks(client, NOBODY)).resolves.toEqual([]);
    expect(requests).toBe(1);
  });

  it("de los libros propios que existan, el anónimo solo recibe capítulos publicados", async () => {
    // Mientras la base no tenga libros propios no hay nada que recorrer: lo cubren la
    // prueba SQL `0003_estudio.sql` y la verificación con datos temporales (spec 0003).
    for (const ownerId of await ownerIds()) {
      const books = await queryStudioBooks(client, ownerId);
      expect(books.length).toBeGreaterThan(0);
      for (const book of books) {
        expect(book.shelf).toBe("mine");
        expect(book.chapters.every((c) => c.status === "publicado")).toBe(true);
      }
    }
  });
});

describe("queryStudioChapter (anónimo)", () => {
  // La consulta embebe los cambios sin publicar (`chapter_drafts`), que el anónimo no
  // puede leer ni pedir: PostgREST responde 42501 aunque el libro no exista. Llegar a ese
  // error también confirma que acepta el embebido (una relación desconocida sería
  // PGRST200). En la app solo la llama un autor (`studio.ts`).
  it.each([CLASSIC_SLUG, "no-existe"])(
    "el anónimo no puede pedir el capítulo del Estudio de %s (42501), en una petición",
    async (slug) => {
      await expect(
        queryStudioChapter(client, NOBODY, slug, 1),
      ).rejects.toMatchObject({
        name: "CatalogQueryError",
        message: expect.stringMatching(/chapter_drafts \(42501\)$/u),
      });
      expect(requests).toBe(1);
    },
  );
});

describe("queryIsAuthor (anónimo)", () => {
  it("un usuario que no existe no es autor, en una petición", async () => {
    await expect(queryIsAuthor(client, NOBODY)).resolves.toBe(false);
    expect(requests).toBe(1);
  });
});

describe("queryChapterVersion (anónimo)", () => {
  it("el anónimo no puede pedir la versión: embebe los cambios sin publicar (42501)", async () => {
    await expect(queryChapterVersion(client, NOBODY)).rejects.toMatchObject({
      name: "CatalogQueryError",
      message: expect.stringMatching(/chapter_drafts \(42501\)$/u),
    });
    expect(requests).toBe(1);
  });
});

describe("queryChapterText (anónimo)", () => {
  it("un capítulo que no existe devuelve null en una petición", async () => {
    await expect(queryChapterText(client, NOBODY)).resolves.toBeNull();
    expect(requests).toBe(1);
  });

  it("lee el título, el texto y la versión de un capítulo publicado", async () => {
    const { data, error } = await client
      .from("chapters")
      .select("id")
      .eq("status", "publicado")
      .limit(1)
      .single();
    if (error) throw new Error(`${error.message} (${error.code})`);
    requests = 0;
    const chapter = await queryChapterText(client, data.id);
    expect(requests).toBe(1);
    expect(chapter).not.toBeNull();
    expect(chapter?.title.length).toBeGreaterThan(0);
    expect(chapter?.blocks.length).toBeGreaterThan(0);
    expect(chapter?.version).toMatch(/^\d{4}-\d{2}-\d{2}T/u);
  });
});
