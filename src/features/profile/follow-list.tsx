"use client";

import { Link } from "@/components/ui/link";
import { useLayoutEffect, useRef, useState, useTransition } from "react";

import { Avatar } from "@/components/ui/avatar";
import type {
  FollowCursor,
  FollowListKind,
  FollowPage,
} from "@/lib/domain/types";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { routes } from "@/lib/routes";
import { avatarToneFor } from "@/features/comments/avatar-tone";
import { followGrid } from "@/features/profile/profile-loading";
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
  texts: Dictionary["profile"];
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
  texts,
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
      <p className="text-fg-muted">
        {emptyFollowList(texts, kind, displayName)}
      </p>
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
        aria-label={followListTitle(texts, kind, displayName)}
        className={followGrid}
      >
        {entries.map(({ person }) => (
          <li key={person.id}>
            <Link
              ref={person.id === loaded?.firstNewId ? firstNewRef : undefined}
              href={routes.profile(person.username)}
              className="flex min-h-14 items-center gap-3 rounded-[20px] border border-line bg-surface px-4 py-3 text-fg no-underline transition-colors duration-150 hover:border-control"
            >
              <Avatar
                reader={person}
                size="lg"
                toneClassName={avatarToneFor(person)}
              />
              <span className="min-w-0">
                <span className="block truncate font-semibold">
                  {person.displayName}
                </span>{" "}
                <span className="block truncate text-sm text-fg-muted">
                  @{person.username}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {error !== null && (
        <p role="alert" className="mt-4 animate-notice-in text-sm text-accent">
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
          className="mt-4 min-h-11 cursor-pointer rounded-full border border-control bg-transparent px-6 text-sm font-semibold text-fg hover:border-fg aria-disabled:cursor-wait aria-disabled:opacity-70"
        >
          {pending ? texts.loading : texts.more}
        </button>
      )}
    </>
  );
}
