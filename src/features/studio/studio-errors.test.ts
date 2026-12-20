import { describe, expect, it } from "vitest";

import {
  isStaleChapterError,
  STUDIO_MESSAGES,
  studioErrorMessage,
} from "@/features/studio/studio-errors";

const rule = (message: string) => ({ code: "P0001", message });

describe("studioErrorMessage", () => {
  it.each([
    ["jf_auth_required", STUDIO_MESSAGES.sessionEnded],
    ["jf_author_only", STUDIO_MESSAGES.notAllowed],
    ["jf_not_owner", STUDIO_MESSAGES.notAllowed],
    ["jf_target_unavailable", STUDIO_MESSAGES.bookUnavailable],
    ["jf_empty_chapter", "Escribe algo antes de publicar."],
    ["jf_no_changes", "No hay cambios que publicar."],
    ["jf_chapter_published", "Un capítulo publicado no se borra."],
    ["jf_not_last_chapter", "Solo se puede borrar el último capítulo."],
    [
      "jf_not_published",
      "Los Quotes se eligen cuando el capítulo está publicado.",
    ],
    ["jf_fragment_not_found", "Ese fragmento aún no está publicado."],
    ["jf_duplicate_quote", "Ese fragmento ya es un Quote."],
    ["jf_invalid_quote", "Un Quote admite de 1 a 280 caracteres."],
  ])("traduce la regla %s", (code, message) => {
    expect(studioErrorMessage(rule(code), "create-chapter")).toEqual({
      message,
      known: true,
    });
  });

  it.each(["PGRST301", "PGRST303"])(
    "un token rechazado (%s) pide entrar de nuevo",
    (code) => {
      expect(
        studioErrorMessage({ code, message: "JWT" }, "create-book"),
      ).toEqual({
        message: STUDIO_MESSAGES.sessionEnded,
        known: true,
      });
    },
  );

  it("sin permiso (42501) no se puede", () => {
    expect(
      studioErrorMessage(
        { code: "42501", message: "permission denied" },
        "create-book",
      ),
    ).toEqual({ message: STUDIO_MESSAGES.notAllowed, known: true });
  });

  it("un error desconocido da el mensaje de la operación y se marca para registrarlo", () => {
    expect(
      studioErrorMessage(
        { code: "23505", message: "duplicate key" },
        "create-book",
      ),
    ).toEqual({
      message: "No pudimos crear el libro. Inténtalo de nuevo.",
      known: false,
    });
    expect(studioErrorMessage(rule("jf_otra_regla"), "create-chapter")).toEqual(
      {
        message: "No pudimos crear el capítulo. Inténtalo de nuevo.",
        known: false,
      },
    );
  });

  it.each([
    ["publish-chapter", "No pudimos publicar. Inténtalo de nuevo."],
    [
      "discard-changes",
      "No pudimos descartar los cambios. Inténtalo de nuevo.",
    ],
    ["delete-chapter", "No pudimos borrar el capítulo. Inténtalo de nuevo."],
    ["create-quotes", "No pudimos crear los Quotes. Inténtalo de nuevo."],
    ["delete-quote", "No pudimos quitar el Quote. Inténtalo de nuevo."],
    ["unhide-reported", "No pudimos volver a mostrarlo. Inténtalo de nuevo."],
    [
      "dismiss-reports",
      "No pudimos descartar los reportes. Inténtalo de nuevo.",
    ],
    ["delete-reported", "No pudimos borrarlo. Inténtalo de nuevo."],
  ] as const)(
    "un fallo desconocido al hacer %s da su mensaje",
    (operation, message) => {
      expect(
        studioErrorMessage(
          { code: "08006", message: "connection failure" },
          operation,
        ),
      ).toEqual({ message, known: false });
    },
  );

  it("un Quote repetido por una carrera (23505) se explica solo al crear Quotes", () => {
    const duplicate = { code: "23505", message: "duplicate key" };
    expect(studioErrorMessage(duplicate, "create-quotes")).toEqual({
      message: STUDIO_MESSAGES.duplicateQuote,
      known: true,
    });
    expect(studioErrorMessage(duplicate, "create-book").known).toBe(false);
  });

  it("un fallo desconocido al guardar dice que no se pudo guardar", () => {
    expect(
      studioErrorMessage(
        { code: "23514", message: "check violation" },
        "save-chapter",
      ),
    ).toEqual({ message: "No se pudo guardar.", known: false });
  });
});

describe("isStaleChapterError", () => {
  it("reconoce la versión vieja que rechaza save_chapter", () => {
    expect(isStaleChapterError(rule("jf_stale_chapter"))).toBe(true);
  });

  it.each([
    rule("jf_not_owner"),
    { code: "23505", message: "jf_stale_chapter" },
  ])("no confunde otro error (%j)", (error) => {
    expect(isStaleChapterError(error)).toBe(false);
  });
});
