import type { Metadata } from "next";
import Link from "next/link";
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
import { SignInForm } from "@/features/auth/sign-in-form";
import { afterSignInPath } from "@/features/auth/sign-in-model";

export const metadata: Metadata = {
  title: "Entrar",
  robots: { index: false, follow: false },
};

export default function SignInPage({ searchParams }: PageProps<"/entrar">) {
  return (
    <AuthPageFrame
      title="Entrar"
      description="Te enviaremos un código a tu correo."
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
}: Pick<PageProps<"/entrar">, "searchParams">) {
  const next = parseNextPath((await searchParams)[NEXT_PATH_PARAM]);
  const viewer = await getViewer();
  if (viewer.kind === "member") redirect(afterSignInPath(viewer, next));
  return (
    <>
      <SignInForm
        next={next}
        requestCode={requestCode}
        verifyCode={verifyCode}
      />
      <p className="mt-6 text-sm text-zinc-400">
        ¿No tienes cuenta?{" "}
        <Link
          href={routes.register(next)}
          className="text-snow underline underline-offset-4"
        >
          Crear cuenta
        </Link>
      </p>
    </>
  );
}
