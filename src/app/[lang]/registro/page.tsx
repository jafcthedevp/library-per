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
import {
  confirmSignup,
  register,
  resendSignupCode,
} from "@/features/auth/register-actions";
import { RegisterForm } from "@/features/auth/register-form";
import { afterSignInPath } from "@/features/auth/sign-in-model";
import { textLinkClassName } from "@/features/auth/form-styles";
import { pagePath } from "@/lib/i18n/page-language";

export function generateMetadata(): Promise<Metadata> {
  return accountMetadata("register");
}

export default function RegisterPage({
  searchParams,
}: PageProps<"/[lang]/registro">) {
  return (
    <AuthPageFrame page="register">
      {/* Lee la sesión y searchParams: con Cache Components va en un límite de Suspense. */}
      <Suspense fallback={<AuthFormPlaceholder fields={5} />}>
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
  const texts = await getAccountTexts();
  return (
    <>
      <RegisterForm
        texts={texts}
        next={next}
        register={register}
        confirmSignup={confirmSignup}
        resendSignupCode={resendSignupCode}
      />
      <p className="mt-4 text-sm text-fg-muted">
        {texts.register.hasAccount}{" "}
        <Link href={routes.signIn(next)} className={textLinkClassName}>
          {texts.signIn.title}
        </Link>
      </p>
    </>
  );
}
