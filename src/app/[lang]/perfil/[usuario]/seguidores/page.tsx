import type { Metadata } from "next";

import { PLACEHOLDER_SEGMENT } from "@/lib/data/placeholder-params";
import { getPublicProfile } from "@/lib/data/profiles";
import { FollowListPage } from "@/features/profile/follow-list-page";
import { followListTitle } from "@/features/profile/profile-model";

type FollowersPageProps = PageProps<"/[lang]/perfil/[usuario]/seguidores">;

/** Se generan al pedirlos; el relleno responde 404. */
export async function generateStaticParams() {
  return [{ usuario: PLACEHOLDER_SEGMENT }];
}

export async function generateMetadata({
  params,
}: FollowersPageProps): Promise<Metadata> {
  const profile = await getPublicProfile((await params).usuario);
  return profile === null
    ? {}
    : { title: followListTitle("followers", profile.displayName) };
}

export default function FollowersPage({ params }: FollowersPageProps) {
  return <FollowListPage params={params} kind="followers" />;
}
