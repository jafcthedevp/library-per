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
