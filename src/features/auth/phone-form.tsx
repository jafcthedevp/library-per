"use client";

import { useActionState, useLayoutEffect, useRef, useState } from "react";

import type { Dictionary } from "@/lib/i18n/dictionary";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormNotice } from "@/features/auth/form-styles";
import { TextField } from "@/features/auth/form-fields";
import { IDLE, type PhoneState } from "@/features/auth/sign-in-model";

interface PhoneFormProps {
  /** Teléfono guardado (E.164), o null si no hay. */
  currentPhone: string | null;
  savePhone: (previous: PhoneState, formData: FormData) => Promise<PhoneState>;
  texts: Dictionary["account"];
}

/** Ver, cambiar o quitar el teléfono propio (spec 0008). Vacío lo quita. */
export function PhoneForm({ currentPhone, savePhone, texts }: PhoneFormProps) {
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
        label={texts.fields.phone}
        name="phone"
        type="tel"
        inputMode="tel"
        value={phone}
        onChange={setPhone}
        autoComplete="tel"
        hint={texts.fields.phoneRemoveHint}
        error={state.status === "error" ? state.message : null}
        inputRef={inputRef}
      />
      {state.status === "saved" ? (
        <FormNotice
          ref={statusRef}
          tone="success"
          message={
            state.phone === null ? texts.phone.removed : texts.phone.saved
          }
        />
      ) : null}
      <SubmitButton
        label={texts.save}
        pendingLabel={texts.saving}
        pending={saving}
      />
    </form>
  );
}
