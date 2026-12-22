"use client";

import type { RefObject } from "react";

import { useDisclosure } from "@/components/ui/use-disclosure";
import type { ManageOption } from "@/features/comments/comment-manage";
import { RailIcon, railItemClass } from "@/features/quotes/quote-rail";

interface FeedMenuProps {
  options: readonly ManageOption[];
  /** Mientras un cambio está en camino, las opciones no responden. */
  pending: boolean;
  buttonRef: RefObject<HTMLButtonElement | null>;
}

const LABEL = "Más";

/**
 * Menú ⋯ del Quote actual en el carril del feed (patrón de divulgación). Sin opciones no
 * se dibuja. El panel se abre a la izquierda del carril.
 */
export function FeedMenu({ options, pending, buttonRef }: FeedMenuProps) {
  const { open, close, containerProps, buttonProps, panelProps } =
    useDisclosure(buttonRef);
  if (options.length === 0) return null;

  return (
    <div {...containerProps} className="relative">
      <button
        {...buttonProps}
        type="button"
        aria-label={`${LABEL} opciones del Quote`}
        className={railItemClass}
      >
        <RailIcon>
          <span aria-hidden="true" className="text-xl leading-none">
            ⋯
          </span>
        </RailIcon>
        {LABEL}
      </button>
      <div
        {...panelProps}
        className="absolute top-0 right-full z-20 mr-2 w-60 rounded-xl border border-zinc-700 bg-night-raised p-1.5 text-snow shadow-lg"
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
                  className="flex min-h-11 w-full cursor-pointer items-center rounded-lg border-0 bg-transparent px-3 text-left text-sm text-inherit hover:bg-night-panel disabled:cursor-wait disabled:opacity-60"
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
