"use client";

import { useActionState, useLayoutEffect, useRef, useState } from "react";

import { TextField } from "@/features/auth/form-fields";
import { primaryButtonClassName } from "@/features/auth/form-styles";
import { IDLE, type PhoneState } from "@/features/auth/sign-in-model";

export const PHONE_SAVED_MESSAGE = "Teléfono guardado.";
export const PHONE_REMOVED_MESSAGE = "Quitamos tu teléfono.";

interface PhoneFormProps {
  /** Teléfono guardado (E.164), o null si no hay. */
  currentPhone: string | null;
  savePhone: (previous: PhoneState, formData: FormData) => Promise<PhoneState>;
}

/** Ver, cambiar o quitar el teléfono propio (spec 0008). Vacío lo quita. */
export function PhoneForm({ currentPhone, savePhone }: PhoneFormProps) {
  const [state, action, saving] = useActionState(savePhone, IDLE);
  const [phone, setPhone] = useState(currentPhone ?? "");
  const inputRef = useRef<HTMLInputElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    if (state.status === "error") inputRef.current?.focus();
    if (state.status === "saved") statusRef.current?.focus();
  }, [state]);

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <TextField
        label="Teléfono"
        name="phone"
        type="tel"
        inputMode="tel"
        value={phone}
        onChange={setPhone}
        autoComplete="tel"
        hint="9 dígitos, o con el código de país. Déjalo vacío para quitarlo. Solo lo ves tú."
        error={state.status === "error" ? state.message : null}
        inputRef={inputRef}
      />
      {state.status === "saved" ? (
        <p
          ref={statusRef}
          role="status"
          tabIndex={-1}
          className="text-sm text-snow"
        >
          {state.phone === null ? PHONE_REMOVED_MESSAGE : PHONE_SAVED_MESSAGE}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={saving}
        className={primaryButtonClassName}
      >
        {saving ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}
