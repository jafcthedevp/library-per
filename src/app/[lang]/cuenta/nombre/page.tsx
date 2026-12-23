import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { NEXT_PATH_PARAM, parseNextPath } from "@/lib/auth/next-path";
import { getViewer } from "@/lib/auth/viewer";
import { routes } from "@/lib/routes";
import { saveDisplayName } from "@/features/auth/auth-actions";
import {
  AuthFormPlaceholder,
  AuthPageFrame,
} from "@/features/auth/auth-page-frame";
import { DisplayNameForm } from "@/features/auth/display-name-form";
import { pagePath } from "@/lib/i18n/page-language";

export const metadata: Metadata = {
  title: "Nombre público",
  robots: { index: false, follow: false },
};

export default function DisplayNamePage({
  searchParams,
}: PageProps<"/[lang]/cuenta/nombre">) {
  return (
    <AuthPageFrame
      title="¿Cómo quieres que te vean?"
      description="Elige el nombre que acompañará tus comentarios. Puedes cambiarlo cuando quieras."
    >
      <Suspense fallback={<AuthFormPlaceholder />}>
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
  return (
    <DisplayNameForm
      currentName={viewer.hasChosenName ? viewer.displayName : ""}
      next={next}
      saveDisplayName={saveDisplayName}
    />
  );
}
