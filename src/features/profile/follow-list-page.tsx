import { BackLink } from "@/components/ui/back-link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { LoadingText } from "@/components/ui/loading-text";
import { getFollowPage, getPublicProfile } from "@/lib/data/profiles";
import type { FollowListKind } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { FollowList } from "@/features/profile/follow-list";
import { loadFollowPage } from "@/features/profile/profile-actions";
import { followListTitle } from "@/features/profile/profile-model";
import { ProfilePageFrame } from "@/features/profile/profile-page-frame";

interface FollowListPageProps {
  /** Sin esperar: el marco se muestra antes de saber de quién es la lista. */
  params: Promise<{ usuario: string }>;
  kind: FollowListKind;
}

/** Página de seguidores o de seguidos de un perfil. */
export function FollowListPage({ params, kind }: FollowListPageProps) {
  return (
    <ProfilePageFrame
      back={
        <Suspense fallback={<span className="min-h-11" />}>
          <BackToProfile params={params} />
        </Suspense>
      }
    >
      <Suspense fallback={<LoadingText className="text-fg-muted" />}>
        <FollowListDetails params={params} kind={kind} />
      </Suspense>
    </ProfilePageFrame>
  );
}

/** Si el perfil no existe, `FollowListDetails` responde con la página 404. */
async function BackToProfile({ params }: Pick<FollowListPageProps, "params">) {
  const profile = await getPublicProfile((await params).usuario);
  if (profile === null) return null;
  return (
    <BackLink
      href={routes.profile(profile.username)}
      label={`Volver a @${profile.username}`}
    />
  );
}

async function FollowListDetails({ params, kind }: FollowListPageProps) {
  const profile = await getPublicProfile((await params).usuario);
  if (profile === null) notFound();
  const firstPage = await getFollowPage(profile.id, kind, null);
  return (
    <>
      <h1 className="mb-6 font-display text-[30px] leading-tight break-words">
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
    </>
  );
}
