import type { Ref } from "react";

import { cn } from "@/lib/cn";

/** Piezas compartidas por los formularios de acceso. */

export const fieldClassName =
  "min-h-11 w-full rounded-xl border border-control bg-surface px-4 text-base text-fg transition-colors duration-150 placeholder:text-fg-muted focus:border-accent focus:outline-2 focus:outline-offset-2 focus:outline-accent aria-invalid:border-accent disabled:cursor-not-allowed disabled:text-fg-muted";

/** Enlaces y botones de texto que acompañan a un formulario. */
export const textLinkClassName =
  "inline-flex min-h-11 items-center text-sm text-fg underline underline-offset-4";

interface FieldErrorProps {
  id: string;
  message: string | null;
}

/** Error junto al campo; el campo lo enlaza con `aria-describedby`. */
export function FieldError({ id, message }: FieldErrorProps) {
  if (message === null) return null;
  return (
    <p id={id} role="alert" className="animate-notice-in text-sm text-accent">
      {message}
    </p>
  );
}

interface FormNoticeProps {
  tone: "success" | "error";
  message: string;
  /** Recibe el foco al aparecer. */
  ref: Ref<HTMLParagraphElement>;
}

/** Resultado de enviar un formulario, cuando no es de un campo concreto. */
export function FormNotice({ tone, message, ref }: FormNoticeProps) {
  return (
    <p
      ref={ref}
      role={tone === "error" ? "alert" : "status"}
      tabIndex={-1}
      className={cn(
        "animate-notice-in rounded-xl border-l-4 bg-surface-strong px-4 py-3 text-sm",
        tone === "error" ? "border-accent text-accent" : "border-fg text-fg",
      )}
    >
      {message}
    </p>
  );
}
