/** Piezas compartidas por los formularios de acceso (superficie oscura). */

export const fieldClassName =
  "min-h-11 w-full rounded-xl border border-zinc-600 bg-night-raised px-4 text-base text-snow placeholder:text-zinc-500 focus:border-rose focus:outline-2 focus:outline-offset-2 focus:outline-rose aria-invalid:border-rose disabled:cursor-not-allowed disabled:text-zinc-400";

export const primaryButtonClassName =
  "min-h-11 rounded-full bg-snow px-5 text-sm font-semibold text-night hover:bg-white disabled:cursor-not-allowed disabled:opacity-70";

interface FieldErrorProps {
  id: string;
  message: string | null;
}

/** Error junto al campo; el campo lo enlaza con `aria-describedby`. */
export function FieldError({ id, message }: FieldErrorProps) {
  if (message === null) return null;
  return (
    <p id={id} role="alert" className="text-sm text-rose">
      {message}
    </p>
  );
}
