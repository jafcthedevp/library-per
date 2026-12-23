/** Piezas compartidas por los formularios de acceso. */

export const fieldClassName =
  "min-h-11 w-full rounded-xl border border-control bg-surface px-4 text-base text-fg placeholder:text-fg-muted focus:border-accent focus:outline-2 focus:outline-offset-2 focus:outline-accent aria-invalid:border-accent disabled:cursor-not-allowed disabled:text-fg-muted";

interface FieldErrorProps {
  id: string;
  message: string | null;
}

/** Error junto al campo; el campo lo enlaza con `aria-describedby`. */
export function FieldError({ id, message }: FieldErrorProps) {
  if (message === null) return null;
  return (
    <p id={id} role="alert" className="text-sm text-accent">
      {message}
    </p>
  );
}
