import { describe, expect, it } from "vitest";
import {
  AUTH_MESSAGES,
  authErrorMessage,
  isRejectedSession,
  isUnknownOtpAccount,
  parseLoginIdentifier,
  readRegistration,
  validateDisplayName,
  validateEmail,
  validateOtpCode,
  validatePassword,
  validatePhone,
  siteUsername,
  validateUsername,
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

describe("validateUsername", () => {
  it("quita la @ inicial y los espacios y pasa a minúsculas, como la base", () => {
    expect(validateUsername("  @Ana_P ")).toEqual({ ok: true, value: "ana_p" });
  });

  it("acepta de 3 a 30 caracteres", () => {
    expect(validateUsername("abc").ok).toBe(true);
    expect(validateUsername("a".repeat(30)).ok).toBe(true);
  });

  it("rechaza lo corto, lo largo y los caracteres fuera de la regla", () => {
    for (const raw of [
      "",
      "@",
      "ab",
      "a".repeat(31),
      "ana-p",
      "ana p",
      "ana.p",
      "añá",
      "@@ana",
    ]) {
      expect(validateUsername(raw)).toEqual({
        ok: false,
        error: AUTH_MESSAGES.invalidUsername,
      });
    }
  });

  it("rechaza los nombres reservados y el del sitio, con mayúsculas o @", () => {
    for (const raw of ["admin", "@Soporte", " ESTUDIO ", siteUsername()]) {
      expect(validateUsername(raw)).toEqual({
        ok: false,
        error: AUTH_MESSAGES.usernameReserved,
      });
    }
  });

  it("acepta nombres que solo contienen uno reservado", () => {
    expect(validateUsername("admin_ana")).toEqual({
      ok: true,
      value: "admin_ana",
    });
  });
});

describe("siteUsername", () => {
  it("pasa el nombre del sitio a la forma de un @usuario", () => {
    expect(siteUsername("Jflores")).toBe("jflores");
    expect(siteUsername("Lecturas Perú")).toBe("lecturasperu");
    expect(siteUsername("La_Casa 2")).toBe("la_casa2");
  });
});

describe("validatePassword", () => {
  it("acepta 8 caracteres con una letra y un número, sin recortarla", () => {
    expect(validatePassword(" abcdef1")).toEqual({
      ok: true,
      value: " abcdef1",
    });
  });

  it("rechaza menos de 8 caracteres, sin letra o sin número", () => {
    for (const raw of ["abcde12", "12345678", "abcdefgh", "ñbcdef1"]) {
      expect(validatePassword(raw)).toEqual({
        ok: false,
        error: AUTH_MESSAGES.weakPassword,
      });
    }
  });

  it("la letra debe ser de la a a la z, como exige Supabase", () => {
    expect(validatePassword("ññññññ12")).toEqual({
      ok: false,
      error: AUTH_MESSAGES.weakPassword,
    });
    expect(validatePassword("ñññññña1").ok).toBe(true);
  });

  it("cuenta el límite de 72 en bytes, no en caracteres", () => {
    expect(validatePassword(`a1${"x".repeat(70)}`).ok).toBe(true);
    expect(validatePassword(`a1${"x".repeat(71)}`)).toEqual({
      ok: false,
      error: AUTH_MESSAGES.passwordTooLong,
    });
    // 4 bytes por emoji: 2 + 17 × 4 = 70 bytes; uno más pasa de 72.
    expect(validatePassword(`a1${"😀".repeat(17)}`).ok).toBe(true);
    expect(validatePassword(`a1${"😀".repeat(18)}`)).toEqual({
      ok: false,
      error: AUTH_MESSAGES.passwordTooLong,
    });
  });
});

describe("validatePhone", () => {
  it("vacío es válido y no guarda nada", () => {
    expect(validatePhone("   ")).toEqual({ ok: true, value: null });
  });

  it("9 dígitos que empiezan por 9 son un celular de Perú", () => {
    expect(validatePhone("987 654 321")).toEqual({
      ok: true,
      value: "+51987654321",
    });
  });

  it("acepta el formato internacional con espacios, guiones y paréntesis", () => {
    expect(validatePhone("+51 (987) 654-321")).toEqual({
      ok: true,
      value: "+51987654321",
    });
    expect(validatePhone("+1 202.555.0143")).toEqual({
      ok: true,
      value: "+12025550143",
    });
  });

  it("rechaza números sin prefijo que no son celulares de Perú y prefijos inválidos", () => {
    for (const raw of [
      "12345678",
      "887654321",
      "9876543210",
      "+0987654321",
      "+5112345",
      "+51 98765432101234",
      "00 51 987654321",
      "987-abc-321",
    ]) {
      expect(validatePhone(raw)).toEqual({
        ok: false,
        error: AUTH_MESSAGES.invalidPhone,
      });
    }
  });
});

describe("parseLoginIdentifier", () => {
  it("un @usuario reservado se puede usar para entrar (las cuentas lo conservan)", () => {
    expect(parseLoginIdentifier("@Admin")).toEqual({
      ok: true,
      kind: "username",
      username: "admin",
    });
    expect(parseLoginIdentifier(siteUsername())).toEqual({
      ok: true,
      kind: "username",
      username: siteUsername(),
    });
  });

  it("un @ en medio es un correo", () => {
    expect(parseLoginIdentifier(" Ana@Correo.pe ")).toEqual({
      ok: true,
      kind: "email",
      email: "ana@correo.pe",
    });
  });

  it("sin @, o con @ solo al inicio, es un @usuario", () => {
    expect(parseLoginIdentifier("@Ana_P")).toEqual({
      ok: true,
      kind: "username",
      username: "ana_p",
    });
    expect(parseLoginIdentifier("ana_p")).toEqual({
      ok: true,
      kind: "username",
      username: "ana_p",
    });
  });

  it("vacío pide escribir algo", () => {
    expect(parseLoginIdentifier("  ")).toEqual({
      ok: false,
      error: AUTH_MESSAGES.missingIdentifier,
    });
  });

  it("un correo o un @usuario mal escritos dan su error", () => {
    expect(parseLoginIdentifier("ana@correo")).toEqual({
      ok: false,
      error: AUTH_MESSAGES.invalidEmail,
    });
    expect(parseLoginIdentifier("an")).toEqual({
      ok: false,
      error: AUTH_MESSAGES.invalidIdentifier,
    });
  });
});

describe("readRegistration", () => {
  const valid = {
    username: "@Ana_P",
    email: "Ana@Correo.pe",
    displayName: "  Ana   Pérez ",
    password: "secreta123",
    phone: "987 654 321",
  };

  it("devuelve los datos normalizados como los guarda la base", () => {
    expect(readRegistration(valid)).toEqual({
      ok: true,
      value: {
        username: "ana_p",
        email: "ana@correo.pe",
        displayName: "Ana Pérez",
        password: "secreta123",
        phone: "+51987654321",
      },
    });
  });

  it("el teléfono vacío queda como null", () => {
    expect(readRegistration({ ...valid, phone: "" })).toMatchObject({
      ok: true,
      value: { phone: null },
    });
  });

  it("informa a la vez el error de cada campo", () => {
    expect(
      readRegistration({
        username: "a",
        email: "ana",
        displayName: " ",
        password: "corta",
        phone: "123",
      }),
    ).toEqual({
      ok: false,
      errors: {
        username: AUTH_MESSAGES.invalidUsername,
        email: AUTH_MESSAGES.invalidEmail,
        displayName: "Escribe un nombre.",
        password: AUTH_MESSAGES.weakPassword,
        phone: AUTH_MESSAGES.invalidPhone,
      },
    });
  });

  it("solo marca los campos que fallan", () => {
    expect(readRegistration({ ...valid, password: "sinnumeros" })).toEqual({
      ok: false,
      errors: { password: AUTH_MESSAGES.weakPassword },
    });
  });
});

describe("isUnknownOtpAccount", () => {
  it("otp_disabled es un correo sin cuenta al entrar con código", () => {
    expect(isUnknownOtpAccount({ code: "otp_disabled", status: 422 })).toBe(
      true,
    );
    expect(isUnknownOtpAccount({ code: "otp_expired", status: 403 })).toBe(
      false,
    );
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

  it("traduce los errores de la contraseña (spec 0008)", () => {
    expect(authErrorMessage({ code: "invalid_credentials", status: 400 })).toBe(
      AUTH_MESSAGES.invalidCredentials,
    );
    expect(authErrorMessage({ code: "email_not_confirmed", status: 400 })).toBe(
      AUTH_MESSAGES.emailNotConfirmed,
    );
    expect(authErrorMessage({ code: "weak_password", status: 422 })).toBe(
      AUTH_MESSAGES.weakPassword,
    );
    expect(authErrorMessage({ code: "same_password", status: 422 })).toBe(
      AUTH_MESSAGES.samePassword,
    );
    expect(
      authErrorMessage({ code: "reauthentication_needed", status: 400 }),
    ).toBe(AUTH_MESSAGES.reauthenticationNeeded);
  });

  it("no revela si un correo ya tiene cuenta", () => {
    expect(authErrorMessage({ code: "user_already_exists", status: 422 })).toBe(
      AUTH_MESSAGES.unknown,
    );
    expect(authErrorMessage({ code: "email_exists", status: 422 })).toBe(
      AUTH_MESSAGES.unknown,
    );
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
