"use client";

import { useActionState, useLayoutEffect, useRef, useState } from "react";

import { TextField } from "@/features/auth/form-fields";
import { primaryButtonClassName } from "@/features/auth/form-styles";
import { IDLE } from "@/features/auth/sign-in-model";
import {
  usernameChangeWarning,
  usernameLockedNote,
  type UsernameState,
} from "@/features/profile/profile-model";

interface UsernameFormProps {
  currentUsername: string;
  /** Desde cuándo se puede volver a cambiar (ISO), o null si ya se puede. */
  availableAt: string | null;
  saveUsername: (
    previous: UsernameState,
    formData: FormData,
  ) => Promise<UsernameState>;
}

/**
 * Cambiar el `@usuario`, como mucho cada 30 días. Antes de guardar avisa de que el enlace
 * viejo deja de funcionar; si aún no se puede, el campo va deshabilitado con la fecha.
 */
export function UsernameForm({
  currentUsername,
  availableAt,
  saveUsername,
}: UsernameFormProps) {
  const [state, action, saving] = useActionState(saveUsername, IDLE);
  const [username, setUsername] = useState(currentUsername);
  const inputRef = useRef<HTMLInputElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const locked = availableAt !== null;

  useLayoutEffect(() => {
    if (state.status === "error") inputRef.current?.focus();
    if (state.status === "saved") statusRef.current?.focus();
  }, [state]);

  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <TextField
        label="@usuario"
        name="username"
        value={locked ? currentUsername : username}
        onChange={setUsername}
        autoComplete="username"
        disabled={locked}
        hint={
          locked
            ? usernameLockedNote(availableAt)
            : usernameChangeWarning(currentUsername)
        }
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
          Tu @usuario ahora es @{state.username}.
        </p>
      ) : null}
      {locked ? null : (
        <button
          type="submit"
          disabled={saving}
          className={primaryButtonClassName}
        >
          {saving ? "Guardando…" : "Cambiar @usuario"}
        </button>
      )}
    </form>
  );
}
