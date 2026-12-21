import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PLACEHOLDER_SEGMENT } from "@/lib/data/placeholder-params";
import { getPublicProfile } from "@/lib/data/profiles";
import { FollowListPage } from "@/features/profile/follow-list-page";
import { followListTitle } from "@/features/profile/profile-model";

type FollowingPageProps = PageProps<"/perfil/[usuario]/siguiendo">;

/** Se generan al pedirlos; el relleno responde 404. */
export async function generateStaticParams() {
  return [{ usuario: PLACEHOLDER_SEGMENT }];
}

export async function generateMetadata({
  params,
}: FollowingPageProps): Promise<Metadata> {
  const profile = await getPublicProfile((await params).usuario);
  return profile === null
    ? {}
    : { title: followListTitle("following", profile.displayName) };
}

export default async function FollowingPage({ params }: FollowingPageProps) {
  const profile = await getPublicProfile((await params).usuario);
  if (profile === null) notFound();
  return <FollowListPage profile={profile} kind="following" />;
}
