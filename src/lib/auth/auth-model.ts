/**
 * Reglas del acceso (specs 0003 y 0008): validar el correo, el código, el nombre público,
 * el `@usuario`, la contraseña y el teléfono, y traducir los errores de Supabase Auth a
 * mensajes para la persona.
 */

import { SITE_NAME } from "@/lib/site";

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

/** Misma regla que la base (`private.normalize_username`): sin `@` inicial y en minúsculas. */
const USERNAME_SHAPE = /^[a-z0-9_]{3,30}$/u;

/**
 * Los mismos nombres que `private.reserved_usernames` (migración `perfiles_y_seguir`,
 * spec 0006): si se añade uno, va en los dos sitios. La base es la barrera; esto da el
 * mensaje antes de enviar.
 */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  "admin",
  "administrador",
  "soporte",
  "ayuda",
  "moderacion",
  "moderador",
  "sistema",
  "root",
  "oficial",
  "staff",
  "equipo",
  "autor",
  "libros",
  "quotes",
  "estudio",
  "entrar",
  "registro",
  "recuperar",
  "cuenta",
  "perfil",
  "api",
]);

/**
 * El nombre del sitio como `@usuario` ("Jflores" → "jflores"). No está en la base porque
 * es provisional y vive solo en `SITE_NAME`.
 */
export function siteUsername(siteName: string = SITE_NAME): string {
  return siteName
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9_]/gu, "");
}

/**
 * Un `@usuario` con la forma de la base, o `null`. Sin mirar los reservados: sirve para
 * buscar uno que ya existe (al entrar), porque las cuentas que ya tenían un nombre
 * reservado lo conservan.
 */
export function normalizeUsername(raw: string): string | null {
  const value = raw.trim().replace(/^@/u, "").toLowerCase();
  return USERNAME_SHAPE.test(value) ? value : null;
}

/** Un `@usuario` que alguien quiere elegir: con la forma de la base y no reservado. */
export function validateUsername(raw: string): FieldValidation {
  const value = normalizeUsername(raw);
  if (value === null) {
    return { ok: false, error: AUTH_MESSAGES.invalidUsername };
  }
  if (RESERVED_USERNAMES.has(value) || value === siteUsername()) {
    return { ok: false, error: AUTH_MESSAGES.usernameReserved };
  }
  return { ok: true, value };
}

export const PASSWORD_MIN_LENGTH = 8;
/** Límite de bcrypt, que usa Supabase Auth: lo que pase de 72 bytes no cuenta. */
export const PASSWORD_MAX_BYTES = 72;

/**
 * Las reglas que se configuran en Supabase (longitud mínima 8, "letters and digits"):
 * Auth exige una letra de la `a` a la `z` (mayúscula o minúscula) y un dígito del 0 al 9.
 * La contraseña no se recorta: un espacio al inicio o al final también cuenta.
 */
export function validatePassword(raw: string): FieldValidation {
  if (new TextEncoder().encode(raw).length > PASSWORD_MAX_BYTES) {
    return { ok: false, error: AUTH_MESSAGES.passwordTooLong };
  }
  const longEnough = [...raw].length >= PASSWORD_MIN_LENGTH;
  if (!longEnough || !/[a-z]/iu.test(raw) || !/[0-9]/u.test(raw)) {
    return { ok: false, error: AUTH_MESSAGES.weakPassword };
  }
  return { ok: true, value: raw };
}

/** El teléfono es opcional: vacío es válido y se guarda como ausente. */
export type PhoneValidation =
  { ok: true; value: string | null } | { ok: false; error: string };

/** Formato internacional (E.164), como el `check` de `profile_contacts`. */
const E164_SHAPE = /^\+[1-9][0-9]{7,14}$/u;
/** Un celular de Perú escrito sin prefijo: 9 dígitos que empiezan por 9. */
const PERU_MOBILE_SHAPE = /^9[0-9]{8}$/u;

export function validatePhone(raw: string): PhoneValidation {
  const value = raw.replace(/[\s().-]/gu, "");
  if (value === "") return { ok: true, value: null };
  if (E164_SHAPE.test(value)) return { ok: true, value };
  if (PERU_MOBILE_SHAPE.test(value)) return { ok: true, value: `+51${value}` };
  return { ok: false, error: AUTH_MESSAGES.invalidPhone };
}

