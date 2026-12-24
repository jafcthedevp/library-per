"use client";

import { useId, useState, type Ref } from "react";

import { cn } from "@/lib/cn";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { FieldError, fieldClassName } from "@/features/auth/form-styles";

interface FieldProps {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  /** Ayuda visible debajo del campo, enlazada con `aria-describedby`. */
  hint?: string;
  error: string | null;
  inputRef?: Ref<HTMLInputElement>;
}

interface TextFieldProps extends FieldProps {
  type?: "text" | "email" | "tel";
  inputMode?: "text" | "email" | "tel";
  disabled?: boolean;
}

/** Campo de texto controlado con etiqueta visible, ayuda y error junto al campo. */
export function TextField({
  label,
  name,
  value,
  onChange,
  autoComplete,
  hint,
  error,
  inputRef,
  type = "text",
  inputMode,
  disabled = false,
}: TextFieldProps) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-medium text-fg">
        {label}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        name={name}
        type={type}
        inputMode={inputMode}
        disabled={disabled}
        autoComplete={autoComplete}
        autoCapitalize="off"
        spellCheck={false}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error !== null}
        aria-describedby={describedBy(hint, hintId, error, errorId)}
        className={fieldClassName}
      />
      <FieldHint id={hintId} hint={hint} />
      <FieldError id={errorId} message={error} />
    </div>
  );
}

interface PasswordFieldProps extends FieldProps {
  autoComplete: "new-password" | "current-password";
  texts: Pick<Dictionary["account"]["fields"], "show" | "showPassword">;
}

/**
 * Contraseña con "Mostrar": un botón que alterna `aria-pressed` y no mueve el foco. La
 * contraseña nunca se recorta ni sale del formulario más que al enviarlo.
 */
export function PasswordField({
  label,
  name,
  value,
  onChange,
  autoComplete,
  hint,
  error,
  inputRef,
  texts,
}: PasswordFieldProps) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-medium text-fg">
        {label}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id={inputId}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="off"
          spellCheck={false}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error !== null}
          aria-describedby={describedBy(hint, hintId, error, errorId)}
          className={cn(fieldClassName, "pr-24")}
        />
        <button
          type="button"
          aria-label={texts.showPassword}
          aria-pressed={visible}
          onClick={() => setVisible((shown) => !shown)}
          className="absolute inset-y-0 right-1 my-auto h-11 rounded-lg px-3 text-sm text-fg-soft underline underline-offset-4 hover:text-fg"
        >
          {texts.show}
        </button>
      </div>
      <FieldHint id={hintId} hint={hint} />
      <FieldError id={errorId} message={error} />
    </div>
  );
}

function FieldHint({ id, hint }: { id: string; hint: string | undefined }) {
  if (hint === undefined) return null;
  return (
    <p id={id} className="text-sm text-fg-muted">
      {hint}
    </p>
  );
}

function describedBy(
  hint: string | undefined,
  hintId: string,
  error: string | null,
  errorId: string,
): string | undefined {
  const ids = [
    hint === undefined ? null : hintId,
    error === null ? null : errorId,
  ]
    .filter((id): id is string => id !== null)
    .join(" ");
  return ids === "" ? undefined : ids;
}
