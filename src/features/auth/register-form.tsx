"use client";

import Link from "next/link";
import {
  useActionState,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

import type { RegistrationField } from "@/lib/auth/auth-model";
import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";
import { CodeStep } from "@/features/auth/code-step";
import { PasswordField, TextField } from "@/features/auth/form-fields";
import { primaryButtonClassName } from "@/features/auth/form-styles";
import {
  IDLE,
  type ConfirmSignupState,
  type RegisterState,
  type ResendCodeState,
} from "@/features/auth/sign-in-model";

type RegisterAction = (
  previous: RegisterState,
  formData: FormData,
) => Promise<RegisterState>;
type ConfirmSignupAction = (
  previous: ConfirmSignupState,
  formData: FormData,
) => Promise<ConfirmSignupState>;
type ResendSignupCodeAction = (
  previous: ResendCodeState,
  formData: FormData,
) => Promise<ResendCodeState>;

type SentState = Extract<RegisterState, { status: "sent" }> & {
  /** Hora local en que llegó la respuesta: de ahí sale la cuenta atrás. */
  sentAt: number;
};
type ClientRegisterState =
  Exclude<RegisterState, { status: "sent" }> | SentState;

/** El último reenvío y cuándo respondió, para compararlo con el registro. */
type ClientResendState = ResendCodeState & { at: number };

const EMPTY_VALUES: Record<RegistrationField, string> = {
  username: "",
  email: "",
  displayName: "",
  password: "",
  phone: "",
};

/** Orden de los campos: el foco va al primero con error. */
const FIELD_ORDER = [
  "username",
  "email",
  "displayName",
  "password",
  "phone",
] as const satisfies readonly RegistrationField[];

export const PHONE_FAILED_MESSAGE =
  "Tu cuenta está lista, pero no pudimos guardar el teléfono. Podrás añadirlo desde tu cuenta.";

interface RegisterFormProps {
  /** Ruta ya validada con `parseNextPath`; las Server Actions la vuelven a validar. */
  next: string;
  register: RegisterAction;
  confirmSignup: ConfirmSignupAction;
  resendSignupCode: ResendSignupCodeAction;
}

/**
 * Registro en dos pasos (spec 0008): los datos y después el código que llega al correo.
 * Los campos son controlados: al volver del paso del código, o tras un error, siguen
 * escritos (también la contraseña, que nunca vuelve del servidor).
 */
export function RegisterForm({
  next,
  register,
  confirmSignup,
  resendSignupCode,
}: RegisterFormProps) {
  const [values, setValues] = useState(EMPTY_VALUES);
  const [registration, registerAction, registering] = useActionState(
    async (
      _previous: ClientRegisterState,
      formData: FormData,
    ): Promise<ClientRegisterState> => {
      const result = await register(IDLE, formData);
      return result.status === "sent"
        ? { ...result, sentAt: Date.now() }
        : result;
    },
    IDLE,
  );
  // "Corregir mis datos" deja de mostrar este envío sin perder lo escrito.
  const [dismissed, setDismissed] = useState<ClientRegisterState | null>(null);

  if (registration.status === "phoneFailed") {
    return <PhoneFailedNotice next={registration.next} />;
  }
  if (registration.status === "sent" && registration !== dismissed) {
    return (
      <RegisterCodeStep
        key={registration.sentAt}
        sent={registration}
        next={next}
        confirmSignup={confirmSignup}
        resendSignupCode={resendSignupCode}
        onBack={() => setDismissed(registration)}
      />
    );
  }
  return (
    <DetailsStep
      next={next}
      values={values}
      onChange={(field, value) =>
        setValues((current) => ({ ...current, [field]: value }))
      }
      state={registration}
      registering={registering}
      registerAction={registerAction}
    />
  );
}

interface DetailsStepProps {
  next: string;
  values: Record<RegistrationField, string>;
  onChange: (field: RegistrationField, value: string) => void;
  state: ClientRegisterState;
  registering: boolean;
  registerAction: (formData: FormData) => void;
}

function DetailsStep({
  next,
  values,
  onChange,
  state,
  registering,
  registerAction,
}: DetailsStepProps) {
  const usernameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const displayNameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const generalRef = useRef<HTMLParagraphElement>(null);
  const errors = state.status === "error" ? state.fieldErrors : {};
  const generalError = state.status === "error" ? state.message : null;

  // Tras un error, el foco va al primer campo con error (o al mensaje general).
  useLayoutEffect(() => {
    if (state.status !== "error") return;
    const field = FIELD_ORDER.find((name) => state.fieldErrors[name]);
    if (field === undefined) generalRef.current?.focus();
    else {
      const refs: Record<
        RegistrationField,
        RefObject<HTMLInputElement | null>
      > = {
        username: usernameRef,
        email: emailRef,
        displayName: displayNameRef,
        password: passwordRef,
        phone: phoneRef,
      };
      refs[field].current?.focus();
    }
  }, [state]);

  const errorFor = (field: RegistrationField) => errors[field] ?? null;

  return (
    <form action={registerAction} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name={NEXT_PATH_PARAM} value={next} />
      <TextField
        label="@usuario"
        name="username"
        value={values.username}
        onChange={(value) => onChange("username", value)}
        autoComplete="username"
        hint="De 3 a 30: letras minúsculas, números o _. Es público."
        error={errorFor("username")}
        inputRef={usernameRef}
      />
      <TextField
        label="Correo"
        name="email"
        type="email"
        inputMode="email"
        value={values.email}
        onChange={(value) => onChange("email", value)}
        autoComplete="email"
        error={errorFor("email")}
        inputRef={emailRef}
      />
      <TextField
        label="Nombre público"
        name="displayName"
        value={values.displayName}
        onChange={(value) => onChange("displayName", value)}
        autoComplete="nickname"
        hint="Así aparecerás en los comentarios."
        error={errorFor("displayName")}
        inputRef={displayNameRef}
      />
      <PasswordField
        label="Contraseña"
        name="password"
        value={values.password}
        onChange={(value) => onChange("password", value)}
        autoComplete="new-password"
        hint="Al menos 8 caracteres, con una letra y un número."
        error={errorFor("password")}
        inputRef={passwordRef}
      />
      <TextField
        label="Teléfono (opcional)"
        name="phone"
        type="tel"
        inputMode="tel"
        value={values.phone}
        onChange={(value) => onChange("phone", value)}
        autoComplete="tel"
        hint="9 dígitos, o con el código de país. Solo lo verás tú."
        error={errorFor("phone")}
        inputRef={phoneRef}
      />
      {generalError !== null ? (
        <p
          ref={generalRef}
          role="alert"
          tabIndex={-1}
          className="text-sm text-rose"
        >
          {generalError}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={registering}
        className={primaryButtonClassName}
      >
        {registering ? "Creando la cuenta…" : "Crear cuenta"}
      </button>
    </form>
  );
}

interface RegisterCodeStepProps {
  sent: SentState;
  next: string;
  confirmSignup: ConfirmSignupAction;
  resendSignupCode: ResendSignupCodeAction;
  onBack: () => void;
}

function RegisterCodeStep({
  sent,
  next,
  confirmSignup,
  resendSignupCode,
  onBack,
}: RegisterCodeStepProps) {
  const [confirm, confirmAction, confirming] = useActionState(
    confirmSignup,
    IDLE,
  );
  const [resend, resendAction, resending] = useActionState(
    async (
      _previous: ClientResendState,
      formData: FormData,
    ): Promise<ClientResendState> => ({
      ...(await resendSignupCode(IDLE, formData)),
      at: Date.now(),
    }),
    { status: "idle", at: 0 },
  );

  if (confirm.status === "phoneFailed") {
    return <PhoneFailedNotice next={confirm.next} />;
  }
  const sentAt = resend.status === "sent" ? resend.at : sent.sentAt;
  const error =
    confirm.status === "error"
      ? confirm.message
      : resend.status === "error"
        ? resend.message
        : null;

  return (
    <CodeStep
      email={sent.email}
      sentAt={sentAt}
      hiddenFields={{ [NEXT_PATH_PARAM]: next, phone: sent.phone ?? "" }}
      verifyAction={confirmAction}
      verifying={confirming}
      verifyResult={confirm}
      error={error}
      submitLabel="Confirmar cuenta"
      pendingLabel="Confirmando…"
      resendAction={resendAction}
      resendHiddenFields={{}}
      resending={resending}
      backLabel="Corregir mis datos"
      onBack={onBack}
    />
  );
}

/** La cuenta quedó abierta sin el teléfono: se dice y se deja seguir. */
function PhoneFailedNotice({ next }: { next: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <div className="flex flex-col gap-4">
      <p ref={ref} role="status" tabIndex={-1} className="text-sm text-snow">
        {PHONE_FAILED_MESSAGE}
      </p>
      <Link
        href={next}
        className={`${primaryButtonClassName} flex items-center justify-center no-underline`}
      >
        Continuar
      </Link>
    </div>
  );
}
