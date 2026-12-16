"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { REACTION_KINDS, type ReactionKind } from "@/lib/domain/types";

/** Reacción del lector al capítulo. Se guardará en Supabase (spec 0002). */
export function ChapterReactions() {
  const [selected, setSelected] = useState<ReactionKind | null>(null);

  return (
    <>
      {REACTION_KINDS.map((kind) => {
        const isSelected = selected === kind;
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={isSelected}
            onClick={() => setSelected(isSelected ? null : kind)}
            className={cn(
              "min-h-11 cursor-pointer rounded-full border px-4 text-sm text-inherit",
              isSelected
                ? "border-crimson bg-reader-highlight"
                : "border-reader-line bg-transparent",
            )}
          >
            {kind}
          </button>
        );
      })}
    </>
  );
}
