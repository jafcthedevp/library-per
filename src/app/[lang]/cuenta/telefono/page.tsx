import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getViewer } from "@/lib/auth/viewer";
import { getOwnPhone } from "@/lib/data/viewer-state";
import { routes } from "@/lib/routes";
import { savePhone } from "@/features/auth/account-actions";
import {
  accountMetadata,
  AuthFormPlaceholder,
  AuthPageFrame,
  getAccountTexts,
} from "@/features/auth/auth-page-frame";
import { PhoneForm } from "@/features/auth/phone-form";
import { pagePath } from "@/lib/i18n/page-language";

export function generateMetadata(): Promise<Metadata> {
  return accountMetadata("phone");
}

export default function AccountPhonePage() {
  return (
    <AuthPageFrame page="phone">
      {/* Lee la sesión: con Cache Components va en un límite de Suspense. */}
      <Suspense fallback={<AuthFormPlaceholder fields={1} />}>
        <AccountPhoneContent />
      </Suspense>
    </AuthPageFrame>
  );
}

async function AccountPhoneContent() {
  const viewer = await getViewer();
  if (viewer.kind === "anonymous")
    redirect(await pagePath(routes.signIn(routes.accountPhone())));
  const texts = await getAccountTexts();
  return (
    <PhoneForm
      texts={texts}
      currentPhone={await getOwnPhone()}
      savePhone={savePhone}
    />
  );
}
