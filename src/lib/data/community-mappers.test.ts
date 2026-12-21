import { describe, expect, it } from "vitest";
import { CatalogRowError } from "@/lib/data/catalog-mappers";
import {
  toComment,
  toEmbeddedCount,
  toReactionCounts,
  toReader,
  toThread,
  type CommentRow,
  type ReaderRow,
  type RootCommentRow,
} from "@/lib/data/community-mappers";

const readerRow: ReaderRow = {
  id: "11111111-1111-4111-8111-111111111111",
  username: "ana_p",
  display_name: "Ana Pérez",
  initials: "AP",
  role: "reader",
};

function commentRow(overrides: Partial<CommentRow> = {}): CommentRow {
  return {
    id: "22222222-2222-4222-8222-222222222222",
    body: "Qué buen capítulo",
    created_at: "2026-12-14T20:00:00+00:00",
    edited_at: null,
    pinned: false,
    citation_text: null,
    author: readerRow,
    citation_chapter: null,
    likes: [{ count: 0 }],
    ...overrides,
  };
}

function rootRow(overrides: Partial<RootCommentRow> = {}): RootCommentRow {
  return { ...commentRow(), replies: [], ...overrides };
}

describe("toReader", () => {
  it("convierte un perfil de lector", () => {
    expect(toReader(readerRow)).toEqual({
      id: readerRow.id,
      username: "ana_p",
      displayName: "Ana Pérez",
      initials: "AP",
      isAuthor: false,
    });
  });

  it("conserva una cuenta que aún no eligió su @usuario", () => {
    expect(toReader({ ...readerRow, username: null }).username).toBeNull();
  });

  it("reconoce al autor por su rol", () => {
    expect(toReader({ ...readerRow, role: "author" }).isAuthor).toBe(true);
  });

  it("un perfil ausente es un error con su ruta", () => {
    expect(() => toReader(null, "comments[0].author")).toThrow(
      new CatalogRowError("comments[0].author", "no puede ser nulo"),
    );
  });
});

describe("toEmbeddedCount", () => {
  it("lee el total de un conteo embebido", () => {
    expect(toEmbeddedCount([{ count: 7 }], "likes")).toBe(7);
  });

  it("rechaza un conteo sin filas o con varias", () => {
    expect(() => toEmbeddedCount([], "likes")).toThrow(CatalogRowError);
    expect(() =>
      toEmbeddedCount([{ count: 1 }, { count: 2 }], "likes"),
    ).toThrow(CatalogRowError);
  });

  it("rechaza un total negativo o no entero", () => {
    expect(() => toEmbeddedCount([{ count: -1 }], "likes")).toThrow(
      CatalogRowError,
    );
    expect(() => toEmbeddedCount([{ count: 1.5 }], "likes")).toThrow(
      CatalogRowError,
    );
  });
});

describe("toComment", () => {
  it("convierte un comentario sin cita ni respuestas", () => {
    expect(toComment(rootRow({ likes: [{ count: 3 }] }))).toEqual({
      id: "22222222-2222-4222-8222-222222222222",
      author: toReader(readerRow),
      body: "Qué buen capítulo",
      createdAt: "2026-12-14T20:00:00+00:00",
      editedAt: null,
      citation: null,
      replies: [],
      pinned: false,
      likeCount: 3,
    });
  });

  it("conserva la hora de edición y el fijado", () => {
    const comment = toComment(
      rootRow({ edited_at: "2026-12-15T10:00:00+00:00", pinned: true }),
    );
    expect(comment.editedAt).toBe("2026-12-15T10:00:00+00:00");
    expect(comment.pinned).toBe(true);
  });

  it("arma la fuente de la cita con la posición del libro y el capítulo", () => {
    const comment = toComment(
      rootRow({
        citation_text: "Una frase",
        citation_chapter: { number: 3, book: { position: 2 } },
      }),
    );
    expect(comment.citation).toEqual({
      text: "Una frase",
      source: { bookNumber: 2, chapterNumber: 3 },
    });
  });

  it("si RLS oculta el capítulo citado, la cita queda sin fuente", () => {
    const comment = toComment(
      rootRow({ citation_text: "Una frase", citation_chapter: null }),
    );
    expect(comment.citation).toEqual({ text: "Una frase", source: null });
  });

  it("un capítulo citado sin texto de cita es un error", () => {
    expect(() =>
      toComment(
        rootRow({ citation_chapter: { number: 1, book: { position: 1 } } }),
      ),
    ).toThrow(CatalogRowError);
  });

  it("convierte las respuestas con su autor y sus Me gusta", () => {
    const author: ReaderRow = { ...readerRow, id: "autor", role: "author" };
    const comment = toComment(
      rootRow({
        replies: [
          commentRow({
            id: "respuesta",
            body: "Gracias",
            author,
            likes: [{ count: 1 }],
          }),
        ],
      }),
    );
    expect(comment.replies).toEqual([
      expect.objectContaining({
        id: "respuesta",
        body: "Gracias",
        author: expect.objectContaining({ isAuthor: true }),
        likeCount: 1,
        replies: [],
      }),
    ]);
  });

  it("un error en una respuesta indica su ruta", () => {
    expect(() =>
      toComment(
        rootRow({ replies: [commentRow({ created_at: "ayer" })] }),
        "comments[4]",
      ),
    ).toThrow("comments[4].replies[0].created_at: fecha inválida: ayer");
  });
});

describe("toThread", () => {
  it("convierte un hilo con quien lo abrió y sus respuestas", () => {
    expect(
      toThread({
        id: "hilo",
        topic: "El final",
        opened_by: readerRow,
        replies: [{ count: 4 }],
      }),
    ).toEqual({
      id: "hilo",
      topic: "El final",
      openedBy: toReader(readerRow),
      replyCount: 4,
    });
  });
});

describe("toReactionCounts", () => {
  it("las clases sin reacciones valen 0", () => {
    expect(toReactionCounts([])).toEqual({
      "Me encantó": 0,
      "Me hizo reír": 0,
      "Me dejó pensando": 0,
    });
  });

  it("toma el total de cada clase", () => {
    expect(
      toReactionCounts([
        { kind: "Me encantó", total: 2 },
        { kind: "Me dejó pensando", total: 5 },
      ]),
    ).toEqual({ "Me encantó": 2, "Me hizo reír": 0, "Me dejó pensando": 5 });
  });

  it("una clase desconocida o repetida es un error", () => {
    expect(() => toReactionCounts([{ kind: "Me aburrió", total: 1 }])).toThrow(
      CatalogRowError,
    );
    expect(() =>
      toReactionCounts([
        { kind: "Me encantó", total: 1 },
        { kind: "Me encantó", total: 2 },
      ]),
    ).toThrow(CatalogRowError);
  });

  it("un total negativo es un error", () => {
    expect(() => toReactionCounts([{ kind: "Me encantó", total: -1 }])).toThrow(
      CatalogRowError,
    );
  });
});
