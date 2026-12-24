"use client";

import { useActionState, useLayoutEffect, useRef, useState } from "react";

import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormNotice } from "@/features/auth/form-styles";
import { TextField } from "@/features/auth/form-fields";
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
  texts: Dictionary["account"];
}

/** Elegir el `@usuario` (y el nombre, si falta) en una cuenta anterior a la spec 0008. */
export function CompleteAccountForm({
  next,
  needsName,
  completeAccount,
  texts,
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
        label={texts.fields.username}
        name="username"
        value={username}
        onChange={setUsername}
        autoComplete="username"
        hint={texts.fields.usernameOnceHint}
        error={errorFor("username")}
        inputRef={usernameRef}
      />
      {needsName ? (
        <TextField
          label={texts.fields.displayName}
          name="displayName"
          value={displayName}
          onChange={setDisplayName}
          autoComplete="nickname"
          hint={texts.fields.displayNameHint}
          error={errorFor("displayName")}
          inputRef={nameRef}
        />
      ) : null}
      {state.status === "error" && state.message !== null ? (
        <FormNotice ref={generalRef} tone="error" message={state.message} />
      ) : null}
      <SubmitButton
        label={texts.save}
        pendingLabel={texts.saving}
        pending={saving}
      />
    </form>
  );
}
