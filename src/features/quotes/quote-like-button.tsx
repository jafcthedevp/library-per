"use client";

import { useOptimistic, useTransition } from "react";
import { HeartIcon } from "@/components/ui/icons";
import type { Viewer } from "@/lib/domain/types";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { routes } from "@/lib/routes";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import { RailButton, RailLink } from "@/features/quotes/quote-rail";
import { useInternalPathname } from "@/lib/i18n/language-context";

export type ToggleQuoteLike = (
  quoteId: string,
  liked: boolean,
) => Promise<CommunityActionResult>;

interface QuoteLikeProps {
  texts: Pick<Dictionary["quotes"], "like" | "likeSignIn">;
  quoteId: string;
  viewer: Viewer;
  /** Si tiene el Me gusta de quien mira, según lo último guardado. */
  liked: boolean;
  toggleQuoteLike: ToggleQuoteLike;
  /** Se guardó: el feed lo recuerda para cuando vuelva a este Quote. */
  onSaved: (quoteId: string, liked: boolean) => void;
  /** El Me gusta no se guardó: el feed muestra el motivo. */
  onError: (message: string) => void;
  /** Se pulsó: el feed borra el aviso anterior. */
  onToggle: () => void;
}

/**
 * Me gusta del Quote actual. Sin sesión lleva a entrar; con sesión cambia al instante
 * (`useOptimistic`) y vuelve atrás si la acción falla.
 */
export function QuoteLike({
  texts,
  quoteId,
  viewer,
  liked,
  toggleQuoteLike,
  onSaved,
  onError,
  onToggle,
}: QuoteLikeProps) {
  const [shown, showLiked] = useOptimistic(liked);
  const [, startTransition] = useTransition();
  const pathname = useInternalPathname();

  if (viewer.kind === "anonymous") {
    return (
      <RailLink
        label={texts.like}
        href={routes.signIn(pathname)}
        accessibleName={texts.likeSignIn}
      >
        <HeartIcon filled={false} />
      </RailLink>
    );
  }

  function toggle() {
    const next = !shown;
    onToggle();
    startTransition(async () => {
      showLiked(next);
      const result = await toggleQuoteLike(quoteId, next);
      if (result.ok) startTransition(() => onSaved(quoteId, next));
      else onError(result.message);
    });
  }

  return (
    <RailButton label={texts.like} pressed={shown} onClick={toggle}>
      <HeartIcon filled={shown} className={shown ? "text-accent" : undefined} />
    </RailButton>
  );
}
