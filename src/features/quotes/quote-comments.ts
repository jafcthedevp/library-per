/** Lo que muestran los comentarios de un Quote, en su página y en el panel del feed. */
import "server-only";

import { notFound } from "next/navigation";

import {
  getComments,
  getQuoteById,
  getQuoteFeed,
  getThreads,
} from "@/lib/data/catalog";
import {
  PLACEHOLDER_SEGMENT,
  withPlaceholder,
} from "@/lib/data/placeholder-params";
import { getHiddenQuote } from "@/lib/data/viewer-state";
import type { CommentTarget } from "@/lib/domain/types";
import type { CommentsViewProps } from "@/features/comments/comments-view";
import { communityFor } from "@/features/comments/community-props";
import {
  quoteCommentsCloseHref,
  quoteCommentsNotice,
} from "@/features/quotes/reader-quote-model";

export async function quoteCommentsParams() {
  const feed = await getQuoteFeed();
  return withPlaceholder(
    feed.map(({ quote }) => ({ id: quote.id })),
    { id: PLACEHOLDER_SEGMENT },
  );
}

export async function loadQuoteComments(
  id: string,
): Promise<CommentsViewProps & { closeHref: string }> {
  const context = (await getQuoteById(id)) ?? (await getHiddenQuote(id));
  if (!context) notFound();

  const { quote, book } = context;
  const target: CommentTarget = { kind: "quote", quoteId: quote.id };
  const [comments, threads] = await Promise.all([
    getComments(target),
    getThreads(book.slug),
  ]);
  return {
    contextText: `“${quote.text}”`,
    contextNotice: quoteCommentsNotice(context),
    art: {
      category: book.category,
      coverColor: book.coverColor,
      number: book.number,
    },
    closeHref: quoteCommentsCloseHref(context),
    bookSlug: book.slug,
    comments,
    threads,
    community: communityFor(target),
  };
}
