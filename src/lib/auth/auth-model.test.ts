import { describe, expect, it } from "vitest";
import {
  AUTH_MESSAGES,
  authErrorMessage,
  isRejectedSession,
  validateDisplayName,
  validateEmail,
  validateOtpCode,
} from "@/lib/auth/auth-model";

describe("validateEmail", () => {
  it("acepta un correo y lo normaliza", () => {
    expect(validateEmail("  Ana.Perez@Correo.PE ")).toEqual({
      ok: true,
      value: "ana.perez@correo.pe",
    });
  });

  it("rechaza correos sin forma de correo", () => {
    for (const raw of [
      "",
      "ana",
      "ana@",
      "@correo.pe",
      "ana@correo",
      "a b@c.pe",
    ]) {
      expect(validateEmail(raw).ok).toBe(false);
    }
  });

  it("rechaza correos de más de 254 caracteres", () => {
    expect(validateEmail(`${"a".repeat(250)}@c.pe`).ok).toBe(false);
  });
});

describe("validateOtpCode", () => {
  it("acepta seis dígitos, aunque vengan con espacios", () => {
    expect(validateOtpCode("123 456")).toEqual({ ok: true, value: "123456" });
  });

  it("rechaza códigos cortos, largos o con letras", () => {
    for (const raw of ["12345", "1234567", "12a456", ""]) {
      expect(validateOtpCode(raw)).toEqual({
        ok: false,
        error: "El código tiene 6 dígitos.",
      });
    }
  });
});

describe("validateDisplayName", () => {
  it("normaliza los espacios como la base", () => {
    expect(validateDisplayName("  Ana   Pérez ")).toEqual({
      ok: true,
      value: "Ana Pérez",
    });
  });

  it("rechaza un nombre vacío o solo con espacios", () => {
    expect(validateDisplayName("   ")).toEqual({
      ok: false,
      error: "Escribe un nombre.",
    });
  });

  it("cuenta los caracteres como la base, no las unidades UTF-16", () => {
    expect(validateDisplayName("😀".repeat(40)).ok).toBe(true);
    expect(validateDisplayName("😀".repeat(41))).toEqual({
      ok: false,
      error: "Máximo 40 caracteres (tienes 41).",
    });
  });

  it("acepta 40 caracteres y rechaza 41", () => {
    expect(validateDisplayName("a".repeat(40)).ok).toBe(true);
    expect(validateDisplayName("a".repeat(41))).toEqual({
      ok: false,
      error: "Máximo 40 caracteres (tienes 41).",
    });
  });
});

describe("authErrorMessage", () => {
  it("traduce los errores conocidos de Supabase Auth", () => {
    expect(authErrorMessage({ code: "otp_expired", status: 403 })).toBe(
      AUTH_MESSAGES.invalidCode,
    );
    expect(
      authErrorMessage({ code: "over_email_send_rate_limit", status: 429 }),
    ).toBe(AUTH_MESSAGES.rateLimited);
    expect(
      authErrorMessage({ code: "email_address_not_authorized", status: 400 }),
    ).toBe(AUTH_MESSAGES.notAuthorized);
    expect(
      authErrorMessage({ code: "email_address_invalid", status: 400 }),
    ).toBe(AUTH_MESSAGES.invalidEmail);
  });

  it("un 429 sin código conocido también es exceso de envíos", () => {
    expect(authErrorMessage({ code: undefined, status: 429 })).toBe(
      AUTH_MESSAGES.rateLimited,
    );
  });

  it("cualquier otro error da el mensaje genérico", () => {
    expect(authErrorMessage({ code: "unexpected_failure", status: 500 })).toBe(
      AUTH_MESSAGES.unknown,
    );
    expect(authErrorMessage({ code: undefined, status: undefined })).toBe(
      AUTH_MESSAGES.unknown,
    );
  });
});

describe("isRejectedSession", () => {
  it("un 4xx de Auth es una sesión rechazada", () => {
    expect(isRejectedSession({ code: "invalid_jwt", status: 400 })).toBe(true);
    expect(isRejectedSession({ code: "session_not_found", status: 403 })).toBe(
      true,
    );
  });

  it("un fallo de red o del servidor no lo es", () => {
    expect(isRejectedSession({ code: undefined, status: 0 })).toBe(false);
    expect(isRejectedSession({ code: undefined, status: 500 })).toBe(false);
    expect(isRejectedSession({ code: undefined, status: undefined })).toBe(
      false,
    );
  });
});
