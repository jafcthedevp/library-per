import { describe, expect, it } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import {
  afterSignInPath,
  resendLabel,
  resendSecondsLeft,
} from "@/features/auth/sign-in-model";

describe("resendSecondsLeft", () => {
  it("cuenta 60 s desde el envío", () => {
    expect(resendSecondsLeft(1_000, 1_000)).toBe(60);
    expect(resendSecondsLeft(1_000, 1_500)).toBe(60);
    expect(resendSecondsLeft(1_000, 2_000)).toBe(59);
    expect(resendSecondsLeft(1_000, 60_999)).toBe(1);
    expect(resendSecondsLeft(1_000, 61_000)).toBe(0);
  });

  it("nunca pasa de 60 ni baja de 0", () => {
    expect(resendSecondsLeft(10_000, 0)).toBe(60);
    expect(resendSecondsLeft(0, 999_999)).toBe(0);
  });
});

describe("resendLabel", () => {
  it("muestra la cuenta atrás en minutos y segundos", () => {
    expect(resendLabel(es.account.code, 60)).toBe("Reenviar código (1:00)");
    expect(resendLabel(es.account.code, 42)).toBe("Reenviar código (0:42)");
    expect(resendLabel(es.account.code, 5)).toBe("Reenviar código (0:05)");
  });

  it("sin espera queda el texto simple", () => {
    expect(resendLabel(es.account.code, 0)).toBe("Reenviar código");
  });
});

describe("afterSignInPath", () => {
  it("una cuenta completa vuelve a la página de origen", () => {
    expect(
      afterSignInPath({ username: "ana_p", hasChosenName: true }, "/quotes"),
    ).toBe("/quotes");
  });

  it("sin @usuario pasa por Completa tu cuenta y conserva el regreso", () => {
    expect(
      afterSignInPath({ username: null, hasChosenName: true }, "/quotes"),
    ).toBe("/cuenta/completar?siguiente=%2Fquotes");
  });

  it("sin nombre elegido también pasa por Completa tu cuenta", () => {
    expect(afterSignInPath({ username: null, hasChosenName: false }, "/")).toBe(
      "/cuenta/completar",
    );
    expect(
      afterSignInPath({ username: "ana_p", hasChosenName: false }, "/"),
    ).toBe("/cuenta/completar");
  });
});
