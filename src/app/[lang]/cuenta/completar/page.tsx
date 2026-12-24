import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { NEXT_PATH_PARAM, parseNextPath } from "@/lib/auth/next-path";
import { getViewer } from "@/lib/auth/viewer";
import { routes } from "@/lib/routes";
import { completeAccount } from "@/features/auth/account-actions";
import {
  accountMetadata,
  AuthFormPlaceholder,
  AuthPageFrame,
  getAccountTexts,
} from "@/features/auth/auth-page-frame";
import { CompleteAccountForm } from "@/features/auth/complete-account-form";
import { pagePath } from "@/lib/i18n/page-language";

export function generateMetadata(): Promise<Metadata> {
  return accountMetadata("complete");
}

export default function CompleteAccountPage({
  searchParams,
}: PageProps<"/[lang]/cuenta/completar">) {
  return (
    <AuthPageFrame page="complete">
      <Suspense fallback={<AuthFormPlaceholder fields={1} />}>
        <CompleteAccountContent searchParams={searchParams} />
      </Suspense>
    </AuthPageFrame>
  );
}

async function CompleteAccountContent({
  searchParams,
}: Pick<PageProps<"/[lang]/cuenta/completar">, "searchParams">) {
  const next = parseNextPath((await searchParams)[NEXT_PATH_PARAM]);
  const viewer = await getViewer();
  if (viewer.kind === "anonymous") {
    redirect(await pagePath(routes.signIn(routes.accountComplete(next))));
  }
  // Ya tiene `@usuario`: solo podría faltarle el nombre (cuenta creada desde el panel).
  if (viewer.username !== null) {
    redirect(
      await pagePath(viewer.hasChosenName ? next : routes.accountName(next)),
    );
  }
  const texts = await getAccountTexts();
  return (
    <CompleteAccountForm
      texts={texts}
      next={next}
      needsName={!viewer.hasChosenName}
      completeAccount={completeAccount}
    />
  );
}
