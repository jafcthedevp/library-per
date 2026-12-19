"use client";

import { usePathname } from "next/navigation";
import { Suspense, use, useOptimistic, useTransition } from "react";
import { HeartIcon } from "@/components/ui/icons";
import type { QuoteLikesViewerState } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import { withQuoteLike } from "@/features/quotes/quote-feed-model";
import {
  RailButton,
  RailIcon,
  RailLink,
  railItemClass,
} from "@/features/quotes/quote-rail";

/** Lo que el Me gusta del feed necesita (lo arma `quoteLikesFor`). */
export interface QuoteLikesValue {
  /** Quién mira y sus Me gusta; llega fuera de la caché, sin esperar en el servidor. */
  viewerState: Promise<QuoteLikesViewerState>;
  toggleQuoteLike: (
    quoteId: string,
    liked: boolean,
  ) => Promise<CommunityActionResult>;
}

const LABEL = "Me gusta";

interface QuoteLikeProps {
  quoteId: string;
  likes: QuoteLikesValue;
  /** El Me gusta no se guardó: el feed muestra el motivo. */
  onError: (message: string) => void;
  /** Se pulsó: el feed borra el aviso anterior. */
  onToggle: () => void;
}

/** Mientras se lee la sesión: el corazón y el nombre, sin acción. */
function QuoteLikePlaceholder() {
  return (
    <span className={railItemClass}>
      <RailIcon>
        <HeartIcon filled={false} />
      </RailIcon>
      {LABEL}
    </span>
  );
}

/**
 * Me gusta del Quote actual. Sin sesión lleva a entrar; con sesión cambia al instante
 * (`useOptimistic`) y vuelve atrás si la acción falla. Un mismo componente sirve a
 * todos los fragmentos: el estado optimista cubre la lista de ids, no un solo Quote.
 */
function QuoteLikeButton({
  quoteId,
  likes,
  onError,
  onToggle,
}: QuoteLikeProps) {
  const { viewer, likedQuoteIds } = use(likes.viewerState);
  const [likedIds, setLiked] = useOptimistic(
    likedQuoteIds,
    (ids: readonly string[], change: { quoteId: string; liked: boolean }) =>
      withQuoteLike(ids, change.quoteId, change.liked),
  );
  const [, startTransition] = useTransition();
  const pathname = usePathname();

  if (viewer.kind === "anonymous") {
    return (
      <RailLink
        label={LABEL}
        href={routes.signIn(pathname)}
        accessibleName={`${LABEL}. Entra para dar Me gusta`}
      >
        <HeartIcon filled={false} />
      </RailLink>
    );
  }

  const liked = likedIds.includes(quoteId);

  function toggle() {
    const next = !liked;
    onToggle();
    startTransition(async () => {
      setLiked({ quoteId, liked: next });
      const result = await likes.toggleQuoteLike(quoteId, next);
      if (!result.ok) onError(result.message);
    });
  }

  return (
    <RailButton label={LABEL} pressed={liked} onClick={toggle}>
      <HeartIcon filled={liked} className={liked ? "text-rose" : undefined} />
    </RailButton>
  );
}

export function QuoteLike(props: QuoteLikeProps) {
  return (
    <Suspense fallback={<QuoteLikePlaceholder />}>
      <QuoteLikeButton {...props} />
    </Suspense>
  );
}
