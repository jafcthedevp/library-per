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
import { signInWithPassword } from "@/features/auth/password-actions";
import { PasswordSignInForm } from "@/features/auth/password-sign-in-form";
import {
  confirmSignup,
  resendSignupCode,
} from "@/features/auth/register-actions";
import { afterSignInPath } from "@/features/auth/sign-in-model";
import { pagePath } from "@/lib/i18n/page-language";

export const metadata: Metadata = {
  title: "Entrar",
  robots: { index: false, follow: false },
};

const linkClassName = "text-snow underline underline-offset-4";

export default function SignInPage({
  searchParams,
}: PageProps<"/[lang]/entrar">) {
  return (
    <AuthPageFrame
      title="Entrar"
      description="Con tu @usuario o tu correo y tu contraseña."
    >
      {/* Lee la sesión y searchParams: con Cache Components va en un límite de Suspense. */}
      <Suspense fallback={<AuthFormPlaceholder />}>
        <SignInContent searchParams={searchParams} />
      </Suspense>
    </AuthPageFrame>
  );
}

async function SignInContent({
  searchParams,
}: Pick<PageProps<"/[lang]/entrar">, "searchParams">) {
  const next = parseNextPath((await searchParams)[NEXT_PATH_PARAM]);
  const viewer = await getViewer();
  if (viewer.kind === "member")
    redirect(await pagePath(afterSignInPath(viewer, next)));
  return (
    <>
      <PasswordSignInForm
        next={next}
        signIn={signInWithPassword}
        confirmSignup={confirmSignup}
        resendSignupCode={resendSignupCode}
      />
      <ul className="mt-6 flex flex-col gap-3 text-sm text-zinc-400">
        <li>
          <Link href={routes.passwordReset(next)} className={linkClassName}>
            ¿Olvidaste tu contraseña?
          </Link>
        </li>
        <li>
          <Link href={routes.signInWithCode(next)} className={linkClassName}>
            Entrar con un código
          </Link>
        </li>
        <li>
          ¿No tienes cuenta?{" "}
          <Link href={routes.register(next)} className={linkClassName}>
            Crear cuenta
          </Link>
        </li>
      </ul>
    </>
  );
}
