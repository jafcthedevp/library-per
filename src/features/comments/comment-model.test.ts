import { describe, expect, it } from "vitest";
import {
  COMMENT_MAX_LENGTH,
  CURRENT_READER,
  citationSource,
  createLocalComment,
  threadToggleLabel,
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
});

describe("createLocalComment", () => {
  it("crea un comentario sin respuestas ni cita", () => {
    const date = new Date("2026-12-15T10:00:00Z");
    const comment = createLocalComment("id-1", "Hola", CURRENT_READER, date);
    expect(comment).toEqual({
      id: "id-1",
      author: CURRENT_READER,
      body: "Hola",
      createdAt: "2026-12-15T10:00:00.000Z",
      citation: null,
      replies: [],
      pinned: false,
    });
  });
});

describe("textos", () => {
  it("indica de dónde viene la cita", () => {
    expect(citationSource({ text: "x", bookNumber: 1, chapterNumber: 3 })).toBe(
      "Libro 01 · Cap. 3",
    );
  });

  it("cambia el texto del botón del hilo", () => {
    expect(threadToggleLabel(false, 2)).toBe("Ver hilo · 2 respuestas");
    expect(threadToggleLabel(false, 1)).toBe("Ver hilo · 1 respuesta");
    expect(threadToggleLabel(true, 2)).toBe("Ocultar hilo");
  });
});
