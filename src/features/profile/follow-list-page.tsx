import { BackLink } from "@/components/ui/back-link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getDictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { FollowListLoading } from "@/features/profile/profile-loading";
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
      width="narrow"
      back={
        <Suspense fallback={<span className="block min-h-11" />}>
          <BackToProfile params={params} />
        </Suspense>
      }
    >
      <Suspense fallback={<FollowListLoading />}>
        <FollowListDetails params={params} kind={kind} />
      </Suspense>
    </ProfilePageFrame>
  );
}

/** Si el perfil no existe, `FollowListDetails` responde con la página 404. */
async function BackToProfile({ params }: Pick<FollowListPageProps, "params">) {
  const profile = await getPublicProfile((await params).usuario);
  if (profile === null) return null;
  const { profile: texts } = await getDictionary(await getPageLanguage());
  return (
    <BackLink
      href={routes.profile(profile.username)}
      label={fillText(texts.backTo, { username: profile.username })}
    />
  );
}

async function FollowListDetails({ params, kind }: FollowListPageProps) {
  const profile = await getPublicProfile((await params).usuario);
  if (profile === null) notFound();
  const { profile: texts } = await getDictionary(await getPageLanguage());
  const firstPage = await getFollowPage(profile.id, kind, null);
  return (
    <>
      <h1 className="mb-8 font-display text-[40px] leading-tight break-words">
        {followListTitle(texts, kind, profile.displayName)}
      </h1>
      <FollowList
        key={`${profile.id}:${kind}`}
        profileId={profile.id}
        displayName={profile.displayName}
        kind={kind}
        firstPage={firstPage}
        loadPage={loadFollowPage}
        texts={texts}
      />
    </>
  );
}
