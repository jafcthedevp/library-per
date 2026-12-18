import { describe, expect, it } from "vitest";
import {
  COMMENT_MAX_LENGTH,
  citationSource,
  editedTitle,
  likeLabel,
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
