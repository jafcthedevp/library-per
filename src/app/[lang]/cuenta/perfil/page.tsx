import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import {
  getOwnFavoriteCategories,
  getOwnMutedAccounts,
  getOwnProfileSettings,
} from "@/lib/data/viewer-state";
import { nextUsernameChange } from "@/lib/domain/profiles";
import { routes } from "@/lib/routes";
import {
  AuthFormPlaceholder,
  AuthPageFrame,
} from "@/features/auth/auth-page-frame";
import { BioForm } from "@/features/profile/bio-form";
import { saveBio, saveUsername } from "@/features/profile/profile-actions";
import { UsernameForm } from "@/features/profile/username-form";
import {
  saveFavoriteGenres,
  unmuteProfile,
} from "@/features/quotes/feed-actions";
import { FavoriteGenresForm } from "@/features/quotes/favorite-genres-form";
import { MutedAccounts } from "@/features/quotes/muted-accounts";
import { pagePath } from "@/lib/i18n/page-language";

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
  const [settings, genres, muted] = await Promise.all([
    getOwnProfileSettings(),
    getOwnFavoriteCategories(),
    getOwnMutedAccounts(),
  ]);
  if (settings === null || genres === null || muted === null) {
    redirect(await pagePath(routes.signIn(routes.accountProfile())));
  }
  const { username, bio } = settings;
  if (username === null) {
    redirect(await pagePath(routes.accountComplete(routes.accountProfile())));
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
      <div className="border-t border-zinc-800 pt-8">
        <FavoriteGenresForm current={genres} saveGenres={saveFavoriteGenres} />
      </div>
      <div className="border-t border-zinc-800 pt-8">
        <MutedAccounts muted={muted} unmute={unmuteProfile} />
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
