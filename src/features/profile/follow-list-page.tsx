import { getFollowPage } from "@/lib/data/profiles";
import type { FollowListKind, PublicProfile } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { FollowList } from "@/features/profile/follow-list";
import { loadFollowPage } from "@/features/profile/profile-actions";
import { followListTitle } from "@/features/profile/profile-model";
import { ProfilePageFrame } from "@/features/profile/profile-page-frame";

interface FollowListPageProps {
  profile: PublicProfile;
  kind: FollowListKind;
}

/** Página de seguidores o de seguidos de un perfil. */
export async function FollowListPage({ profile, kind }: FollowListPageProps) {
  const firstPage = await getFollowPage(profile.id, kind, null);
  return (
    <ProfilePageFrame
      back={{
        href: routes.profile(profile.username),
        label: `Volver a @${profile.username}`,
      }}
    >
      <h1 className="mb-6 font-serif text-[30px] leading-tight font-normal break-words">
        {followListTitle(kind, profile.displayName)}
      </h1>
      <FollowList
        key={`${profile.id}:${kind}`}
        profileId={profile.id}
        displayName={profile.displayName}
        kind={kind}
        firstPage={firstPage}
        loadPage={loadFollowPage}
      />
    </ProfilePageFrame>
  );
}
