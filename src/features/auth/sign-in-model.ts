/**
 * Estado de los formularios de acceso (specs 0003 y 0008). Lógica pura, sin React.
 */
import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import type { RegistrationField } from "@/lib/auth/auth-model";
import { routes } from "@/lib/routes";

/** Segundos que Supabase exige entre dos envíos de código al mismo correo. */
export const RESEND_WAIT_SECONDS = 60;

export type RequestCodeState =
  | { status: "idle" }
  | { status: "error"; message: string; email: string }
  | { status: "sent"; email: string };

export type VerifyCodeState =
  { status: "idle" } | { status: "error"; message: string };

export type DisplayNameState =
  { status: "idle" } | { status: "error"; message: string; value: string };

/** Errores junto a cada campo del registro. */
export type RegistrationFieldErrors = Partial<
  Record<RegistrationField, string>
>;

/**
 * Registro (spec 0008). `sent`: Supabase envió el código (o fingió hacerlo, si el correo
 * ya tenía cuenta). `phoneFailed`: la cuenta quedó abierta, pero el teléfono no se guardó.
 */
export type RegisterState =
  | { status: "idle" }
  | {
      status: "error";
      /** Error que no es de un campo (red, límite de envíos…). */
      message: string | null;
      fieldErrors: RegistrationFieldErrors;
    }
  | { status: "sent"; email: string; phone: string | null }
  | { status: "phoneFailed"; next: string };

export type ConfirmSignupState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "phoneFailed"; next: string };

export type ResendCodeState =
  | { status: "idle" }
  | { status: "sent" }
  | { status: "error"; message: string };

export type CompleteAccountField = "username" | "displayName";

export type CompleteAccountState =
  | { status: "idle" }
  | {
      status: "error";
      message: string | null;
      fieldErrors: Partial<Record<CompleteAccountField, string>>;
    };

/**
 * Entrar con contraseña (spec 0008). `unconfirmed`: la contraseña es correcta pero la
 * cuenta no se confirmó; se reenvía el código y se pasa a ese paso.
 */
export type PasswordSignInState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      /** Campo al que pertenece el error; null si es de los dos (credenciales) o general. */
      field: "identifier" | "password" | null;
    }
  | { status: "unconfirmed"; email: string };

export type PasswordState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "saved" };

export type PhoneState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "saved"; phone: string | null };

export const IDLE = { status: "idle" } as const;

/** Lo que decide adónde va una persona al entrar. */
export interface AccountSetup {
  username: string | null;
  hasChosenName: boolean;
}

/**
 * Una cuenta sin `@usuario` (anterior a la spec 0008) o sin nombre elegido pasa antes por
 * "Completa tu cuenta"; las demás vuelven a `next`.
 */
export function afterSignInPath(account: AccountSetup, next: string): string {
  return account.username === null || !account.hasChosenName
    ? routes.accountComplete(next)
    : next;
}

/** Segundos que faltan para poder reenviar, contados desde que llegó el último envío. */
export function resendSecondsLeft(sentAtMs: number, nowMs: number): number {
  const left = Math.ceil(
    (sentAtMs + RESEND_WAIT_SECONDS * 1000 - nowMs) / 1000,
  );
  return Math.min(RESEND_WAIT_SECONDS, Math.max(0, left));
}

/** Texto del botón de reenvío: con la cuenta atrás mientras está bloqueado. */
export function resendLabel(
  texts: Pick<Dictionary["account"]["code"], "resend" | "resendIn">,
  secondsLeft: number,
): string {
  if (secondsLeft <= 0) return texts.resend;
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, "0");
  return fillText(texts.resendIn, { time: `${minutes}:${seconds}` });
}
