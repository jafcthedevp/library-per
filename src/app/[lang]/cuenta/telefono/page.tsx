import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getViewer } from "@/lib/auth/viewer";
import { getOwnPhone } from "@/lib/data/viewer-state";
import { routes } from "@/lib/routes";
import { savePhone } from "@/features/auth/account-actions";
import {
  AuthFormPlaceholder,
  AuthPageFrame,
} from "@/features/auth/auth-page-frame";
import { PhoneForm } from "@/features/auth/phone-form";
import { pagePath } from "@/lib/i18n/page-language";

export const metadata: Metadata = {
  title: "Teléfono",
  robots: { index: false, follow: false },
};

export default function AccountPhonePage() {
  return (
    <AuthPageFrame
      title="Teléfono"
      description="Es opcional y privado: no aparece en tu perfil ni en tus comentarios."
    >
      {/* Lee la sesión: con Cache Components va en un límite de Suspense. */}
      <Suspense fallback={<AuthFormPlaceholder />}>
        <AccountPhoneContent />
      </Suspense>
    </AuthPageFrame>
  );
}

async function AccountPhoneContent() {
  const viewer = await getViewer();
  if (viewer.kind === "anonymous")
    redirect(await pagePath(routes.signIn(routes.accountPhone())));
  return <PhoneForm currentPhone={await getOwnPhone()} savePhone={savePhone} />;
}
