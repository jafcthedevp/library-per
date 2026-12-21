/**
 * Constructores para las pruebas de la comunidad: quién mira y las Server Actions como
 * límite simulado (spec 0003, paso 2): comentarios, reacciones y Me gusta de Quotes.
 */
import { vi } from "vitest";

import type {
  CommentTarget,
  CommunityViewerState,
  QuoteLikesViewerState,
  ReactionKind,
  ReactionTarget,
  ReactionViewerState,
  Viewer,
} from "@/lib/domain/types";
import type { ReactionsValue } from "@/features/book/reaction-buttons";
import type {
  CommunityActions,
  CommunityContextValue,
} from "@/features/comments/community-context";
import type {
  CommunityActionResult,
  EditCommentState,
  OpenThreadState,
  PostCommentState,
} from "@/features/comments/comment-model";
import type { QuoteLikesValue } from "@/features/quotes/quote-like-button";
import type { ReaderQuotesValue } from "@/features/quotes/reader-quote-card";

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
    username: "ana_p",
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
    // En la app, abrir y borrar un hilo navegan (`redirect`) en lugar de volver.
    openThread: vi.fn<CommunityActions["openThread"]>(
      async (): Promise<OpenThreadState> => ({ status: "idle" }),
    ),
    editThread: vi.fn<CommunityActions["editThread"]>(
      async (): Promise<EditCommentState> => ({
        status: "saved",
        savedAt: Date.now(),
      }),
    ),
    removeThread: vi.fn<CommunityActions["removeThread"]>(
      async (): Promise<CommunityActionResult> => ({ ok: true }),
    ),
    reportThread: vi.fn<CommunityActions["reportThread"]>(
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

interface ReactionsOptions {
  target?: ReactionTarget;
  viewer?: Viewer;
  reaction?: ReactionKind | null;
  chooseReaction?: ReactionsValue["chooseReaction"];
}

export function mockChooseReaction() {
  return vi.fn<ReactionsValue["chooseReaction"]>(
    async (): Promise<CommunityActionResult> => ({ ok: true }),
  );
}

export function reactionsValue({
  target = { kind: "book", bookSlug: "mi-libro" },
  viewer = ANONYMOUS,
  reaction = null,
  chooseReaction = mockChooseReaction(),
}: ReactionsOptions = {}): ReactionsValue {
  const state: ReactionViewerState = { viewer, reaction };
  return { target, viewerState: Promise.resolve(state), chooseReaction };
}

export function mockToggleQuoteLike() {
  return vi.fn<QuoteLikesValue["toggleQuoteLike"]>(
    async (): Promise<CommunityActionResult> => ({ ok: true }),
  );
}

interface QuoteLikesOptions {
  viewer?: Viewer;
  likedQuoteIds?: readonly string[];
  toggleQuoteLike?: QuoteLikesValue["toggleQuoteLike"];
}

export function quoteLikesValue({
  viewer = ANONYMOUS,
  likedQuoteIds = [],
  toggleQuoteLike = mockToggleQuoteLike(),
}: QuoteLikesOptions = {}): QuoteLikesValue {
  const state: QuoteLikesViewerState = { viewer, likedQuoteIds };
  return { viewerState: Promise.resolve(state), toggleQuoteLike };
}

export interface ReaderQuotesOptions extends QuoteLikesOptions {
  removeQuote?: ReaderQuotesValue["removeQuote"];
  reportQuote?: ReaderQuotesValue["reportQuote"];
}

export function readerQuotesValue({
  removeQuote = vi.fn<ReaderQuotesValue["removeQuote"]>(
    async (): Promise<CommunityActionResult> => ({ ok: true }),
  ),
  reportQuote = vi.fn<ReaderQuotesValue["reportQuote"]>(
    async (): Promise<CommunityActionResult> => ({ ok: true }),
  ),
  ...likes
}: ReaderQuotesOptions = {}): ReaderQuotesValue {
  return { ...quoteLikesValue(likes), removeQuote, reportQuote };
}
