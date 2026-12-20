"use client";

import { useActionState, useLayoutEffect, useRef, useState } from "react";

import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";
import { PasswordField, TextField } from "@/features/auth/form-fields";
import { primaryButtonClassName } from "@/features/auth/form-styles";
import { IDLE, type PasswordSignInState } from "@/features/auth/sign-in-model";
import {
  SignupCodeStep,
  type ConfirmSignupAction,
  type ResendSignupCodeAction,
} from "@/features/auth/signup-code-step";

type SignInAction = (
  previous: PasswordSignInState,
  formData: FormData,
) => Promise<PasswordSignInState>;

/** Estado visto desde el navegador: el paso del código guarda la hora del envío. */
type ClientSignInState =
  | Exclude<PasswordSignInState, { status: "unconfirmed" }>
  | { status: "unconfirmed"; email: string; sentAt: number };

interface PasswordSignInFormProps {
  /** Ruta ya validada con `parseNextPath`; las Server Actions la vuelven a validar. */
  next: string;
  signIn: SignInAction;
  confirmSignup: ConfirmSignupAction;
  resendSignupCode: ResendSignupCodeAction;
}

/**
 * Entrar con `@usuario` o correo y contraseña (spec 0008). Si la cuenta no está
 * confirmada, pasa al código de confirmación sin salir de la página.
 */
export function PasswordSignInForm({
  next,
  signIn,
  confirmSignup,
  resendSignupCode,
}: PasswordSignInFormProps) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [state, action, signingIn] = useActionState(
    async (
      _previous: ClientSignInState,
      formData: FormData,
    ): Promise<ClientSignInState> => {
      const result = await signIn(IDLE, formData);
      return result.status === "unconfirmed"
        ? { ...result, sentAt: Date.now() }
        : result;
    },
    IDLE,
  );
  // "Volver" deja de mostrar el paso del código sin perder lo escrito.
  const [dismissed, setDismissed] = useState<ClientSignInState | null>(null);

  if (state.status === "unconfirmed" && state !== dismissed) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-snow">
          Falta confirmar tu cuenta. Escribe el código para entrar.
        </p>
        <SignupCodeStep
          key={state.sentAt}
          email={state.email}
          sentAt={state.sentAt}
          phone={null}
          next={next}
          confirmSignup={confirmSignup}
          resendSignupCode={resendSignupCode}
          submitLabel="Confirmar y entrar"
          backLabel="Volver"
          onBack={() => setDismissed(state)}
        />
      </div>
    );
  }
  return (
    <CredentialsStep
      next={next}
      identifier={identifier}
      password={password}
      onIdentifierChange={setIdentifier}
      onPasswordChange={setPassword}
      state={state}
      signingIn={signingIn}
      action={action}
    />
  );
}

interface CredentialsStepProps {
  next: string;
  identifier: string;
  password: string;
  onIdentifierChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  state: ClientSignInState;
  signingIn: boolean;
  action: (formData: FormData) => void;
}

function CredentialsStep({
  next,
  identifier,
  password,
  onIdentifierChange,
  onPasswordChange,
  state,
  signingIn,
  action,
}: CredentialsStepProps) {
  const identifierRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const generalRef = useRef<HTMLParagraphElement>(null);
  const error = state.status === "error" ? state : null;

  useLayoutEffect(() => {
    if (state.status !== "error") return;
    if (state.field === "identifier") identifierRef.current?.focus();
    else if (state.field === "password") passwordRef.current?.focus();
    else generalRef.current?.focus();
  }, [state]);

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name={NEXT_PATH_PARAM} value={next} />
      <TextField
        label="@usuario o correo"
        name="identifier"
        value={identifier}
        onChange={onIdentifierChange}
        autoComplete="username"
        error={error?.field === "identifier" ? error.message : null}
        inputRef={identifierRef}
      />
      <PasswordField
        label="Contraseña"
        name="password"
        value={password}
        onChange={onPasswordChange}
        autoComplete="current-password"
        error={error?.field === "password" ? error.message : null}
        inputRef={passwordRef}
      />
      {error !== null && error.field === null ? (
        <p
          ref={generalRef}
          role="alert"
          tabIndex={-1}
          className="text-sm text-rose"
        >
          {error.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={signingIn}
        className={primaryButtonClassName}
      >
        {signingIn ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
