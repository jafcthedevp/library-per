/**
 * Constructores para las pruebas de la comunidad: quién mira y las Server Actions como
 * límite simulado (spec 0003, paso 2).
 */
import { vi } from "vitest";

import type {
  CommentTarget,
  CommunityViewerState,
  Viewer,
} from "@/lib/domain/types";
import type {
  CommunityActions,
  CommunityContextValue,
} from "@/features/comments/community-context";
import type {
  CommunityActionResult,
  EditCommentState,
  PostCommentState,
} from "@/features/comments/comment-model";

export const ANONYMOUS: Viewer = { kind: "anonymous" };

export function member(
  overrides: Partial<Extract<Viewer, { kind: "member" }>> = {},
): Viewer {
  return {
    kind: "member",
    id: "yo",
    displayName: "Ana Pérez",
    initials: "AP",
    isAuthor: false,
    hasChosenName: true,
    ...overrides,
  };
}

export function mockActions() {
  return {
    postComment: vi.fn<CommunityActions["postComment"]>(
      async (): Promise<PostCommentState> => ({
        status: "posted",
        postedAt: Date.now(),
      }),
    ),
    toggleCommentLike: vi.fn<CommunityActions["toggleCommentLike"]>(
      async (): Promise<CommunityActionResult> => ({ ok: true }),
    ),
    editComment: vi.fn<CommunityActions["editComment"]>(
      async (): Promise<EditCommentState> => ({
        status: "saved",
        savedAt: Date.now(),
      }),
    ),
    removeComment: vi.fn<CommunityActions["removeComment"]>(
      async (): Promise<CommunityActionResult> => ({ ok: true }),
    ),
    reportComment: vi.fn<CommunityActions["reportComment"]>(
      async (): Promise<CommunityActionResult> => ({ ok: true }),
    ),
    pinComment: vi.fn<CommunityActions["pinComment"]>(
      async (): Promise<CommunityActionResult> => ({ ok: true }),
    ),
  };
}

interface CommunityOptions {
  target?: CommentTarget;
  viewer?: Viewer;
  likedCommentIds?: readonly string[];
  actions?: CommunityActions;
}

export function communityValue({
  target = { kind: "book", bookSlug: "mi-libro" },
  viewer = ANONYMOUS,
  likedCommentIds = [],
  actions = mockActions(),
}: CommunityOptions = {}): CommunityContextValue {
  const state: CommunityViewerState = { viewer, likedCommentIds };
  return { target, viewerState: Promise.resolve(state), actions };
}
