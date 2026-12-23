import { BackLink } from "@/components/ui/back-link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { LoadingText } from "@/components/ui/loading-text";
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

export default function ProfilePage({ params }: ProfilePageProps) {
  return (
    <ProfilePageFrame
      back={<BackLink href={routes.gallery()} label="Volver a la galería" />}
    >
      <Suspense fallback={<LoadingText className="text-fg-muted" />}>
        <ProfileDetails params={params} />
      </Suspense>
    </ProfilePageFrame>
  );
}

async function ProfileDetails({ params }: Pick<ProfilePageProps, "params">) {
  const profile = await getPublicProfile((await params).usuario);
  if (profile === null) notFound();

  return (
    <>
      <ProfileHeader
        profile={profile}
        action={
          <FollowButton
            person={{
              id: profile.id,
              username: profile.username,
              displayName: profile.displayName,
            }}
            viewerState={getFollowViewerState(profile.id)}
            setFollowing={setFollowing}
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
