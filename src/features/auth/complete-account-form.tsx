"use client";

import { useActionState, useLayoutEffect, useRef, useState } from "react";

import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";
import { TextField } from "@/features/auth/form-fields";
import { buttonClassName } from "@/components/ui/button-styles";
import {
  IDLE,
  type CompleteAccountField,
  type CompleteAccountState,
} from "@/features/auth/sign-in-model";

interface CompleteAccountFormProps {
  next: string;
  /** Solo si aún no eligió su nombre público. */
  needsName: boolean;
  completeAccount: (
    previous: CompleteAccountState,
    formData: FormData,
  ) => Promise<CompleteAccountState>;
}

/** Elegir el `@usuario` (y el nombre, si falta) en una cuenta anterior a la spec 0008. */
export function CompleteAccountForm({
  next,
  needsName,
  completeAccount,
}: CompleteAccountFormProps) {
  const [state, action, saving] = useActionState(completeAccount, IDLE);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const usernameRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const generalRef = useRef<HTMLParagraphElement>(null);
  const errorFor = (field: CompleteAccountField) =>
    state.status === "error" ? (state.fieldErrors[field] ?? null) : null;

  useLayoutEffect(() => {
    if (state.status !== "error") return;
    if (state.fieldErrors.username !== undefined) usernameRef.current?.focus();
    else if (state.fieldErrors.displayName !== undefined) {
      nameRef.current?.focus();
    } else generalRef.current?.focus();
  }, [state]);

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name={NEXT_PATH_PARAM} value={next} />
      <TextField
        label="@usuario"
        name="username"
        value={username}
        onChange={setUsername}
        autoComplete="username"
        hint="De 3 a 30: letras minúsculas, números o _. Es público y no se podrá cambiar por ahora."
        error={errorFor("username")}
        inputRef={usernameRef}
      />
      {needsName ? (
        <TextField
          label="Nombre público"
          name="displayName"
          value={displayName}
          onChange={setDisplayName}
          autoComplete="nickname"
          hint="Así aparecerás en los comentarios."
          error={errorFor("displayName")}
          inputRef={nameRef}
        />
      ) : null}
      {state.status === "error" && state.message !== null ? (
        <p
          ref={generalRef}
          role="alert"
          tabIndex={-1}
          className="text-sm text-accent"
        >
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={saving}
        className={buttonClassName("primary")}
      >
        {saving ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}
