"use client";

import { Link } from "@/components/ui/link";
import { Suspense, use, useOptimistic, useState, useTransition } from "react";

import { cn } from "@/lib/cn";
import type { FollowViewerState, ProfilePerson } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import type { CommunityActionResult } from "@/features/comments/comment-model";

interface FollowButtonProps {
  person: Pick<ProfilePerson, "id" | "username" | "displayName">;
  /** Quién mira y si ya lo sigue; llega fuera de la caché. */
  viewerState: Promise<FollowViewerState>;
  setFollowing: (
    profileId: string,
    following: boolean,
  ) => Promise<CommunityActionResult>;
}

const PILL =
  "inline-flex min-h-11 min-w-32 items-center justify-center rounded-full border px-6 text-sm font-semibold no-underline";
const FILLED = "border-snow bg-snow text-night hover:bg-white";
const OUTLINED =
  "border-zinc-600 bg-transparent text-snow hover:border-zinc-400";

/**
 * Seguir / Siguiendo. Sin sesión lleva a entrar y vuelve al perfil; una cuenta sin
 * `@usuario`, a completarla; en el perfil propio es "Editar perfil".
 */
export function FollowButton(props: FollowButtonProps) {
  return (
    <Suspense
      fallback={
        <span aria-hidden="true" className={cn(PILL, OUTLINED, "opacity-60")} />
      }
    >
      <FollowForViewer {...props} />
    </Suspense>
  );
}

function FollowForViewer({
  person,
  viewerState,
  setFollowing,
}: FollowButtonProps) {
  const { viewer, isFollowing } = use(viewerState);
  const [following, showFollowing] = useOptimistic(isFollowing);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  // El nombre accesible contiene el texto visible: "Seguir a Lucía" (WCAG 2.5.3).
  const toPerson = <span className="sr-only">a {person.displayName}</span>;

  if (viewer.kind === "member" && viewer.id === person.id) {
    return (
      <Link href={routes.accountProfile()} className={cn(PILL, OUTLINED)}>
        Editar perfil
      </Link>
    );
  }
  if (viewer.kind === "anonymous" || viewer.username === null) {
    const profile = routes.profile(person.username);
    return (
      <Link
        href={
          viewer.kind === "anonymous"
            ? routes.signIn(profile)
            : routes.accountComplete(profile)
        }
        className={cn(PILL, FILLED)}
      >
        Seguir {toPerson}
      </Link>
    );
  }

  function toggle() {
    const next = !following;
    setError(null);
    startTransition(async () => {
      showFollowing(next);
      const result = await setFollowing(person.id, next);
      if (!result.ok) setError(result.message);
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        aria-pressed={following}
        onClick={toggle}
        className={cn(PILL, "cursor-pointer", following ? OUTLINED : FILLED)}
      >
        {following ? "Siguiendo" : "Seguir"} {toPerson}
      </button>
      {error !== null && (
        <p role="alert" className="text-sm text-rose">
          {error}
        </p>
      )}
    </div>
  );
}
