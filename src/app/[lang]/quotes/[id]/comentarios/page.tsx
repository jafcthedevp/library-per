import type { Metadata } from "next";
import { Suspense } from "react";

import { getDictionary } from "@/lib/i18n/dictionary";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { CommentsSheet } from "@/features/comments/comments-sheet";
import { CommentsSheetLoading } from "@/features/comments/comments-sheet-loading";
import {
  loadQuoteComments,
  quoteCommentsParams,
} from "@/features/quotes/quote-comments";

type QuoteCommentsPageProps = PageProps<"/[lang]/quotes/[id]/comentarios">;

export const metadata: Metadata = { title: "Comentarios" };

export const generateStaticParams = quoteCommentsParams;

/** La página completa; desde el feed se abre en un panel (`@panel`). */
export default function QuoteCommentsPage({ params }: QuoteCommentsPageProps) {
  return (
    <Suspense fallback={<CommentsSheetLoading />}>
      <QuoteComments params={params} />
    </Suspense>
  );
}

async function QuoteComments({
  params,
}: Pick<QuoteCommentsPageProps, "params">) {
  const { id } = await params;
  const { comments: texts } = await getDictionary(await getPageLanguage());
  return <CommentsSheet texts={texts} {...await loadQuoteComments(id)} />;
}
