import { Suspense } from "react";

import { getDictionary } from "@/lib/i18n/dictionary";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { getViewer } from "@/lib/auth/viewer";
import { signOut } from "@/features/auth/auth-actions";
import { SignInLink } from "@/features/auth/sign-in-link";
import { UserMenu } from "@/features/auth/user-menu";

/**
 * Zona de la cuenta en la cabecera. Lee la sesión, así que va en un límite de Suspense
 * (con Cache Components, leer cookies fuera de uno rompe el build) con un marcador de la
 * misma altura para que la cabecera no salte.
 */
export function HeaderAccount() {
  return (
    <Suspense
      fallback={<div aria-hidden="true" className="h-11 w-19 sm:w-21" />}
    >
      <AccountArea />
    </Suspense>
  );
}

async function AccountArea() {
  const { accountMenu: texts } = await getDictionary(await getPageLanguage());
  const viewer = await getViewer();
  if (viewer.kind === "anonymous") return <SignInLink label={texts.signIn} />;
  return (
    <UserMenu
      displayName={viewer.displayName}
      initials={viewer.initials}
      isAuthor={viewer.isAuthor}
      username={viewer.username}
      signOut={signOut}
      texts={texts}
    />
  );
}
