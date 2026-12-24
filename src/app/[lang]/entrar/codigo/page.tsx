import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { NEXT_PATH_PARAM, parseNextPath } from "@/lib/auth/next-path";
import { getViewer } from "@/lib/auth/viewer";
import { routes } from "@/lib/routes";
import { requestCode, verifyCode } from "@/features/auth/auth-actions";
import {
  accountMetadata,
  AuthFormPlaceholder,
  AuthPageFrame,
  getAccountTexts,
} from "@/features/auth/auth-page-frame";
import { EmailCodeForm } from "@/features/auth/email-code-form";
import { afterSignInPath } from "@/features/auth/sign-in-model";
import { textLinkClassName } from "@/features/auth/form-styles";
import { pagePath } from "@/lib/i18n/page-language";

export function generateMetadata(): Promise<Metadata> {
  return accountMetadata("signInWithCode");
}

export default function SignInWithCodePage({
  searchParams,
}: PageProps<"/[lang]/entrar/codigo">) {
  return (
    <AuthPageFrame page="signInWithCode">
      <Suspense fallback={<AuthFormPlaceholder fields={1} />}>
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
  const texts = await getAccountTexts();
  return (
    <>
      <EmailCodeForm
        texts={texts}
        next={next}
        requestCode={requestCode}
        verifyCode={verifyCode}
        codeSubmitLabel={texts.signIn.submit}
        codePendingLabel={texts.signIn.pending}
      />
      <p className="mt-4 text-sm text-fg-muted">
        <Link href={routes.signIn(next)} className={textLinkClassName}>
          {texts.signInWithCode.withPassword}
        </Link>
      </p>
    </>
  );
}
