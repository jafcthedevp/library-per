import { describe, expect, it } from "vitest";
import {
  COMMENT_MAX_LENGTH,
  characterCount,
  commentCounterLabel,
  commentPermissions,
  deleteQuestion,
  likeCountShown,
  citationSource,
  editedTitle,
  likeLabel,
  parseCommentTarget,
  repliesToggleLabel,
  THREAD_TOPIC_MAX_LENGTH,
  threadPermissions,
  truncatedListNote,
  validateCommentBody,
  validateThreadTopic,
} from "@/features/comments/comment-model";

describe("validateCommentBody", () => {
  it("recorta y acepta un comentario normal", () => {
    expect(validateCommentBody("  Me encantó  ")).toEqual({
      ok: true,
      body: "Me encantó",
    });
  });

  it("rechaza un comentario vacío o solo con espacios", () => {
    expect(validateCommentBody("   ").ok).toBe(false);
  });

  it("rechaza un comentario demasiado largo", () => {
    const result = validateCommentBody("a".repeat(COMMENT_MAX_LENGTH + 1));
    expect(result.ok).toBe(false);
  });

  it("acepta exactamente el máximo", () => {
    expect(validateCommentBody("a".repeat(COMMENT_MAX_LENGTH)).ok).toBe(true);
  });

  it("cuenta los emojis como un carácter, igual que char_length de la base", () => {
    expect(validateCommentBody("😀".repeat(COMMENT_MAX_LENGTH)).ok).toBe(true);
    expect(validateCommentBody("😀".repeat(COMMENT_MAX_LENGTH + 1))).toEqual({
      ok: false,
      error: `Máximo ${COMMENT_MAX_LENGTH} caracteres (tienes ${COMMENT_MAX_LENGTH + 1}).`,
    });
  });
});

describe("textos", () => {
  it("indica de dónde viene la cita", () => {
    expect(citationSource({ bookNumber: 1, chapterNumber: 3 })).toBe(
      "Libro 01 · Cap. 3",
    );
  });

  it("cambia el texto del botón del hilo", () => {
    expect(repliesToggleLabel(false, 2)).toBe("Ver 2 respuestas");
    expect(repliesToggleLabel(false, 1)).toBe("Ver 1 respuesta");
    expect(repliesToggleLabel(true, 2)).toBe("Ocultar respuestas");
  });

  it("muestra el número de Me gusta solo si hay alguno", () => {
    expect(likeLabel(0)).toBe("Me gusta");
    expect(likeLabel(3)).toBe("Me gusta · 3");
  });

  it("explica cuándo se editó", () => {
    expect(editedTitle("2026-12-14T20:05:00Z")).toMatch(
      /^Editado el 14 dic\.? 2026,? 15:05$/u,
    );
  });

  it("avisa que la lista se cortó en 50", () => {
    expect(truncatedListNote("comments")).toBe(
      "Se muestran 50 comentarios: los fijados y los más recientes.",
    );
    expect(truncatedListNote("threads")).toBe(
      "Se muestran los 50 hilos más recientes.",
    );
  });
});

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

const QUOTE_ID = "0b6f8a52-3c1d-4e2f-9a7b-1c2d3e4f5a6b";

describe("parseCommentTarget", () => {
  it("lee un libro, un capítulo y un Quote", () => {
    expect(
      parseCommentTarget(form({ targetKind: "book", bookSlug: "carmelo" })),
    ).toEqual({ kind: "book", bookSlug: "carmelo" });
    expect(
      parseCommentTarget(
        form({
          targetKind: "chapter",
          bookSlug: "carmelo",
          chapterNumber: "3",
        }),
      ),
    ).toEqual({ kind: "chapter", bookSlug: "carmelo", chapterNumber: 3 });
    expect(
      parseCommentTarget(form({ targetKind: "quote", quoteId: QUOTE_ID })),
    ).toEqual({ kind: "quote", quoteId: QUOTE_ID });
  });

  it("lee un hilo con el slug de su libro", () => {
    expect(
      parseCommentTarget(
        form({ targetKind: "thread", bookSlug: "carmelo", threadId: QUOTE_ID }),
      ),
    ).toEqual({ kind: "thread", bookSlug: "carmelo", threadId: QUOTE_ID });
  });

  it("rechaza un hilo sin id válido o con campos de otro destino", () => {
    expect(
      parseCommentTarget(
        form({ targetKind: "thread", bookSlug: "carmelo", threadId: "7" }),
      ),
    ).toBeNull();
    expect(
      parseCommentTarget(form({ targetKind: "thread", threadId: QUOTE_ID })),
    ).toBeNull();
    expect(
      parseCommentTarget(
        form({
          targetKind: "thread",
          bookSlug: "carmelo",
          threadId: QUOTE_ID,
          chapterNumber: "1",
        }),
      ),
    ).toBeNull();
    expect(
      parseCommentTarget(
        form({ targetKind: "book", bookSlug: "carmelo", threadId: QUOTE_ID }),
      ),
    ).toBeNull();
  });

  it("rechaza un destino desconocido o sin tipo", () => {
    expect(parseCommentTarget(form({ bookSlug: "carmelo" }))).toBeNull();
    expect(
      parseCommentTarget(form({ targetKind: "thread", bookSlug: "carmelo" })),
    ).toBeNull();
  });

  it("rechaza identificadores mal formados", () => {
    expect(
      parseCommentTarget(form({ targetKind: "book", bookSlug: "Carmelo" })),
    ).toBeNull();
    expect(
      parseCommentTarget(
        form({
          targetKind: "chapter",
          bookSlug: "carmelo",
          chapterNumber: "03",
        }),
      ),
    ).toBeNull();
    expect(
      parseCommentTarget(
        form({
          targetKind: "chapter",
          bookSlug: "carmelo",
          chapterNumber: "1.5",
        }),
      ),
    ).toBeNull();
    expect(
      parseCommentTarget(form({ targetKind: "quote", quoteId: "no-es-uuid" })),
    ).toBeNull();
  });

  it("rechaza campos de otro destino", () => {
    expect(
      parseCommentTarget(
        form({ targetKind: "book", bookSlug: "carmelo", quoteId: QUOTE_ID }),
      ),
    ).toBeNull();
    expect(
      parseCommentTarget(
        form({ targetKind: "quote", quoteId: QUOTE_ID, bookSlug: "carmelo" }),
      ),
    ).toBeNull();
    expect(
      parseCommentTarget(
        form({
          targetKind: "chapter",
          bookSlug: "carmelo",
          chapterNumber: "2",
          quoteId: QUOTE_ID,
        }),
      ),
    ).toBeNull();
  });
});

