/**
 * Estado de los formularios de acceso (spec 0003). Lógica pura, sin React.
 */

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

export const IDLE = { status: "idle" } as const;

/** Segundos que faltan para poder reenviar, contados desde que llegó el último envío. */
export function resendSecondsLeft(sentAtMs: number, nowMs: number): number {
  const left = Math.ceil(
    (sentAtMs + RESEND_WAIT_SECONDS * 1000 - nowMs) / 1000,
  );
  return Math.min(RESEND_WAIT_SECONDS, Math.max(0, left));
}

/** Texto del botón de reenvío: con la cuenta atrás mientras está bloqueado. */
export function resendLabel(secondsLeft: number): string {
  if (secondsLeft <= 0) return "Reenviar código";
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, "0");
  return `Reenviar código (${minutes}:${seconds})`;
}

/** Lee un campo de texto de un formulario; un archivo o un campo ausente cuenta como vacío. */
export function formText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}
