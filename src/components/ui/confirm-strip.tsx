"use client";

import { useId, useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

interface ConfirmStripProps {
  question: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Mientras la acción está en camino, los botones no responden. */
  pending: boolean;
  className?: string;
  /** Clases de los dos botones (el color depende del fondo). */
  buttonClassName?: string;
}

/**
 * Confirmación en línea, junto a lo que se va a cambiar: la pregunta y dos botones. El
 * foco empieza en "Cancelar" para que un Enter distraído no borre nada; Escape cancela.
 */
export function ConfirmStrip({
  question,
  confirmLabel,
  onConfirm,
  onCancel,
  pending,
  className,
  buttonClassName,
}: ConfirmStripProps) {
  const questionId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    cancelRef.current?.focus();
  }, []);

  function cancelWithEscape(event: KeyboardEvent) {
    if (event.key !== "Escape" || pending) return;
    event.preventDefault();
    onCancel();
  }

  return (
    <div
      role="group"
      aria-labelledby={questionId}
      onKeyDown={cancelWithEscape}
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      <p id={questionId} className="flex-1 basis-48">
        {question}
      </p>
      <button
        type="button"
        onClick={onConfirm}
        disabled={pending}
        className={cn(
          "min-h-11 cursor-pointer rounded-full border px-4 font-semibold disabled:cursor-wait disabled:opacity-60",
          buttonClassName,
        )}
      >
        {confirmLabel}
      </button>
      <button
        ref={cancelRef}
        type="button"
        onClick={onCancel}
        disabled={pending}
        className={cn(
          "min-h-11 cursor-pointer rounded-full border px-4 disabled:opacity-60",
          buttonClassName,
        )}
      >
        Cancelar
      </button>
    </div>
  );
}
