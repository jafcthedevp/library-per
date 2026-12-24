import { BackLink } from "@/components/ui/back-link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getDictionary } from "@/lib/i18n/dictionary";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { PLACEHOLDER_SEGMENT } from "@/lib/data/placeholder-params";
import { getPublicProfile } from "@/lib/data/profiles";
import { getFollowViewerState } from "@/lib/data/viewer-state";
import { routes } from "@/lib/routes";
import { FollowButton } from "@/features/profile/follow-button";
import { setFollowing } from "@/features/profile/profile-actions";
import { ProfileHeader } from "@/features/profile/profile-header";
import {
  HiddenProfileQuotes,
  ProfileQuotes,
} from "@/features/profile/profile-quotes";
import { ProfileLoading } from "@/features/profile/profile-loading";
import { ProfilePageFrame } from "@/features/profile/profile-page-frame";

type ProfilePageProps = PageProps<"/[lang]/perfil/[usuario]">;

/**
 * El perfil público, `/@usuario` (`next.config.ts` lo reescribe aquí). Los perfiles se
 * generan al pedirlos: solo se declara el parámetro de relleno, que responde 404.
 */
export async function generateStaticParams() {
  return [{ usuario: PLACEHOLDER_SEGMENT }];
}

export async function generateMetadata({
  params,
}: ProfilePageProps): Promise<Metadata> {
  const profile = await getPublicProfile((await params).usuario);
  if (profile === null) return {};
  return {
    title: `${profile.displayName} (@${profile.username})`,
    ...(profile.bio !== null && { description: profile.bio }),
  };
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { profile: texts } = await getDictionary(await getPageLanguage());
  return (
    <ProfilePageFrame
      width="wide"
      back={<BackLink href={routes.gallery()} label={texts.back} />}
    >
      <Suspense fallback={<ProfileLoading />}>
        <ProfileDetails params={params} />
      </Suspense>
    </ProfilePageFrame>
  );
}

async function ProfileDetails({ params }: Pick<ProfilePageProps, "params">) {
  const profile = await getPublicProfile((await params).usuario);
  if (profile === null) notFound();
  const language = await getPageLanguage();
  const { profile: texts } = await getDictionary(language);

  return (
    <>
      <ProfileHeader
        profile={profile}
        language={language}
        texts={texts}
        action={
          <FollowButton
            person={{
              id: profile.id,
              username: profile.username,
              displayName: profile.displayName,
            }}
            viewerState={getFollowViewerState(profile.id)}
            setFollowing={setFollowing}
            texts={texts}
          />
        }
      />
      <ProfileQuotes key={profile.id} profile={profile} />
      <Suspense fallback={null}>
        <HiddenProfileQuotes profile={profile} />
      </Suspense>
    </>
  );
}