/** Con qué se identifica la persona al entrar con contraseña. */
export type LoginIdentifier =
  | { ok: true; kind: "email"; email: string }
  | { ok: true; kind: "username"; username: string }
  | { ok: false; error: string };

/**
 * Un `@` después del primer carácter significa correo; si no, es un `@usuario` (con o
 * sin la `@` inicial).
 */
export function parseLoginIdentifier(raw: string): LoginIdentifier {
  const value = raw.trim();
  if (value === "")
    return { ok: false, error: AUTH_MESSAGES.missingIdentifier };
  if (value.indexOf("@", 1) > 0) {
    const email = validateEmail(value);
    return email.ok
      ? { ok: true, kind: "email", email: email.value }
      : { ok: false, error: email.error };
  }
  const username = normalizeUsername(value);
  return username !== null
    ? { ok: true, kind: "username", username }
    : { ok: false, error: AUTH_MESSAGES.invalidIdentifier };
}

export type RegistrationField =
  "username" | "email" | "displayName" | "password" | "phone";

/** Datos del registro ya validados y normalizados como los guarda la base. */
export interface Registration {
  username: string;
  email: string;
  displayName: string;
  password: string;
  /** E.164, o null si no lo dio. */
  phone: string | null;
}

export type RegistrationValidation =
  | { ok: true; value: Registration }
  | { ok: false; errors: Partial<Record<RegistrationField, string>> };

/** Valida todos los campos a la vez: el formulario muestra cada error junto a su campo. */
export function readRegistration(
  raw: Readonly<Record<RegistrationField, string>>,
): RegistrationValidation {
  const username = validateUsername(raw.username);
  const email = validateEmail(raw.email);
  const displayName = validateDisplayName(raw.displayName);
  const password = validatePassword(raw.password);
  const phone = validatePhone(raw.phone);
  if (username.ok && email.ok && displayName.ok && password.ok && phone.ok) {
    return {
      ok: true,
      value: {
        username: username.value,
        email: email.value,
        displayName: displayName.value,
        password: password.value,
        phone: phone.value,
      },
    };
  }
  const errors: Partial<Record<RegistrationField, string>> = {};
  if (!username.ok) errors.username = username.error;
  if (!email.ok) errors.email = email.error;
  if (!displayName.ok) errors.displayName = displayName.error;
  if (!password.ok) errors.password = password.error;
  if (!phone.ok) errors.phone = phone.error;
  return { ok: false, errors };
}

/**
 * Entrar con código ya no crea cuentas (`shouldCreateUser: false`): para un correo sin
 * cuenta Supabase responde `otp_disabled`. La app contesta como si hubiera enviado el
 * código, para no revelar qué correos están registrados.
 */
export function isUnknownOtpAccount(error: AuthErrorInfo): boolean {
  return error.code === "otp_disabled";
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
  invalidUsername: "Usa de 3 a 30 letras minúsculas, números o _.",
  usernameTaken: "Ese @usuario ya existe. Prueba con otro.",
  usernameReserved: "Ese @usuario está reservado. Prueba con otro.",
  weakPassword: "Usa al menos 8 caracteres, con una letra y un número.",
  passwordTooLong: "La contraseña es demasiado larga: usa hasta 72 caracteres.",
  samePassword: "La contraseña nueva debe ser distinta de la actual.",
  invalidPhone: "Revisa el número: 9 dígitos o con el código de país (+51…).",
  missingIdentifier: "Escribe tu @usuario o tu correo.",
  invalidIdentifier: "Revisa el @usuario o el correo.",
  invalidCredentials: "El @usuario, el correo o la contraseña no coinciden.",
  emailNotConfirmed: "Confirma tu cuenta con el código que te enviamos.",
  missingPassword: "Escribe tu contraseña.",
  reauthenticationNeeded:
    "Por seguridad, vuelve a entrar antes de cambiar la contraseña.",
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
    case "invalid_credentials":
      return AUTH_MESSAGES.invalidCredentials;
    case "email_not_confirmed":
      return AUTH_MESSAGES.emailNotConfirmed;
    case "weak_password":
      return AUTH_MESSAGES.weakPassword;
    case "same_password":
      return AUTH_MESSAGES.samePassword;
    case "reauthentication_needed":
    case "reauthentication_not_valid":
      return AUTH_MESSAGES.reauthenticationNeeded;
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
