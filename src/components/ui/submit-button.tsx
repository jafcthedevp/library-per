"use client";

import { buttonClassName } from "@/components/ui/button-styles";

interface SubmitButtonProps {
  label: string;
  /** Lo que dice mientras se envía. */
  pendingLabel: string;
  pending: boolean;
}

/**
 * Botón que envía un formulario. Mientras se envía no se deshabilita, para no perder el
 * foco: ignora la pulsación (y con ella el Enter de un campo). Los dos textos ocupan la
 * misma celda, así que el ancho no cambia.
 */
export function SubmitButton({
  label,
  pendingLabel,
  pending,
}: SubmitButtonProps) {
  return (
    <button
      type="submit"
      aria-disabled={pending}
      onClick={(event) => {
        if (pending) event.preventDefault();
      }}
      className={buttonClassName("primary")}
    >
      <span className="grid">
        <ButtonText text={label} shown={!pending} />
        <ButtonText text={pendingLabel} shown={pending} />
      </span>
    </button>
  );
}

function ButtonText({ text, shown }: { text: string; shown: boolean }) {
  return (
    <span
      aria-hidden={!shown}
      className={
        shown ? "col-start-1 row-start-1" : "invisible col-start-1 row-start-1"
      }
    >
      {text}
    </span>
  );
}
