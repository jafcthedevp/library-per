"use client";

import { useActionState, useLayoutEffect, useId, useRef } from "react";

import { DISPLAY_NAME_MAX_LENGTH } from "@/lib/auth/auth-model";
import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";
import { IDLE, type DisplayNameState } from "@/features/auth/sign-in-model";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import { SubmitButton } from "@/components/ui/submit-button";
import { FieldError, fieldClassName } from "@/features/auth/form-styles";

interface DisplayNameFormProps {
  /** Nombre actual si ya lo eligió; vacío la primera vez (no se propone "Lector"). */
  currentName: string;
  next: string;
  saveDisplayName: (
    previous: DisplayNameState,
    formData: FormData,
  ) => Promise<DisplayNameState>;
  texts: Dictionary["account"];
}

/** Elegir o cambiar el nombre público (spec 0003). */
export function DisplayNameForm({
  currentName,
  next,
  saveDisplayName,
  texts,
}: DisplayNameFormProps) {
  const [state, action, saving] = useActionState(saveDisplayName, IDLE);
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const error = state.status === "error" ? state.message : null;

  useLayoutEffect(() => {
    if (state.status === "error") inputRef.current?.focus();
  }, [state]);

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name={NEXT_PATH_PARAM} value={next} />
      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="text-sm font-medium text-fg">
          {texts.fields.displayName}
        </label>
        <input
          ref={inputRef}
          id={inputId}
          name="displayName"
          type="text"
          autoComplete="nickname"
          required
          defaultValue={state.status === "error" ? state.value : currentName}
          aria-invalid={error !== null}
          aria-describedby={error !== null ? `${hintId} ${errorId}` : hintId}
          className={fieldClassName}
        />
        <p id={hintId} className="text-sm text-fg-muted">
          {fillText(texts.fields.displayNameLimitHint, {
            max: DISPLAY_NAME_MAX_LENGTH,
          })}
        </p>
        <FieldError id={errorId} message={error} />
      </div>
      <SubmitButton
        label={texts.save}
        pendingLabel={texts.saving}
        pending={saving}
      />
    </form>
  );
}
