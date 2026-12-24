"use client";

import {
  useActionState,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { cn } from "@/lib/cn";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  FieldError,
  fieldClassName,
  FormNotice,
} from "@/features/auth/form-styles";
import { IDLE } from "@/features/auth/sign-in-model";
import {
  bioCounterLabel,
  type BioState,
} from "@/features/profile/profile-model";

interface BioFormProps {
  currentBio: string | null;
  saveBio: (previous: BioState, formData: FormData) => Promise<BioState>;
  texts: Pick<Dictionary["account"], "profile" | "saving">;
}

/** Escribir, cambiar o quitar la biografía propia. Vacía la quita. */
export function BioForm({ currentBio, saveBio, texts }: BioFormProps) {
  const [state, action, saving] = useActionState(saveBio, IDLE);
  const [bio, setBio] = useState(currentBio ?? "");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const inputId = useId();
  const counterId = useId();
  const errorId = useId();
  const error = state.status === "error" ? state.message : null;

  useLayoutEffect(() => {
    if (state.status === "error") inputRef.current?.focus();
    if (state.status === "saved") statusRef.current?.focus();
  }, [state]);

  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="text-sm font-medium text-fg">
          {texts.profile.bio}
        </label>
        <textarea
          ref={inputRef}
          id={inputId}
          name="bio"
          rows={4}
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          aria-invalid={error !== null}
          aria-describedby={
            error === null ? counterId : `${counterId} ${errorId}`
          }
          className={cn(fieldClassName, "resize-y py-3")}
        />
        <p id={counterId} className="text-sm text-fg-muted">
          {bioCounterLabel(texts.profile.bioCounter, bio)}
        </p>
        <FieldError id={errorId} message={error} />
      </div>
      {state.status === "saved" ? (
        <FormNotice
          ref={statusRef}
          tone="success"
          message={texts.profile.bioSaved}
        />
      ) : null}
      <SubmitButton
        label={texts.profile.bioSubmit}
        pendingLabel={texts.saving}
        pending={saving}
      />
    </form>
  );
}
