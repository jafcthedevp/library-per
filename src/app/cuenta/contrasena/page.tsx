import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { NEXT_PATH_PARAM, parseNextPath } from "@/lib/auth/next-path";
import { getViewer } from "@/lib/auth/viewer";
import { routes } from "@/lib/routes";
import {
  AuthFormPlaceholder,
  AuthPageFrame,
} from "@/features/auth/auth-page-frame";
import { updatePassword } from "@/features/auth/password-actions";
import { PasswordForm } from "@/features/auth/password-form";

export const metadata: Metadata = {
  title: "Contraseña",
  robots: { index: false, follow: false },
};

export default function AccountPasswordPage({
  searchParams,
}: PageProps<"/cuenta/contrasena">) {
  return (
    <AuthPageFrame
      title="Contraseña"
      description="Elige una contraseña nueva. Después podrás entrar con tu @usuario o tu correo."
    >
      <Suspense fallback={<AuthFormPlaceholder />}>
        <AccountPasswordContent searchParams={searchParams} />
      </Suspense>
    </AuthPageFrame>
  );
}

async function AccountPasswordContent({
  searchParams,
}: Pick<PageProps<"/cuenta/contrasena">, "searchParams">) {
  const next = parseNextPath((await searchParams)[NEXT_PATH_PARAM]);
  const viewer = await getViewer();
  if (viewer.kind === "anonymous") {
    redirect(routes.signIn(routes.accountPassword(next)));
  }
  return <PasswordForm next={next} updatePassword={updatePassword} />;
}
