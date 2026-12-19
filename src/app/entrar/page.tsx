import type { Metadata } from "next";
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

export const metadata: Metadata = {
  title: "Entrar",
  robots: { index: false, follow: false },
};

export default function SignInPage({ searchParams }: PageProps<"/entrar">) {
  return (
    <AuthPageFrame
      title="Entrar"
      description="Te enviaremos un código a tu correo. Si es tu primera vez, se crea tu cuenta."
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
  if (viewer.kind === "member") {
    redirect(viewer.hasChosenName ? next : routes.accountName(next));
  }
  return (
    <SignInForm next={next} requestCode={requestCode} verifyCode={verifyCode} />
  );
}
