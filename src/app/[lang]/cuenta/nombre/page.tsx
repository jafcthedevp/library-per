import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { NEXT_PATH_PARAM, parseNextPath } from "@/lib/auth/next-path";
import { getViewer } from "@/lib/auth/viewer";
import { routes } from "@/lib/routes";
import { saveDisplayName } from "@/features/auth/auth-actions";
import {
  accountMetadata,
  AuthFormPlaceholder,
  AuthPageFrame,
  getAccountTexts,
} from "@/features/auth/auth-page-frame";
import { DisplayNameForm } from "@/features/auth/display-name-form";
import { pagePath } from "@/lib/i18n/page-language";

export function generateMetadata(): Promise<Metadata> {
  return accountMetadata("name");
}

export default function DisplayNamePage({
  searchParams,
}: PageProps<"/[lang]/cuenta/nombre">) {
  return (
    <AuthPageFrame page="name">
      <Suspense fallback={<AuthFormPlaceholder fields={1} />}>
        <DisplayNameContent searchParams={searchParams} />
      </Suspense>
    </AuthPageFrame>
  );
}

async function DisplayNameContent({
  searchParams,
}: Pick<PageProps<"/[lang]/cuenta/nombre">, "searchParams">) {
  const next = parseNextPath((await searchParams)[NEXT_PATH_PARAM]);
  const viewer = await getViewer();
  if (viewer.kind === "anonymous") {
    redirect(await pagePath(routes.signIn(routes.accountName(next))));
  }
  const texts = await getAccountTexts();
  return (
    <DisplayNameForm
      texts={texts}
      currentName={viewer.hasChosenName ? viewer.displayName : ""}
      next={next}
      saveDisplayName={saveDisplayName}
    />
  );
}
