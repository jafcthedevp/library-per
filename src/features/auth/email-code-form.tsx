"use client";

import { buttonClassName } from "@/components/ui/button-styles";
import {
  useActionState,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";
import { CodeStep } from "@/features/auth/code-step";
import {
  IDLE,
  type RequestCodeState,
  type VerifyCodeState,
} from "@/features/auth/sign-in-model";
import { FieldError, fieldClassName } from "@/features/auth/form-styles";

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

interface EmailCodeFormProps {
  /** Ruta ya validada con `parseNextPath`; la Server Action vuelve a validarla. */
  next: string;
  requestCode: RequestCodeAction;
  verifyCode: VerifyCodeAction;
  /** Botón del paso del código ("Entrar", "Continuar"…) y su texto mientras espera. */
  codeSubmitLabel: string;
  codePendingLabel: string;
}

/**
 * Correo y después el código de 6 dígitos que llega a él: entrar con código (spec 0003)
 * y recuperar la contraseña (spec 0008).
 */
export function EmailCodeForm({
  next,
  requestCode,
  verifyCode,
  codeSubmitLabel,
  codePendingLabel,
}: EmailCodeFormProps) {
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
      <EmailCodeStep
        key={request.receivedAt}
        submitLabel={codeSubmitLabel}
        pendingLabel={codePendingLabel}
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
        <label htmlFor={inputId} className="text-sm font-medium text-fg">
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
        className={buttonClassName("primary")}
      >
        {requesting ? "Enviando…" : "Enviarme un código"}
      </button>
    </form>
  );
}

interface EmailCodeStepProps {
  submitLabel: string;
  pendingLabel: string;
  sent: Extract<ClientRequestState, { status: "sent" }>;
  next: string;
  requesting: boolean;
  requestAction: (formData: FormData) => void;
  verifyCode: VerifyCodeAction;
  onChangeEmail: () => void;
}

function EmailCodeStep({
  submitLabel,
  pendingLabel,
  sent,
  next,
  requesting,
  requestAction,
  verifyCode,
  onChangeEmail,
}: EmailCodeStepProps) {
  const [verify, verifyAction, verifying] = useActionState(verifyCode, IDLE);
  return (
    <CodeStep
      email={sent.email}
      sentAt={sent.receivedAt}
      hiddenFields={{ [NEXT_PATH_PARAM]: next }}
      verifyAction={verifyAction}
      verifying={verifying}
      verifyResult={verify}
      error={verify.status === "error" ? verify.message : sent.resendError}
      submitLabel={submitLabel}
      pendingLabel={pendingLabel}
      resendAction={requestAction}
      resendHiddenFields={{ intent: RESEND_INTENT }}
      resending={requesting}
      backLabel="Usar otro correo"
      onBack={onChangeEmail}
    />
  );
}
