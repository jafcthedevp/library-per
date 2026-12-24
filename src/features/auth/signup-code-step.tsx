"use client";

import { Link } from "@/components/ui/link";
import { useActionState, useLayoutEffect, useRef } from "react";

import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { FormNotice } from "@/features/auth/form-styles";
import { CodeStep } from "@/features/auth/code-step";
import { buttonClassName } from "@/components/ui/button-styles";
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
  texts: Dictionary["account"];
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
  texts,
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
    return <PhoneFailedNotice next={confirm.next} texts={texts} />;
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
      pendingLabel={texts.register.confirming}
      resendAction={resendAction}
      resendHiddenFields={{}}
      resending={resending}
      backLabel={backLabel}
      onBack={onBack}
      texts={texts.code}
    />
  );
}

/** La cuenta quedó abierta sin el teléfono: se dice y se deja seguir. */
export function PhoneFailedNotice({
  next,
  texts,
}: {
  next: string;
  texts: Pick<Dictionary["account"], "continue" | "register">;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <div className="flex flex-col gap-4">
      <FormNotice
        ref={ref}
        tone="success"
        message={texts.register.phoneFailed}
      />
      <Link href={next} className={buttonClassName("primary")}>
        {texts.continue}
      </Link>
    </div>
  );
}
