/**
 * Arma lo que la comunidad de una página necesita (spec 0003, paso 2). La sesión NO se
 * espera aquí: viaja como promesa para que las listas en caché se muestren al momento
 * y solo lo que depende de quien mira espere en su `<Suspense>`.
 */
import "server-only";

import { getCommunityViewerState } from "@/lib/data/viewer-state";
import type { CommentTarget } from "@/lib/domain/types";
import {
  editComment,
  pinComment,
  postComment,
  removeComment,
  reportComment,
  toggleCommentLike,
} from "@/features/comments/community-actions";
import {
  editThread,
  openThread,
  removeThread,
  reportThread,
} from "@/features/comments/thread-actions";
import type { CommunityContextValue } from "@/features/comments/community-context";

export function communityFor(target: CommentTarget): CommunityContextValue {
  return {
    target,
    viewerState: getCommunityViewerState(target),
    actions: {
      postComment,
      toggleCommentLike,
      editComment,
      removeComment,
      reportComment,
      pinComment,
      openThread,
      editThread,
      removeThread,
      reportThread,
    },
  };
}
