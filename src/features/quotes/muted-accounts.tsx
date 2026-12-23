"use client";

import { Link } from "@/components/ui/link";
import {
  useId,
  useLayoutEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";

import { Avatar } from "@/components/ui/avatar";
import type { LimitedList, Reader } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { avatarToneFor } from "@/features/comments/avatar-tone";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import {
  MUTED_EMPTY,
  MUTED_HINT,
  MUTED_TITLE,
  neighborAfterRemoval,
  unmutedNotice,
} from "@/features/quotes/muted-accounts-model";

interface MutedAccountsProps {
  /** Lo lee el servidor; tras dejar de silenciar, la acción refresca la página. */
  muted: LimitedList<Reader>;
  unmute: (profileId: string) => Promise<CommunityActionResult>;
}

type Notice = { tone: "info" | "error"; text: string };

/** Las cuentas silenciadas, con "Dejar de silenciar" en cada una. */
export function MutedAccounts({ muted, unmute }: MutedAccountsProps) {
  const [items, removeOptimistic] = useOptimistic(
    muted.items,
    (list: readonly Reader[], removedId: string) =>
      list.filter((person) => person.id !== removedId),
  );
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, startTransition] = useTransition();
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const headingRef = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  // Adónde llevar el foco cuando el destino ya esté en pantalla: la persona vecina al
  // quitarla, la misma si falla y vuelve, o el título (`null`) si no queda nadie.
  const focusTarget = useRef<{ id: string | null } | null>(null);

  useLayoutEffect(() => {
    const request = focusTarget.current;
    if (request === null) return;
    const target =
      request.id === null
        ? headingRef.current
        : buttons.current.get(request.id);
    if (target === null || target === undefined) return;
    target.focus();
    focusTarget.current = null;
  });

  function stopMuting(person: Reader) {
    setNotice(null);
    const neighbor = neighborAfterRemoval(
      items.map((item) => item.id),
      person.id,
    );
    focusTarget.current = { id: neighbor };
    startTransition(async () => {
      removeOptimistic(person.id);
      const result = await unmute(person.id);
      if (!result.ok) {
        // Vuelve a la lista al terminar la transición: el foco la espera.
        focusTarget.current = { id: person.id };
        setNotice({ tone: "error", text: result.message });
        return;
      }
      setNotice({ tone: "info", text: unmutedNotice(person.displayName) });
    });
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2
        ref={headingRef}
        id={headingId}
        tabIndex={-1}
        className="text-sm font-medium text-snow"
      >
        {MUTED_TITLE}
      </h2>
      <p className="text-sm text-zinc-400">{MUTED_HINT}</p>
      {items.length === 0 ? (
        <p className="text-sm text-zinc-300">{MUTED_EMPTY}</p>
      ) : (
        <ul className="flex list-none flex-col gap-1 p-0">
          {items.map((person) => (
            <li key={person.id} className="flex items-center gap-3 py-1">
              <Avatar
                reader={person}
                size="lg"
                toneClassName={avatarToneFor(person, "dark")}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-snow">
                  {person.displayName}
                </span>
                {person.username !== null && (
                  <Link
                    href={routes.profile(person.username)}
                    className="block truncate text-sm text-zinc-400 underline-offset-2 hover:underline"
                  >
                    @{person.username}
                  </Link>
                )}
              </span>
              <button
                ref={(element) => {
                  if (element === null) buttons.current.delete(person.id);
                  else buttons.current.set(person.id, element);
                }}
                type="button"
                onClick={() => {
                  if (!pending) stopMuting(person);
                }}
                aria-disabled={pending}
                aria-label={`Dejar de silenciar a ${person.displayName}`}
                className="min-h-11 shrink-0 cursor-pointer rounded-full border border-zinc-600 bg-transparent px-4 text-sm font-semibold text-snow hover:border-zinc-400 aria-disabled:cursor-wait aria-disabled:opacity-70"
              >
                Dejar de silenciar
              </button>
            </li>
          ))}
        </ul>
      )}
      {muted.hasMore && (
        <p className="text-sm text-zinc-400">Se muestran las más recientes.</p>
      )}
      {notice !== null && (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={
            notice.tone === "error"
              ? "text-sm text-rose"
              : "text-sm text-zinc-200"
          }
        >
          {notice.text}
        </p>
      )}
    </section>
  );
}
