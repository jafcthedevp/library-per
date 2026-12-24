import { Link } from "@/components/ui/link";
import type { ReactNode } from "react";

import { Avatar } from "@/components/ui/avatar";
import type { PublicProfile } from "@/lib/domain/types";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { countText } from "@/lib/i18n/format";
import type { Language } from "@/lib/i18n/languages";
import { routes } from "@/lib/routes";
import { avatarToneFor } from "@/features/comments/avatar-tone";

interface ProfileHeaderProps {
  profile: PublicProfile;
  /** Seguir, o "Editar perfil" en el propio. */
  action: ReactNode;
  language: Language;
  texts: Pick<Dictionary["profile"], "author" | "followers" | "following">;
}

const countClassName =
  "inline-flex min-h-11 items-center text-fg no-underline underline-offset-4 hover:underline";

/** Cabecera del perfil: el nombre en grande, la biografía, los conteos y la acción. */
export function ProfileHeader({
  profile,
  action,
  language,
  texts,
}: ProfileHeaderProps) {
  const { username, displayName, bio, followerCount, followingCount } = profile;
  return (
    <section
      aria-labelledby="perfil-nombre"
      className="flex flex-col gap-6 rounded-[40px] border border-line bg-surface p-6 sm:flex-row sm:gap-8 sm:p-10"
    >
      <Avatar
        reader={profile}
        size="xl"
        toneClassName={avatarToneFor(profile)}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-6 lg:flex-row lg:justify-between lg:gap-10">
        <div className="min-w-0">
          <h1
            id="perfil-nombre"
            className="font-display text-[clamp(40px,6vw,64px)] leading-[1.05] break-words"
          >
            {displayName}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-fg-muted">
            <span className="min-w-0 break-words">@{username}</span>
            {profile.isAuthor && (
              <span className="rounded-full bg-accent-wash px-2 py-0.5 text-[11px] font-semibold text-accent-ink">
                {texts.author}
              </span>
            )}
          </p>
          {bio !== null && (
            <p className="mt-5 max-w-[60ch] text-[17px] leading-relaxed break-words whitespace-pre-line text-fg-soft">
              {bio}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-x-8">
            <Link
              href={routes.profileFollowers(username)}
              className={countClassName}
            >
              {countText(language, texts.followers, followerCount)}
            </Link>
            <Link
              href={routes.profileFollowing(username)}
              className={countClassName}
            >
              {countText(language, texts.following, followingCount)}
            </Link>
          </div>
        </div>
        <div className="flex-none">{action}</div>
      </div>
    </section>
  );
}
