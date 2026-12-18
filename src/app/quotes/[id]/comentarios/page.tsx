import type { Metadata } from "next";
import { notFound } from "next/navigation";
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
import { CommentsSheet } from "@/features/comments/comments-sheet";

export const metadata: Metadata = { title: "Comentarios" };

export async function generateStaticParams() {
  const feed = await getQuoteFeed();
  return withPlaceholder(
    feed.map(({ quote }) => ({ id: quote.id })),
    { id: PLACEHOLDER_SEGMENT },
  );
}

export default async function QuoteCommentsPage({
  params,
}: PageProps<"/quotes/[id]/comentarios">) {
  const { id } = await params;
  const context = await getQuoteById(id);
  if (!context) notFound();

  const target = { kind: "quote", quoteId: id } as const;
  const [comments, threads] = await Promise.all([
    getComments(target),
    getThreads(target),
  ]);

  return (
    <div className="bg-night">
      <CommentsSheet
        contextText={context.quote.text}
        backgroundColor={deepCoverColor(context.book.coverColor)}
        closeHref={routes.quotes()}
        comments={comments}
        threads={threads}
      />
    </div>
  );
}
