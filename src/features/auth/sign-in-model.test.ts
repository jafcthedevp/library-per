import { describe, expect, it } from "vitest";
import {
  formText,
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
    expect(resendLabel(60)).toBe("Reenviar código (1:00)");
    expect(resendLabel(42)).toBe("Reenviar código (0:42)");
    expect(resendLabel(5)).toBe("Reenviar código (0:05)");
  });

  it("sin espera queda el texto simple", () => {
    expect(resendLabel(0)).toBe("Reenviar código");
  });
});

describe("formText", () => {
  it("lee los campos de texto", () => {
    const data = new FormData();
    data.set("email", "ana@correo.pe");
    expect(formText(data, "email")).toBe("ana@correo.pe");
  });

  it("un campo ausente o un archivo es vacío", () => {
    const data = new FormData();
    data.set("archivo", new Blob(["x"]));
    expect(formText(data, "email")).toBe("");
    expect(formText(data, "archivo")).toBe("");
  });
});