describe("contador de caracteres", () => {
  it("cuenta puntos de código", () => {
    expect(characterCount("Hola 😀")).toBe(6);
  });

  it("aparece desde 900 caracteres", () => {
    expect(commentCounterLabel("a".repeat(899))).toBeNull();
    expect(commentCounterLabel("a".repeat(900))).toBe("900/1000");
    expect(commentCounterLabel("😀".repeat(1001))).toBe("1001/1000");
  });
});

describe("likeCountShown", () => {
  it("suma el Me gusta nuevo y resta el que se quita", () => {
    expect(likeCountShown(3, false, true)).toBe(4);
    expect(likeCountShown(3, true, false)).toBe(2);
  });

  it("sin cambio pendiente muestra el número del servidor", () => {
    expect(likeCountShown(3, true, true)).toBe(3);
    expect(likeCountShown(0, false, false)).toBe(0);
  });
});

describe("commentPermissions", () => {
  const reader = {
    kind: "member",
    id: "yo",
    displayName: "Ana",
    initials: "A",
    isAuthor: false,
    hasChosenName: true,
  } as const;
  const author = { ...reader, id: "autor", isAuthor: true } as const;

  it("sin sesión no hay opciones", () => {
    expect(commentPermissions({ kind: "anonymous" }, "otro", true)).toEqual({
      edit: false,
      remove: false,
      report: false,
      pin: false,
    });
  });

  it("el dueño edita y borra lo suyo, sin reportarse ni fijar", () => {
    expect(commentPermissions(reader, "yo", true)).toEqual({
      edit: true,
      remove: true,
      report: false,
      pin: false,
    });
  });

  it("un lector solo reporta lo ajeno", () => {
    expect(commentPermissions(reader, "otro", true)).toEqual({
      edit: false,
      remove: false,
      report: true,
      pin: false,
    });
  });

  it("el autor borra cualquiera y fija solo los comentarios raíz", () => {
    expect(commentPermissions(author, "otro", true)).toEqual({
      edit: false,
      remove: true,
      report: false,
      pin: true,
    });
    expect(commentPermissions(author, "otro", false).pin).toBe(false);
    expect(commentPermissions(author, "autor", false)).toEqual({
      edit: true,
      remove: true,
      report: false,
      pin: false,
    });
  });
});

describe("deleteQuestion", () => {
  it("avisa de que se borran las respuestas solo si las hay", () => {
    expect(deleteQuestion(true, 2)).toBe(
      "¿Borrar este comentario? También se borran sus respuestas.",
    );
    expect(deleteQuestion(true, 0)).toBe("¿Borrar este comentario?");
    expect(deleteQuestion(false, 0)).toBe("¿Borrar esta respuesta?");
  });
});

describe("validateThreadTopic", () => {
  it("recorta y acepta un tema normal", () => {
    expect(validateThreadTopic("  ¿Quién narra?  ")).toEqual({
      ok: true,
      topic: "¿Quién narra?",
    });
  });

  it("rechaza un tema vacío o solo con espacios", () => {
    expect(validateThreadTopic("   ")).toEqual({
      ok: false,
      error: "Escribe el tema del hilo.",
    });
  });

  it("cuenta los emojis como un carácter, igual que la base", () => {
    const exact = "😀".repeat(THREAD_TOPIC_MAX_LENGTH);
    expect(validateThreadTopic(exact).ok).toBe(true);
    expect(validateThreadTopic(`${exact}a`)).toEqual({
      ok: false,
      error: "El tema admite 120 caracteres (tienes 121).",
    });
  });
});

describe("threadPermissions", () => {
  const owner = {
    kind: "member",
    id: "ana",
    displayName: "Ana",
    initials: "A",
    isAuthor: false,
    hasChosenName: true,
  } as const;

  it("el dueño edita y borra; nunca se fija", () => {
    expect(threadPermissions(owner, "ana")).toEqual({
      edit: true,
      remove: true,
      report: false,
      pin: false,
    });
  });

  it("el autor borra cualquiera; otro lector reporta; sin sesión nada", () => {
    expect(
      threadPermissions({ ...owner, id: "autor", isAuthor: true }, "ana"),
    ).toEqual({ edit: false, remove: true, report: false, pin: false });
    expect(threadPermissions({ ...owner, id: "beto" }, "ana")).toEqual({
      edit: false,
      remove: false,
      report: true,
      pin: false,
    });
    expect(threadPermissions({ kind: "anonymous" }, "ana")).toEqual({
      edit: false,
      remove: false,
      report: false,
      pin: false,
    });
  });
});
