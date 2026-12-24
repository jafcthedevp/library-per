"use client";

import type { RefObject } from "react";

import type { Dictionary } from "@/lib/i18n/dictionary";
import { useDisclosure } from "@/components/ui/use-disclosure";
import type { ManageOption } from "@/features/comments/comment-manage";
import { RailIcon, railItemClass } from "@/features/quotes/quote-rail";

interface FeedMenuProps {
  texts: Pick<Dictionary["quotes"], "more" | "moreLabel">;
  options: readonly ManageOption[];
  /** Mientras un cambio está en camino, las opciones no responden. */
  pending: boolean;
  buttonRef: RefObject<HTMLButtonElement | null>;
}

/**
 * Menú ⋯ del Quote actual en el feed (patrón de divulgación). Sin opciones no se
 * dibuja. El panel se abre a la izquierda del carril o, en escritorio, encima de la fila.
 */
export function FeedMenu({
  texts,
  options,
  pending,
  buttonRef,
}: FeedMenuProps) {
  const { open, close, containerProps, buttonProps, panelProps } =
    useDisclosure(buttonRef);
  if (options.length === 0) return null;

  return (
    <div {...containerProps} className="relative">
      <button
        {...buttonProps}
        type="button"
        aria-label={texts.moreLabel}
        className={railItemClass}
      >
        <RailIcon>
          <span aria-hidden="true" className="text-xl leading-none">
            ⋯
          </span>
        </RailIcon>
        {texts.more}
      </button>
      <div
        {...panelProps}
        className="absolute top-0 right-full z-20 mr-2 w-60 rounded-xl border border-control bg-surface p-1.5 text-fg shadow-lg lg:top-auto lg:right-0 lg:bottom-full lg:mr-0 lg:mb-3 lg:rounded-2xl"
      >
        {open && (
          <ul className="flex list-none flex-col p-0">
            {options.map((option) => (
              <li key={option.label}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    close();
                    option.onSelect();
                  }}
                  className="flex min-h-11 w-full cursor-pointer items-center rounded-lg border-0 bg-transparent px-3 text-left text-sm text-inherit hover:bg-surface-strong disabled:cursor-wait disabled:opacity-60"
                >
                  {option.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
