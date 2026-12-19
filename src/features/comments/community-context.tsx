"use client";

import { createContext, use, type ReactNode } from "react";
import type { CommentTarget, CommunityViewerState } from "@/lib/domain/types";
import type {
  CommunityActionResult,
  EditCommentState,
  OpenThreadState,
  PostCommentState,
} from "@/features/comments/comment-model";

/** Server Actions de la comunidad. Llegan como props desde la página (límite en las pruebas). */
export interface CommunityActions {
  postComment: (
    previous: PostCommentState,
    formData: FormData,
  ) => Promise<PostCommentState>;
  toggleCommentLike: (
    commentId: string,
    liked: boolean,
  ) => Promise<CommunityActionResult>;
  editComment: (
    previous: EditCommentState,
    formData: FormData,
  ) => Promise<EditCommentState>;
  removeComment: (commentId: string) => Promise<CommunityActionResult>;
  reportComment: (commentId: string) => Promise<CommunityActionResult>;
  pinComment: (
    commentId: string,
    pinned: boolean,
  ) => Promise<CommunityActionResult>;
  openThread: (
    previous: OpenThreadState,
    formData: FormData,
  ) => Promise<OpenThreadState>;
  editThread: (
    previous: EditCommentState,
    formData: FormData,
  ) => Promise<EditCommentState>;
  removeThread: (threadId: string) => Promise<CommunityActionResult>;
  reportThread: (threadId: string) => Promise<CommunityActionResult>;
}

export interface CommunityContextValue {
  /** Destino de los comentarios que se muestran (y de los nuevos). */
  target: CommentTarget;
  /**
   * Quién mira y sus Me gusta. Es una promesa: las listas públicas (en caché) se
   * muestran sin esperarla, y lo que depende de la sesión espera en su `<Suspense>`.
   */
  viewerState: Promise<CommunityViewerState>;
  actions: CommunityActions;
}

const CommunityContext = createContext<CommunityContextValue | null>(null);

export function CommunityProvider({
  value,
  children,
}: {
  value: CommunityContextValue;
  children: ReactNode;
}) {
  return <CommunityContext value={value}>{children}</CommunityContext>;
}

export function useCommunity(): CommunityContextValue {
  const value = use(CommunityContext);
  if (value === null) {
    throw new Error("useCommunity se usa fuera de <CommunityProvider>");
  }
  return value;
}

/** Suspende hasta conocer la sesión: usar dentro de un `<Suspense>`. */
export function useCommunityViewer(): CommunityViewerState {
  return use(useCommunity().viewerState);
}
