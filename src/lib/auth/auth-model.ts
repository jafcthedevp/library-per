/**
 * Reglas del acceso (spec 0003): validar el correo, el código y el nombre público, y
 * traducir los errores de Supabase Auth a mensajes para la persona.
 */

export type FieldValidation =
  { ok: true; value: string } | { ok: false; error: string };

/** Comprobación de forma, no de existencia: la confirma el código que llega al correo. */
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const MAX_EMAIL_LENGTH = 254;

export function validateEmail(raw: string): FieldValidation {
  const value = raw.trim().toLowerCase();
  if (value.length === 0 || value.length > MAX_EMAIL_LENGTH) {
    return { ok: false, error: "Revisa el correo: falta algo." };
  }
  if (!EMAIL_SHAPE.test(value)) {
    return { ok: false, error: "Revisa el correo: falta algo." };
  }
  return { ok: true, value };
}

export const OTP_LENGTH = 6;

export function validateOtpCode(raw: string): FieldValidation {
  const value = raw.replace(/\s+/gu, "");
  if (!new RegExp(`^\\d{${OTP_LENGTH}}$`, "u").test(value)) {
    return {
      ok: false,
      error: `El código tiene ${OTP_LENGTH} dígitos.`,
    };
  }
  return { ok: true, value };
}

export const DISPLAY_NAME_MAX_LENGTH = 40;

/**
 * Misma regla que la base (`profiles_before_update`): espacios normalizados y de 1 a 40
 * caracteres contados como `char_length` (puntos de código, no unidades UTF-16).
 */
export function validateDisplayName(raw: string): FieldValidation {
  const value = raw.trim().replace(/\s+/gu, " ");
  const length = [...value].length;
  if (length === 0) {
    return { ok: false, error: "Escribe un nombre." };
  }
  if (length > DISPLAY_NAME_MAX_LENGTH) {
    return {
      ok: false,
      error: `Máximo ${DISPLAY_NAME_MAX_LENGTH} caracteres (tienes ${length}).`,
    };
  }
  return { ok: true, value };
}

/** Lo que importa de un error de Supabase Auth para elegir el mensaje. */
export interface AuthErrorInfo {
  code: string | undefined;
  status: number | undefined;
}

export const AUTH_MESSAGES = {
  invalidCode: "El código no es válido o ya venció. Pide uno nuevo.",
  rateLimited:
    "Ya enviamos varios códigos. Espera un momento antes de pedir otro.",
  notAuthorized: "Por ahora el acceso está limitado. Vuelve pronto.",
  invalidEmail: "Revisa el correo: falta algo.",
  unknown: "No pudimos completar el acceso. Inténtalo de nuevo.",
} as const;

/**
 * Mensaje para un error de Auth. Los códigos vienen de la API de Supabase Auth; uno
 * desconocido da el mensaje genérico (el detalle se registra en el servidor).
 */
export function authErrorMessage(error: AuthErrorInfo): string {
  switch (error.code) {
    case "otp_expired":
    case "otp_disabled":
      return AUTH_MESSAGES.invalidCode;
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return AUTH_MESSAGES.rateLimited;
    case "email_address_not_authorized":
      return AUTH_MESSAGES.notAuthorized;
    case "email_address_invalid":
    case "validation_failed":
      return AUTH_MESSAGES.invalidEmail;
    default:
      return error.status === 429
        ? AUTH_MESSAGES.rateLimited
        : AUTH_MESSAGES.unknown;
  }
}

/**
 * Auth rechazó la sesión (token inválido, vencido o ya sin refresco): la persona no
 * tiene sesión. Un fallo de red (estado 0) o del servidor (5xx) no es eso: es un error.
 */
export function isRejectedSession(error: AuthErrorInfo): boolean {
  return (
    error.status !== undefined && error.status >= 400 && error.status < 500
  );
}
