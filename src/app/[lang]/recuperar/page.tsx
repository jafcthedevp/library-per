import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { NEXT_PATH_PARAM, parseNextPath } from "@/lib/auth/next-path";
import { getViewer } from "@/lib/auth/viewer";
import { routes } from "@/lib/routes";
import {
  AuthFormPlaceholder,
  AuthPageFrame,
} from "@/features/auth/auth-page-frame";
import { EmailCodeForm } from "@/features/auth/email-code-form";
import {
  requestPasswordReset,
  verifyResetCode,
} from "@/features/auth/password-actions";
import { pagePath } from "@/lib/i18n/page-language";

export const metadata: Metadata = {
  title: "Recuperar la contraseña",
  robots: { index: false, follow: false },
};

export default function PasswordResetPage({
  searchParams,
}: PageProps<"/[lang]/recuperar">) {
  return (
    <AuthPageFrame
      title="Recuperar la contraseña"
      description="Si el correo tiene cuenta, te enviaremos un código para elegir una contraseña nueva."
    >
      <Suspense fallback={<AuthFormPlaceholder />}>
        <PasswordResetContent searchParams={searchParams} />
      </Suspense>
    </AuthPageFrame>
  );
}

async function PasswordResetContent({
  searchParams,
}: Pick<PageProps<"/[lang]/recuperar">, "searchParams">) {
  const next = parseNextPath((await searchParams)[NEXT_PATH_PARAM]);
  // Con sesión no hace falta el código: se cambia directamente.
  const viewer = await getViewer();
  if (viewer.kind === "member")
    redirect(await pagePath(routes.accountPassword(next)));
  return (
    <>
      <EmailCodeForm
        next={next}
        requestCode={requestPasswordReset}
        verifyCode={verifyResetCode}
        codeSubmitLabel="Continuar"
        codePendingLabel="Comprobando…"
      />
      <p className="mt-6 text-sm text-zinc-400">
        <Link
          href={routes.signIn(next)}
          className="text-snow underline underline-offset-4"
        >
          Volver a entrar
        </Link>
      </p>
    </>
  );
}
