"use client";

import {
  useActionState,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { OTP_LENGTH } from "@/lib/auth/auth-model";
import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";
import {
  IDLE,
  resendLabel,
  resendSecondsLeft,
  type RequestCodeState,
  type VerifyCodeState,
} from "@/features/auth/sign-in-model";
import {
  FieldError,
  fieldClassName,
  primaryButtonClassName,
} from "@/features/auth/form-styles";

type RequestCodeAction = (
  previous: RequestCodeState,
  formData: FormData,
) => Promise<RequestCodeState>;

type VerifyCodeAction = (
  previous: VerifyCodeState,
  formData: FormData,
) => Promise<VerifyCodeState>;

/** Estado del pedido de código visto desde el navegador: el envío guarda su hora local. */
type ClientRequestState =
  | { status: "idle" }
  | { status: "error"; message: string; email: string }
  | {
      status: "sent";
      email: string;
      receivedAt: number;
      /** Error al reenviar: se muestra sin salir del paso del código. */
      resendError: string | null;
    };

const RESEND_INTENT = "resend";

interface SignInFormProps {
  /** Ruta ya validada con `parseNextPath`; la Server Action vuelve a validarla. */
  next: string;
  requestCode: RequestCodeAction;
  verifyCode: VerifyCodeAction;
}

/** Entrar con un código de 6 dígitos enviado al correo (spec 0003). */
export function SignInForm({ next, requestCode, verifyCode }: SignInFormProps) {
  const [request, requestAction, requesting] = useActionState(
    async (
      previous: ClientRequestState,
      formData: FormData,
    ): Promise<ClientRequestState> => {
      const result = await requestCode(toServerState(previous), formData);
      if (result.status === "sent") {
        return {
          status: "sent",
          email: result.email,
          receivedAt: Date.now(),
          resendError: null,
        };
      }
      if (
        result.status === "error" &&
        previous.status === "sent" &&
        formData.get("intent") === RESEND_INTENT
      ) {
        return { ...previous, resendError: result.message };
      }
      return result;
    },
    IDLE,
  );
  // "Usar otro correo" deja de mostrar este envío sin perderlo (rellena el correo).
  const [dismissed, setDismissed] = useState<ClientRequestState | null>(null);

  if (request.status === "sent" && request !== dismissed) {
    return (
      <CodeStep
        key={request.receivedAt}
        sent={request}
        next={next}
        requesting={requesting}
        requestAction={requestAction}
        verifyCode={verifyCode}
        onChangeEmail={() => setDismissed(request)}
      />
    );
  }
  return (
    <EmailStep
      key={dismissed === null ? "inicio" : "otro-correo"}
      state={request}
      focusOnMount={dismissed !== null}
      requesting={requesting}
      requestAction={requestAction}
    />
  );
}

function toServerState(state: ClientRequestState): RequestCodeState {
  return state.status === "sent"
    ? { status: "sent", email: state.email }
    : state;
}

interface EmailStepProps {
  state: ClientRequestState;
  focusOnMount: boolean;
  requesting: boolean;
  requestAction: (formData: FormData) => void;
}

function EmailStep({
  state,
  focusOnMount,
  requesting,
  requestAction,
}: EmailStepProps) {
  const inputId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const error = state.status === "error" ? state.message : null;

  useLayoutEffect(() => {
    if (focusOnMount || error !== null) inputRef.current?.focus();
  }, [focusOnMount, error, state]);

  return (
    <form action={requestAction} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="text-sm font-medium text-snow">
          Correo
        </label>
        <input
          ref={inputRef}
          id={inputId}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          defaultValue={state.status === "idle" ? "" : state.email}
          aria-invalid={error !== null}
          aria-describedby={error !== null ? errorId : undefined}
          className={fieldClassName}
        />
        <FieldError id={errorId} message={error} />
      </div>
      <button
        type="submit"
        disabled={requesting}
        className={primaryButtonClassName}
      >
        {requesting ? "Enviando…" : "Enviarme un código"}
      </button>
    </form>
  );
}

interface CodeStepProps {
  sent: Extract<ClientRequestState, { status: "sent" }>;
  next: string;
  requesting: boolean;
  requestAction: (formData: FormData) => void;
  verifyCode: VerifyCodeAction;
  onChangeEmail: () => void;
}

function CodeStep({
  sent,
  next,
  requesting,
  requestAction,
  verifyCode,
  onChangeEmail,
}: CodeStepProps) {
  const [verify, verifyAction, verifying] = useActionState(verifyCode, IDLE);
  const inputId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const error = verify.status === "error" ? verify.message : sent.resendError;

  // Al llegar a este paso (o tras un error) el foco va al campo del código.
  useLayoutEffect(() => {
    inputRef.current?.focus();
  }, [verify, sent.resendError]);

  const secondsLeft = useResendCountdown(sent.receivedAt);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-zinc-300">
        Te enviamos un código a{" "}
        <strong className="text-snow">{sent.email}</strong>. Revisa también la
        carpeta de spam.
      </p>
      <form action={verifyAction} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="email" value={sent.email} />
        <input type="hidden" name={NEXT_PATH_PARAM} value={next} />
        <div className="flex flex-col gap-2">
          <label htmlFor={inputId} className="text-sm font-medium text-snow">
            Código de {OTP_LENGTH} dígitos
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
        <button
          type="submit"
          disabled={verifying}
          className={primaryButtonClassName}
        >
          {verifying ? "Entrando…" : "Entrar"}
        </button>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onChangeEmail}
          className="min-h-11 text-sm text-zinc-300 underline underline-offset-4 hover:text-white"
        >
          Usar otro correo
        </button>
        <form action={requestAction}>
          <input type="hidden" name="email" value={sent.email} />
          <input type="hidden" name="intent" value={RESEND_INTENT} />
          <button
            type="submit"
            disabled={secondsLeft > 0 || requesting}
            className="min-h-11 text-sm text-zinc-300 underline underline-offset-4 hover:text-white disabled:cursor-not-allowed disabled:no-underline disabled:opacity-70"
          >
            {resendLabel(secondsLeft)}
          </button>
        </form>
      </div>
      {/* Se anuncia solo al terminar la espera, no cada segundo. */}
      <p aria-live="polite" className="sr-only">
        {secondsLeft === 0 ? "Ya puedes pedir otro código." : ""}
      </p>
    </div>
  );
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
