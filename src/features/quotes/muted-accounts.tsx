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
import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import { avatarToneFor } from "@/features/comments/avatar-tone";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import { neighborAfterRemoval } from "@/features/quotes/muted-accounts-model";

interface MutedAccountsProps {
  /** Lo lee el servidor; tras dejar de silenciar, la acción refresca la página. */
  muted: LimitedList<Reader>;
  unmute: (profileId: string) => Promise<CommunityActionResult>;
  texts: Dictionary["account"]["profile"];
}

type Notice = { tone: "info" | "error"; text: string };

/** Las cuentas silenciadas, con "Dejar de silenciar" en cada una. */
export function MutedAccounts({ muted, unmute, texts }: MutedAccountsProps) {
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
      setNotice({
        tone: "info",
        text: fillText(texts.unmuted, { name: person.displayName }),
      });
    });
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2
        ref={headingRef}
        id={headingId}
        tabIndex={-1}
        className="text-sm font-medium text-fg"
      >
        {texts.muted}
      </h2>
      <p className="text-sm text-fg-muted">{texts.mutedHint}</p>
      {items.length === 0 ? (
        <p className="text-sm text-fg-soft">{texts.mutedEmpty}</p>
      ) : (
        <ul className="flex list-none flex-col gap-1 p-0">
          {items.map((person) => (
            <li key={person.id} className="flex items-center gap-3 py-1">
              <Avatar
                reader={person}
                size="lg"
                toneClassName={avatarToneFor(person)}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-fg">
                  {person.displayName}
                </span>
                {person.username !== null && (
                  <Link
                    href={routes.profile(person.username)}
                    className="flex min-h-11 items-center text-sm text-fg-muted underline-offset-2 hover:underline"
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
                aria-label={fillText(texts.unmuteName, {
                  name: person.displayName,
                })}
                className="min-h-11 shrink-0 cursor-pointer rounded-full border border-control bg-transparent px-4 text-sm font-semibold text-fg hover:border-fg aria-disabled:cursor-wait aria-disabled:opacity-70"
              >
                {texts.unmute}
              </button>
            </li>
          ))}
        </ul>
      )}
      {muted.hasMore && (
        <p className="text-sm text-fg-muted">{texts.mutedMore}</p>
      )}
      {notice !== null && (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={
            notice.tone === "error"
              ? "animate-notice-in text-sm text-accent"
              : "animate-notice-in text-sm text-fg-soft"
          }
        >
          {notice.text}
        </p>
      )}
    </section>
  );
}
