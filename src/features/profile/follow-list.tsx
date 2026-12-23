"use client";

import { Link } from "@/components/ui/link";
import { useLayoutEffect, useRef, useState, useTransition } from "react";

import { Avatar } from "@/components/ui/avatar";
import type {
  FollowCursor,
  FollowListKind,
  FollowPage,
} from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { avatarToneFor } from "@/features/comments/avatar-tone";
import {
  emptyFollowList,
  followListTitle,
  mergeFollowEntries,
  type FollowPageResult,
} from "@/features/profile/profile-model";

interface FollowListProps {
  profileId: string;
  displayName: string;
  kind: FollowListKind;
  firstPage: FollowPage;
  loadPage: (
    profileId: string,
    kind: FollowListKind,
    cursor: FollowCursor,
  ) => Promise<FollowPageResult>;
}

/** Lo cargado con "Ver más" y a quién va el foco después. */
interface LoadedPages extends FollowPage {
  firstNewId: string | null;
}

/**
 * Seguidores o seguidos, de lo más reciente a lo más antiguo. "Ver más" añade la página
 * siguiente y lleva el foco a la primera persona nueva.
 */
export function FollowList({
  profileId,
  displayName,
  kind,
  firstPage,
  loadPage,
}: FollowListProps) {
  // Aparte de la primera página, que el servidor puede refrescar.
  const [loaded, setLoaded] = useState<LoadedPages | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const listRef = useRef<HTMLUListElement>(null);
  const firstNewRef = useRef<HTMLAnchorElement>(null);

  const entries = mergeFollowEntries(firstPage.items, loaded?.items ?? []);
  const next = loaded === null ? firstPage.next : loaded.next;

  useLayoutEffect(() => {
    if (loaded === null) return;
    // Sin nadie nuevo, el botón pudo desaparecer: el foco va a la lista.
    (firstNewRef.current ?? listRef.current)?.focus();
  }, [loaded]);

  if (entries.length === 0) {
    return (
      <p className="text-zinc-400">{emptyFollowList(kind, displayName)}</p>
    );
  }

  function showMore(cursor: FollowCursor) {
    setError(null);
    startTransition(async () => {
      const result = await loadPage(profileId, kind, cursor);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      const { items, next: following } = result.page;
      const merged = mergeFollowEntries(entries, items);
      setLoaded({
        items: merged,
        next: following,
        firstNewId: merged[entries.length]?.person.id ?? null,
      });
    });
  }

  return (
    <>
      <ul
        ref={listRef}
        tabIndex={-1}
        aria-label={followListTitle(kind, displayName)}
        className="flex list-none flex-col gap-1 p-0"
      >
        {entries.map(({ person }) => (
          <li key={person.id}>
            <Link
              ref={person.id === loaded?.firstNewId ? firstNewRef : undefined}
              href={routes.profile(person.username)}
              className="flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 text-snow no-underline hover:bg-night-raised"
            >
              <Avatar
                reader={person}
                size="lg"
                toneClassName={avatarToneFor(person, "dark")}
              />
              <span className="min-w-0">
                <span className="block truncate font-semibold">
                  {person.displayName}
                </span>{" "}
                <span className="block truncate text-sm text-zinc-400">
                  @{person.username}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {error !== null && (
        <p role="alert" className="mt-4 text-sm text-rose">
          {error}
        </p>
      )}
      {next !== null && (
        <button
          type="button"
          onClick={() => {
            if (!pending) showMore(next);
          }}
          // Sin `disabled`: al deshabilitarse perdería el foco si la carga falla.
          aria-disabled={pending}
          className="mt-4 min-h-11 cursor-pointer rounded-full border border-zinc-600 bg-transparent px-6 text-sm font-semibold text-snow hover:border-zinc-400 aria-disabled:cursor-wait aria-disabled:opacity-70"
        >
          {pending ? "Cargando…" : "Ver más"}
        </button>
      )}
    </>
  );
}
