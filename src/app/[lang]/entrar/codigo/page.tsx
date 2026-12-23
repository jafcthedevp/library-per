import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { NEXT_PATH_PARAM, parseNextPath } from "@/lib/auth/next-path";
import { getViewer } from "@/lib/auth/viewer";
import { routes } from "@/lib/routes";
import { requestCode, verifyCode } from "@/features/auth/auth-actions";
import {
  AuthFormPlaceholder,
  AuthPageFrame,
} from "@/features/auth/auth-page-frame";
import { EmailCodeForm } from "@/features/auth/email-code-form";
import { afterSignInPath } from "@/features/auth/sign-in-model";
import { pagePath } from "@/lib/i18n/page-language";

export const metadata: Metadata = {
  title: "Entrar con un código",
  robots: { index: false, follow: false },
};

export default function SignInWithCodePage({
  searchParams,
}: PageProps<"/[lang]/entrar/codigo">) {
  return (
    <AuthPageFrame
      title="Entrar con un código"
      description="Te enviaremos un código a tu correo, sin contraseña."
    >
      <Suspense fallback={<AuthFormPlaceholder />}>
        <SignInWithCodeContent searchParams={searchParams} />
      </Suspense>
    </AuthPageFrame>
  );
}

async function SignInWithCodeContent({
  searchParams,
}: Pick<PageProps<"/[lang]/entrar/codigo">, "searchParams">) {
  const next = parseNextPath((await searchParams)[NEXT_PATH_PARAM]);
  const viewer = await getViewer();
  if (viewer.kind === "member")
    redirect(await pagePath(afterSignInPath(viewer, next)));
  return (
    <>
      <EmailCodeForm
        next={next}
        requestCode={requestCode}
        verifyCode={verifyCode}
        codeSubmitLabel="Entrar"
        codePendingLabel="Entrando…"
      />
      <p className="mt-6 text-sm text-zinc-400">
        <Link
          href={routes.signIn(next)}
          className="text-snow underline underline-offset-4"
        >
          Entrar con contraseña
        </Link>
      </p>
    </>
  );
}
