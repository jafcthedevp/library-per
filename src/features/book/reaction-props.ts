/**
 * Arma lo que las reacciones de una página necesitan (spec 0003, paso 2, bloque 4). Como
 * `communityFor`, la sesión no se espera aquí: viaja como promesa hasta su `<Suspense>`.
 */
import "server-only";

import { getReactionViewerState } from "@/lib/data/viewer-state";
import type { ReactionTarget } from "@/lib/domain/types";
import { chooseReaction } from "@/features/book/reaction-actions";
import type { ReactionsValue } from "@/features/book/reaction-buttons";

export function reactionsFor(target: ReactionTarget): ReactionsValue {
  return {
    target,
    viewerState: getReactionViewerState(target),
    chooseReaction,
  };
}
