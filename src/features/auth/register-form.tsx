"use client";

import {
  useActionState,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

import type { RegistrationField } from "@/lib/auth/auth-model";
import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormNotice } from "@/features/auth/form-styles";
import { PasswordField, TextField } from "@/features/auth/form-fields";
import { IDLE, type RegisterState } from "@/features/auth/sign-in-model";
import {
  PhoneFailedNotice,
  SignupCodeStep,
  type ConfirmSignupAction,
  type ResendSignupCodeAction,
} from "@/features/auth/signup-code-step";

type RegisterAction = (
  previous: RegisterState,
  formData: FormData,
) => Promise<RegisterState>;

type SentState = Extract<RegisterState, { status: "sent" }> & {
  /** Hora local en que llegó la respuesta: de ahí sale la cuenta atrás. */
  sentAt: number;
};
type ClientRegisterState =
  Exclude<RegisterState, { status: "sent" }> | SentState;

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

interface RegisterFormProps {
  /** Ruta ya validada con `parseNextPath`; las Server Actions la vuelven a validar. */
  next: string;
  register: RegisterAction;
  confirmSignup: ConfirmSignupAction;
  resendSignupCode: ResendSignupCodeAction;
  texts: Dictionary["account"];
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
  texts,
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
    return <PhoneFailedNotice next={registration.next} texts={texts} />;
  }
  if (registration.status === "sent" && registration !== dismissed) {
    return (
      <SignupCodeStep
        key={registration.sentAt}
        email={registration.email}
        sentAt={registration.sentAt}
        phone={registration.phone}
        next={next}
        confirmSignup={confirmSignup}
        resendSignupCode={resendSignupCode}
        submitLabel={texts.register.confirm}
        backLabel={texts.register.editDetails}
        texts={texts}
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
      texts={texts}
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
  texts: Dictionary["account"];
}

function DetailsStep({
  next,
  values,
  onChange,
  state,
  registering,
  registerAction,
  texts,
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
        label={texts.fields.username}
        name="username"
        value={values.username}
        onChange={(value) => onChange("username", value)}
        autoComplete="username"
        hint={texts.fields.usernameHint}
        error={errorFor("username")}
        inputRef={usernameRef}
      />
      <TextField
        label={texts.fields.email}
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
        label={texts.fields.displayName}
        name="displayName"
        value={values.displayName}
        onChange={(value) => onChange("displayName", value)}
        autoComplete="nickname"
        hint={texts.fields.displayNameHint}
        error={errorFor("displayName")}
        inputRef={displayNameRef}
      />
      <PasswordField
        label={texts.fields.password}
        texts={texts.fields}
        name="password"
        value={values.password}
        onChange={(value) => onChange("password", value)}
        autoComplete="new-password"
        hint={texts.fields.passwordHint}
        error={errorFor("password")}
        inputRef={passwordRef}
      />
      <TextField
        label={texts.fields.phoneOptional}
        name="phone"
        type="tel"
        inputMode="tel"
        value={values.phone}
        onChange={(value) => onChange("phone", value)}
        autoComplete="tel"
        hint={texts.fields.phoneHint}
        error={errorFor("phone")}
        inputRef={phoneRef}
      />
      {generalError !== null ? (
        <FormNotice ref={generalRef} tone="error" message={generalError} />
      ) : null}
      <SubmitButton
        label={texts.register.submit}
        pendingLabel={texts.register.pending}
        pending={registering}
      />
    </form>
  );
}
