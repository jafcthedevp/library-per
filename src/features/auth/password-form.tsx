"use client";

import { Link } from "@/components/ui/link";
import { useActionState, useLayoutEffect, useRef, useState } from "react";

import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormNotice } from "@/features/auth/form-styles";
import { PasswordField } from "@/features/auth/form-fields";
import { buttonClassName } from "@/components/ui/button-styles";
import { IDLE, type PasswordState } from "@/features/auth/sign-in-model";

interface PasswordFormProps {
  next: string;
  updatePassword: (
    previous: PasswordState,
    formData: FormData,
  ) => Promise<PasswordState>;
  texts: Dictionary["account"];
}

/** Crear o cambiar la contraseña con la sesión abierta (spec 0008). */
export function PasswordForm({
  next,
  updatePassword,
  texts,
}: PasswordFormProps) {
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
        <FormNotice
          ref={savedRef}
          tone="success"
          message={texts.password.saved}
        />
        <Link href={next} className={buttonClassName("primary")}>
          {texts.continue}
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name={NEXT_PATH_PARAM} value={next} />
      <PasswordField
        label={texts.fields.newPassword}
        texts={texts.fields}
        name="password"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        hint={texts.fields.passwordHint}
        error={state.status === "error" ? state.message : null}
        inputRef={inputRef}
      />
      <SubmitButton
        label={texts.password.submit}
        pendingLabel={texts.saving}
        pending={saving}
      />
    </form>
  );
}
