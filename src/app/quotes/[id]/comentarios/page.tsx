import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  getComments,
  getQuoteFeed,
  getQuoteById,
  getThreads,
} from "@/lib/data/catalog";
import {
  PLACEHOLDER_SEGMENT,
  withPlaceholder,
} from "@/lib/data/placeholder-params";
import { deepCoverColor } from "@/lib/color";
import { routes } from "@/lib/routes";
import type { CommentTarget } from "@/lib/domain/types";
import { CommentsSheet } from "@/features/comments/comments-sheet";
import { CommentsSheetLoading } from "@/features/comments/comments-sheet-loading";
import { communityFor } from "@/features/comments/community-props";
import { FRAGMENT_MISSING_NOTICE } from "@/features/quotes/quote-feed-model";

type QuoteCommentsPageProps = PageProps<"/quotes/[id]/comentarios">;

export const metadata: Metadata = { title: "Comentarios" };

export async function generateStaticParams() {
  const feed = await getQuoteFeed();
  return withPlaceholder(
    feed.map(({ quote }) => ({ id: quote.id })),
    { id: PLACEHOLDER_SEGMENT },
  );
}

export default function QuoteCommentsPage({ params }: QuoteCommentsPageProps) {
  return (
    <div className="bg-night">
      <Suspense fallback={<CommentsSheetLoading />}>
        <QuoteComments params={params} />
      </Suspense>
    </div>
  );
}

async function QuoteComments({
  params,
}: Pick<QuoteCommentsPageProps, "params">) {
  const { id } = await params;
  const context = await getQuoteById(id);
  if (!context) notFound();

  const target: CommentTarget = { kind: "quote", quoteId: context.quote.id };
  const [comments, threads] = await Promise.all([
    getComments(target),
    getThreads(context.book.slug),
  ]);

  return (
    <CommentsSheet
      contextText={context.quote.text}
      contextNotice={context.fragmentMissing ? FRAGMENT_MISSING_NOTICE : null}
      backgroundColor={deepCoverColor(context.book.coverColor)}
      closeHref={routes.quotes()}
      bookSlug={context.book.slug}
      comments={comments}
      threads={threads}
      community={communityFor(target)}
    />
  );
}
