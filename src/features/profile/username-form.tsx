"use client";

import { useActionState, useLayoutEffect, useRef, useState } from "react";

import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormNotice } from "@/features/auth/form-styles";
import { TextField } from "@/features/auth/form-fields";
import { IDLE } from "@/features/auth/sign-in-model";
import type { UsernameState } from "@/features/profile/profile-model";
import { formatDate } from "@/lib/domain/books";

interface UsernameFormProps {
  currentUsername: string;
  /** Desde cuándo se puede volver a cambiar (ISO), o null si ya se puede. */
  availableAt: string | null;
  saveUsername: (
    previous: UsernameState,
    formData: FormData,
  ) => Promise<UsernameState>;
  texts: Pick<Dictionary["account"], "profile" | "fields" | "saving">;
}

/**
 * Cambiar el `@usuario`, como mucho cada 30 días. Antes de guardar avisa de que el enlace
 * viejo deja de funcionar; si aún no se puede, el campo va deshabilitado con la fecha.
 */
export function UsernameForm({
  currentUsername,
  availableAt,
  saveUsername,
  texts,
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
        label={texts.fields.username}
        name="username"
        value={locked ? currentUsername : username}
        onChange={setUsername}
        autoComplete="username"
        disabled={locked}
        hint={
          locked
            ? fillText(texts.profile.usernameLocked, {
                date: formatDate(availableAt),
              })
            : fillText(texts.profile.usernameWarning, {
                username: currentUsername,
              })
        }
        error={state.status === "error" ? state.message : null}
        inputRef={inputRef}
      />
      {state.status === "saved" ? (
        <FormNotice
          ref={statusRef}
          tone="success"
          message={fillText(texts.profile.usernameSaved, {
            username: state.username,
          })}
        />
      ) : null}
      {locked ? null : (
        <SubmitButton
          label={texts.profile.usernameSubmit}
          pendingLabel={texts.saving}
          pending={saving}
        />
      )}
    </form>
  );
}
