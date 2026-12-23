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
import {
  confirmSignup,
  register,
  resendSignupCode,
} from "@/features/auth/register-actions";
import { RegisterForm } from "@/features/auth/register-form";
import { afterSignInPath } from "@/features/auth/sign-in-model";
import { pagePath } from "@/lib/i18n/page-language";

export const metadata: Metadata = {
  title: "Crear cuenta",
  robots: { index: false, follow: false },
};

export default function RegisterPage({
  searchParams,
}: PageProps<"/[lang]/registro">) {
  return (
    <AuthPageFrame
      title="Crear cuenta"
      description="Te enviaremos un código a tu correo para confirmarla."
    >
      {/* Lee la sesión y searchParams: con Cache Components va en un límite de Suspense. */}
      <Suspense fallback={<AuthFormPlaceholder />}>
        <RegisterContent searchParams={searchParams} />
      </Suspense>
    </AuthPageFrame>
  );
}

async function RegisterContent({
  searchParams,
}: Pick<PageProps<"/[lang]/registro">, "searchParams">) {
  const next = parseNextPath((await searchParams)[NEXT_PATH_PARAM]);
  const viewer = await getViewer();
  if (viewer.kind === "member")
    redirect(await pagePath(afterSignInPath(viewer, next)));
  return (
    <>
      <RegisterForm
        next={next}
        register={register}
        confirmSignup={confirmSignup}
        resendSignupCode={resendSignupCode}
      />
      <p className="mt-6 text-sm text-zinc-400">
        ¿Ya tienes cuenta?{" "}
        <Link
          href={routes.signIn(next)}
          className="text-snow underline underline-offset-4"
        >
          Entrar
        </Link>
      </p>
    </>
  );
}
