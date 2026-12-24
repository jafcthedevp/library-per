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
  accountMetadata,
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
import { textLinkClassName } from "@/features/auth/form-styles";
import { cn } from "@/lib/cn";
import { getDictionary } from "@/lib/i18n/dictionary";
import { getPageLanguage, pagePath } from "@/lib/i18n/page-language";

export function generateMetadata(): Promise<Metadata> {
  return accountMetadata("profile");
}

export default function AccountProfilePage() {
  return (
    <AuthPageFrame page="profile">
      {/* Lee la sesión: con Cache Components va en un límite de Suspense. */}
      <Suspense fallback={<AuthFormPlaceholder fields={3} />}>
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

  const { account: texts, categories } = await getDictionary(
    await getPageLanguage(),
  );
  return (
    <div className="flex flex-col gap-8">
      <BioForm texts={texts} currentBio={bio} saveBio={saveBio} />
      <div className="border-t border-line pt-8">
        <UsernameForm
          texts={texts}
          currentUsername={username}
          availableAt={availableAt?.toISOString() ?? null}
          saveUsername={saveUsername}
        />
      </div>
      <div className="border-t border-line pt-8">
        <FavoriteGenresForm
          current={genres}
          saveGenres={saveFavoriteGenres}
          texts={texts.profile}
          savingLabel={texts.saving}
          categories={categories}
        />
      </div>
      <div className="border-t border-line pt-8">
        <MutedAccounts
          muted={muted}
          unmute={unmuteProfile}
          texts={texts.profile}
        />
      </div>
      <Link
        href={routes.profile(username)}
        className={cn(textLinkClassName, "self-start")}
      >
        {texts.profile.see}
      </Link>
    </div>
  );
}
