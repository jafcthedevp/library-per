import { describe, expect, it } from "vitest";
import {
  COMMENT_MAX_LENGTH,
  characterCount,
  commentCounterLabel,
  likeCountShown,
  citationSource,
  editedTitle,
  likeLabel,
  parseCommentTarget,
  threadToggleLabel,
  truncatedListNote,
  validateCommentBody,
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
    expect(threadToggleLabel(false, 2)).toBe("Ver hilo · 2 respuestas");
    expect(threadToggleLabel(false, 1)).toBe("Ver hilo · 1 respuesta");
    expect(threadToggleLabel(true, 2)).toBe("Ocultar hilo");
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
