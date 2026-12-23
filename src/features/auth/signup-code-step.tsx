"use client";

import { Link } from "@/components/ui/link";
import { useActionState, useLayoutEffect, useRef } from "react";

import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";
import { CodeStep } from "@/features/auth/code-step";
import { primaryButtonClassName } from "@/features/auth/form-styles";
import {
  IDLE,
  type ConfirmSignupState,
  type ResendCodeState,
} from "@/features/auth/sign-in-model";

export type ConfirmSignupAction = (
  previous: ConfirmSignupState,
  formData: FormData,
) => Promise<ConfirmSignupState>;
export type ResendSignupCodeAction = (
  previous: ResendCodeState,
  formData: FormData,
) => Promise<ResendCodeState>;

/** El último reenvío y cuándo respondió. */
type ClientResendState = ResendCodeState & { at: number };

export const PHONE_FAILED_MESSAGE =
  "Tu cuenta está lista, pero no pudimos guardar el teléfono. Podrás añadirlo desde tu cuenta.";

interface SignupCodeStepProps {
  email: string;
  /** Hora local del envío que trajo a este paso. */
  sentAt: number;
  /** Teléfono ya normalizado que se guarda al confirmar; null si no hay. */
  phone: string | null;
  next: string;
  confirmSignup: ConfirmSignupAction;
  resendSignupCode: ResendSignupCodeAction;
  submitLabel: string;
  backLabel: string;
  onBack: () => void;
}

/**
 * Confirmar la cuenta con el código (spec 0008): tras el registro y al entrar con una
 * cuenta sin confirmar. Reenvía con `resendSignupCode` y la cuenta atrás de Supabase.
 */
export function SignupCodeStep({
  email,
  sentAt,
  phone,
  next,
  confirmSignup,
  resendSignupCode,
  submitLabel,
  backLabel,
  onBack,
}: SignupCodeStepProps) {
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
  const error =
    confirm.status === "error"
      ? confirm.message
      : resend.status === "error"
        ? resend.message
        : null;

  return (
    <CodeStep
      email={email}
      sentAt={resend.status === "sent" ? resend.at : sentAt}
      hiddenFields={{ [NEXT_PATH_PARAM]: next, phone: phone ?? "" }}
      verifyAction={confirmAction}
      verifying={confirming}
      verifyResult={confirm}
      error={error}
      submitLabel={submitLabel}
      pendingLabel="Confirmando…"
      resendAction={resendAction}
      resendHiddenFields={{}}
      resending={resending}
      backLabel={backLabel}
      onBack={onBack}
    />
  );
}

/** La cuenta quedó abierta sin el teléfono: se dice y se deja seguir. */
export function PhoneFailedNotice({ next }: { next: string }) {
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
