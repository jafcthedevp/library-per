import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { NEXT_PATH_PARAM, parseNextPath } from "@/lib/auth/next-path";
import { getViewer } from "@/lib/auth/viewer";
import { routes } from "@/lib/routes";
import {
  accountMetadata,
  AuthFormPlaceholder,
  AuthPageFrame,
  getAccountTexts,
} from "@/features/auth/auth-page-frame";
import { updatePassword } from "@/features/auth/password-actions";
import { PasswordForm } from "@/features/auth/password-form";
import { pagePath } from "@/lib/i18n/page-language";

export function generateMetadata(): Promise<Metadata> {
  return accountMetadata("password");
}

export default function AccountPasswordPage({
  searchParams,
}: PageProps<"/[lang]/cuenta/contrasena">) {
  return (
    <AuthPageFrame page="password">
      <Suspense fallback={<AuthFormPlaceholder fields={1} />}>
        <AccountPasswordContent searchParams={searchParams} />
      </Suspense>
    </AuthPageFrame>
  );
}

async function AccountPasswordContent({
  searchParams,
}: Pick<PageProps<"/[lang]/cuenta/contrasena">, "searchParams">) {
  const next = parseNextPath((await searchParams)[NEXT_PATH_PARAM]);
  const viewer = await getViewer();
  if (viewer.kind === "anonymous") {
    redirect(await pagePath(routes.signIn(routes.accountPassword(next))));
  }
  const texts = await getAccountTexts();
  return (
    <PasswordForm texts={texts} next={next} updatePassword={updatePassword} />
  );
}
