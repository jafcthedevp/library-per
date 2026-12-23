"use client";

import { Link } from "@/components/ui/link";
import { Suspense, use, useOptimistic, useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import {
  REACTION_KINDS,
  type ReactionCounts,
  type ReactionKind,
  type ReactionTarget,
  type ReactionViewerState,
} from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import {
  nextReaction,
  reactionCountsShown,
  reactionLabel,
} from "@/features/book/reaction-model";
import { useInternalPathname } from "@/lib/i18n/language-context";

/** Lo que las reacciones de una página necesitan (lo arma `reactionsFor`). */
export interface ReactionsValue {
  target: ReactionTarget;
  /** Quién mira y su reacción; llega fuera de la caché, sin esperar en el servidor. */
  viewerState: Promise<ReactionViewerState>;
  chooseReaction: (
    target: ReactionTarget,
    kind: ReactionKind | null,
  ) => Promise<CommunityActionResult>;
}

/**
 * Dónde se muestran: el panel oscuro de la ficha del libro, con el recuento, o el pie
 * del capítulo en el lector, sin números (como en la maqueta).
 */
export type ReactionAppearance =
  { kind: "panel"; counts: ReactionCounts } | { kind: "reader" };

const styles = {
  panel: {
    pill: "min-h-11 rounded-full border px-3.5 text-[13px] font-medium text-snow",
    idle: "border-zinc-700 bg-transparent",
    selected: "border-rose bg-rose-deep",
    error: "text-rose",
  },
  reader: {
    pill: "min-h-11 rounded-full border px-4 text-sm text-inherit",
    idle: "border-reader-line bg-transparent",
    selected: "border-crimson bg-reader-highlight",
    error: "text-reader-fg",
  },
} as const;

interface ReactionButtonsProps {
  reactions: ReactionsValue;
  appearance: ReactionAppearance;
}

function labelFor(kind: ReactionKind, counts: ReactionCounts | null): string {
  return counts === null ? kind : reactionLabel(kind, counts[kind]);
}

/** Mientras se lee la sesión: los nombres (y el recuento), sin acción. */
function ReactionPlaceholders({
  appearance,
}: {
  appearance: ReactionAppearance;
}) {
  const style = styles[appearance.kind];
  const counts = appearance.kind === "panel" ? appearance.counts : null;
  return REACTION_KINDS.map((kind) => (
    <span
      key={kind}
      className={cn("inline-flex items-center", style.pill, style.idle)}
    >
      {labelFor(kind, counts)}
    </span>
  ));
}

/**
 * Las tres reacciones. Sin sesión llevan a entrar; con sesión, pulsar una la marca,
 * pulsar otra la cambia y pulsar la marcada la quita. El cambio se ve al instante
 * (`useOptimistic`) y vuelve atrás si la acción falla.
 */
function ReactionChoices({ reactions, appearance }: ReactionButtonsProps) {
  const { viewer, reaction } = use(reactions.viewerState);
  const [shown, setShown] = useOptimistic(reaction);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const pathname = useInternalPathname();
  const style = styles[appearance.kind];
  const counts =
    appearance.kind === "panel"
      ? reactionCountsShown(appearance.counts, reaction, shown)
      : null;

  if (viewer.kind === "anonymous") {
    return REACTION_KINDS.map((kind) => {
      const label = labelFor(kind, counts);
      return (
        <Link
          key={kind}
          href={routes.signIn(pathname)}
          aria-label={`${label}. Entra para reaccionar`}
          className={cn(
            "inline-flex items-center no-underline",
            style.pill,
            style.idle,
          )}
        >
          {label}
        </Link>
      );
    });
  }

  function choose(pressed: ReactionKind) {
    const next = nextReaction(shown, pressed);
    setError(null);
    startTransition(async () => {
      setShown(next);
      const result = await reactions.chooseReaction(reactions.target, next);
      if (!result.ok) setError(result.message);
    });
  }

  return (
    <>
      {REACTION_KINDS.map((kind) => {
        const selected = shown === kind;
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={selected}
            onClick={() => choose(kind)}
            className={cn(
              "cursor-pointer",
              style.pill,
              selected ? style.selected : style.idle,
            )}
          >
            {labelFor(kind, counts)}
          </button>
        );
      })}
      {error !== null && (
        <p role="alert" className={cn("basis-full text-[13px]", style.error)}>
          {error}
        </p>
      )}
    </>
  );
}

/** Reacciones de un libro o capítulo. Va dentro de un contenedor `flex flex-wrap`. */
export function ReactionButtons({
  reactions,
  appearance,
}: ReactionButtonsProps) {
  return (
    <Suspense fallback={<ReactionPlaceholders appearance={appearance} />}>
      <ReactionChoices reactions={reactions} appearance={appearance} />
    </Suspense>
  );
}
