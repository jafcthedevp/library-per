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
import { signInWithPassword } from "@/features/auth/password-actions";
import { PasswordSignInForm } from "@/features/auth/password-sign-in-form";
import {
  confirmSignup,
  resendSignupCode,
} from "@/features/auth/register-actions";
import { afterSignInPath } from "@/features/auth/sign-in-model";
import { textLinkClassName } from "@/features/auth/form-styles";
import { pagePath } from "@/lib/i18n/page-language";

export function generateMetadata(): Promise<Metadata> {
  return accountMetadata("signIn");
}

export default function SignInPage({
  searchParams,
}: PageProps<"/[lang]/entrar">) {
  return (
    <AuthPageFrame page="signIn">
      {/* Lee la sesión y searchParams: con Cache Components va en un límite de Suspense. */}
      <Suspense fallback={<AuthFormPlaceholder fields={2} />}>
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
  const texts = await getAccountTexts();
  return (
    <>
      <PasswordSignInForm
        texts={texts}
        next={next}
        signIn={signInWithPassword}
        confirmSignup={confirmSignup}
        resendSignupCode={resendSignupCode}
      />
      <ul className="mt-4 flex flex-col text-sm text-fg-muted">
        <li>
          <Link href={routes.passwordReset(next)} className={textLinkClassName}>
            {texts.signIn.forgot}
          </Link>
        </li>
        <li>
          <Link
            href={routes.signInWithCode(next)}
            className={textLinkClassName}
          >
            {texts.signIn.withCode}
          </Link>
        </li>
        <li>
          {texts.signIn.noAccount}{" "}
          <Link href={routes.register(next)} className={textLinkClassName}>
            {texts.signIn.create}
          </Link>
        </li>
      </ul>
    </>
  );
}
