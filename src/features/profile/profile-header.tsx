import { Link } from "@/components/ui/link";
import type { ReactNode } from "react";

import { Avatar } from "@/components/ui/avatar";
import type { PublicProfile } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { avatarToneFor } from "@/features/comments/avatar-tone";
import {
  followersLabel,
  followingLabel,
} from "@/features/profile/profile-model";

interface ProfileHeaderProps {
  profile: PublicProfile;
  /** Seguir, o "Editar perfil" en el propio. */
  action: ReactNode;
}

const countClassName =
  "inline-flex min-h-11 items-center text-zinc-300 no-underline hover:text-white hover:underline";

/** Cabecera del perfil: iniciales, nombre, `@usuario`, biografía, conteos y la acción. */
export function ProfileHeader({ profile, action }: ProfileHeaderProps) {
  const { username, displayName, bio, followerCount, followingCount } = profile;
  return (
    <section
      aria-labelledby="perfil-nombre"
      className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-7"
    >
      <Avatar
        reader={profile}
        size="xl"
        toneClassName={avatarToneFor(profile, "dark")}
      />
      <div className="min-w-0 flex-1">
        <h1
          id="perfil-nombre"
          className="font-serif text-[34px] leading-tight font-normal break-words"
        >
          {displayName}
        </h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-zinc-400">
          <span>@{username}</span>
          {profile.isAuthor && (
            <span className="rounded-full bg-rose-deep px-2 py-0.5 text-[11px] font-semibold text-rose-soft">
              Autor
            </span>
          )}
        </p>
        {bio !== null && (
          <p className="mt-4 leading-relaxed break-words whitespace-pre-line text-zinc-200">
            {bio}
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-x-6 text-sm">
          <Link
            href={routes.profileFollowers(username)}
            className={countClassName}
          >
            {followersLabel(followerCount)}
          </Link>
          <Link
            href={routes.profileFollowing(username)}
            className={countClassName}
          >
            {followingLabel(followingCount)}
          </Link>
        </div>
        <div className="mt-4">{action}</div>
      </div>
    </section>
  );
}
