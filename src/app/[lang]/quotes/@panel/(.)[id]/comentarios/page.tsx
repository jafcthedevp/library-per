import { Suspense } from "react";

import { getDictionary } from "@/lib/i18n/dictionary";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { CommentsPanel } from "@/features/comments/comments-panel";
import { CommentsPanelLoading } from "@/features/comments/comments-sheet-loading";
import {
  loadQuoteComments,
  quoteCommentsParams,
} from "@/features/quotes/quote-comments";
import { CommentsPanelContent } from "@/features/comments/comments-panel-content";

type PanelProps = PageProps<"/[lang]/quotes/[id]/comentarios">;

export const generateStaticParams = quoteCommentsParams;

/** Los comentarios de un Quote sin salir del feed: misma dirección, en un panel. */
export default async function QuoteCommentsPanel({ params }: PanelProps) {
  const { comments } = await getDictionary(await getPageLanguage());
  return (
    <CommentsPanel texts={comments}>
      <Suspense fallback={<CommentsPanelLoading />}>
        <QuoteComments params={params} />
      </Suspense>
    </CommentsPanel>
  );
}

async function QuoteComments({ params }: Pick<PanelProps, "params">) {
  const { id } = await params;
  return <CommentsPanelContent {...await loadQuoteComments(id)} />;
}
