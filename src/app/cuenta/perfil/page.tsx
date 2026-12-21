import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getOwnProfileSettings } from "@/lib/data/viewer-state";
import { nextUsernameChange } from "@/lib/domain/profiles";
import { routes } from "@/lib/routes";
import {
  AuthFormPlaceholder,
  AuthPageFrame,
} from "@/features/auth/auth-page-frame";
import { BioForm } from "@/features/profile/bio-form";
import { saveBio, saveUsername } from "@/features/profile/profile-actions";
import { UsernameForm } from "@/features/profile/username-form";

export const metadata: Metadata = {
  title: "Editar perfil",
  robots: { index: false, follow: false },
};

export default function AccountProfilePage() {
  return (
    <AuthPageFrame
      title="Editar perfil"
      description="Tu biografía y tu @usuario son públicos."
    >
      {/* Lee la sesión: con Cache Components va en un límite de Suspense. */}
      <Suspense fallback={<AuthFormPlaceholder />}>
        <AccountProfileContent />
      </Suspense>
    </AuthPageFrame>
  );
}

async function AccountProfileContent() {
  const settings = await getOwnProfileSettings();
  if (settings === null) redirect(routes.signIn(routes.accountProfile()));
  const { username, bio } = settings;
  if (username === null) {
    redirect(routes.accountComplete(routes.accountProfile()));
  }
  const availableAt = nextUsernameChange(settings, new Date());

  return (
    <div className="flex flex-col gap-8">
      <BioForm currentBio={bio} saveBio={saveBio} />
      <div className="border-t border-zinc-800 pt-8">
        <UsernameForm
          currentUsername={username}
          availableAt={availableAt?.toISOString() ?? null}
          saveUsername={saveUsername}
        />
      </div>
      <Link
        href={routes.profile(username)}
        className="flex min-h-11 items-center self-start text-sm text-zinc-300 underline underline-offset-4 hover:text-white"
      >
        Ver tu perfil
      </Link>
    </div>
  );
}
