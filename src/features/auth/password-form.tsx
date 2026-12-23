"use client";

import { Link } from "@/components/ui/link";
import { useActionState, useLayoutEffect, useRef, useState } from "react";

import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";
import { PasswordField } from "@/features/auth/form-fields";
import { primaryButtonClassName } from "@/features/auth/form-styles";
import { IDLE, type PasswordState } from "@/features/auth/sign-in-model";

export const PASSWORD_SAVED_MESSAGE = "Contraseña actualizada.";

interface PasswordFormProps {
  next: string;
  updatePassword: (
    previous: PasswordState,
    formData: FormData,
  ) => Promise<PasswordState>;
}

/** Crear o cambiar la contraseña con la sesión abierta (spec 0008). */
export function PasswordForm({ next, updatePassword }: PasswordFormProps) {
  const [state, action, saving] = useActionState(updatePassword, IDLE);
  const [password, setPassword] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const savedRef = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    if (state.status === "error") inputRef.current?.focus();
    if (state.status === "saved") savedRef.current?.focus();
  }, [state]);

  if (state.status === "saved") {
    return (
      <div className="flex flex-col gap-4">
        <p
          ref={savedRef}
          role="status"
          tabIndex={-1}
          className="text-sm text-snow"
        >
          {PASSWORD_SAVED_MESSAGE}
        </p>
        <Link
          href={next}
          className={`${primaryButtonClassName} flex items-center justify-center no-underline`}
        >
          Continuar
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name={NEXT_PATH_PARAM} value={next} />
      <PasswordField
        label="Contraseña nueva"
        name="password"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        hint="Al menos 8 caracteres, con una letra y un número."
        error={state.status === "error" ? state.message : null}
        inputRef={inputRef}
      />
      <button
        type="submit"
        disabled={saving}
        className={primaryButtonClassName}
      >
        {saving ? "Guardando…" : "Guardar contraseña"}
      </button>
    </form>
  );
}
