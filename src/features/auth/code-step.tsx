"use client";

import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { OTP_LENGTH } from "@/lib/auth/auth-model";
import { resendLabel, resendSecondsLeft } from "@/features/auth/sign-in-model";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import { SubmitButton } from "@/components/ui/submit-button";
import { FieldError, fieldClassName } from "@/features/auth/form-styles";

const linkButtonClassName =
  "min-h-11 text-sm text-fg-soft underline underline-offset-4 hover:text-fg aria-disabled:cursor-not-allowed aria-disabled:no-underline aria-disabled:opacity-70";

interface CodeStepProps {
  email: string;
  /** Hora local en que llegó el último envío: de ahí sale la cuenta atrás. */
  sentAt: number;
  /** Campos ocultos del formulario del código (`siguiente`, teléfono…). */
  hiddenFields: Readonly<Record<string, string>>;
  verifyAction: (formData: FormData) => void;
  verifying: boolean;
  /** Resultado de la última verificación: al cambiar, el foco vuelve al campo. */
  verifyResult: object;
  error: string | null;
  submitLabel: string;
  pendingLabel: string;
  /** Formulario de reenvío: siempre lleva el correo, más estos campos. */
  resendAction: (formData: FormData) => void;
  resendHiddenFields: Readonly<Record<string, string>>;
  resending: boolean;
  backLabel: string;
  onBack: () => void;
  texts: Dictionary["account"]["code"];
}

/**
 * Paso del código de 6 dígitos que llega al correo (specs 0003 y 0008): campo del código,
 * reenvío con la cuenta atrás de Supabase y vuelta al paso anterior.
 */
export function CodeStep({
  email,
  sentAt,
  hiddenFields,
  verifyAction,
  verifying,
  verifyResult,
  error,
  submitLabel,
  pendingLabel,
  resendAction,
  resendHiddenFields,
  resending,
  backLabel,
  onBack,
  texts,
}: CodeStepProps) {
  const inputId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  // Al llegar a este paso (o tras un error) el foco va al campo del código.
  useLayoutEffect(() => {
    inputRef.current?.focus();
  }, [verifyResult, error]);

  const secondsLeft = useResendCountdown(sentAt);
  const blocked = secondsLeft > 0 || resending;

  return (
    <div className="flex animate-notice-in flex-col gap-4">
      <p className="text-sm text-fg-soft">
        <SentTo template={texts.sentTo} email={email} />
      </p>
      <form action={verifyAction} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="email" value={email} />
        <HiddenFields fields={hiddenFields} />
        <div className="flex flex-col gap-2">
          <label htmlFor={inputId} className="text-sm font-medium text-fg">
            {fillText(texts.label, { digits: OTP_LENGTH })}
          </label>
          <input
            ref={inputRef}
            id={inputId}
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]*"
            required
            aria-invalid={error !== null}
            aria-describedby={error !== null ? errorId : undefined}
            className={`${fieldClassName} tracking-[0.3em]`}
          />
          <FieldError id={errorId} message={error} />
        </div>
        <SubmitButton
          label={submitLabel}
          pendingLabel={pendingLabel}
          pending={verifying}
        />
      </form>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onBack} className={linkButtonClassName}>
          {backLabel}
        </button>
        <form action={resendAction}>
          <input type="hidden" name="email" value={email} />
          <HiddenFields fields={resendHiddenFields} />
          <button
            type="submit"
            // Sin `disabled`: al reenviar empieza la espera y perdería el foco.
            aria-disabled={blocked}
            onClick={(event) => {
              if (blocked) event.preventDefault();
            }}
            className={linkButtonClassName}
          >
            {resendLabel(texts, secondsLeft)}
          </button>
        </form>
      </div>
      {/* Se anuncia solo al terminar la espera, no cada segundo. */}
      <p aria-live="polite" className="sr-only">
        {secondsLeft === 0 ? texts.resendReady : ""}
      </p>
    </div>
  );
}

/** "Te enviamos un código a …" con el correo destacado, esté donde esté en la frase. */
function SentTo({ template, email }: { template: string; email: string }) {
  return template.split("{email}").map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <strong className="break-words text-fg">{email}</strong>}
      {part}
    </Fragment>
  ));
}

function HiddenFields({
  fields,
}: {
  fields: Readonly<Record<string, string>>;
}) {
  return Object.entries(fields).map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ));
}

/** Segundos que faltan para reenviar; se actualiza cada segundo mientras espera. */
function useResendCountdown(sentAt: number): number {
  const [now, setNow] = useState(sentAt);
  const secondsLeft = resendSecondsLeft(sentAt, now);
  const waiting = secondsLeft > 0;

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  return secondsLeft;
}
