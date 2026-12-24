import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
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
import { EmailCodeForm } from "@/features/auth/email-code-form";
import {
  requestPasswordReset,
  verifyResetCode,
} from "@/features/auth/password-actions";
import { textLinkClassName } from "@/features/auth/form-styles";
import { pagePath } from "@/lib/i18n/page-language";

export function generateMetadata(): Promise<Metadata> {
  return accountMetadata("reset");
}

export default function PasswordResetPage({
  searchParams,
}: PageProps<"/[lang]/recuperar">) {
  return (
    <AuthPageFrame page="reset">
      <Suspense fallback={<AuthFormPlaceholder fields={1} />}>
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
  const texts = await getAccountTexts();
  return (
    <>
      <EmailCodeForm
        texts={texts}
        next={next}
        requestCode={requestPasswordReset}
        verifyCode={verifyResetCode}
        codeSubmitLabel={texts.continue}
        codePendingLabel={texts.reset.checking}
      />
      <p className="mt-4 text-sm text-fg-muted">
        <Link href={routes.signIn(next)} className={textLinkClassName}>
          {texts.reset.back}
        </Link>
      </p>
    </>
  );
}
