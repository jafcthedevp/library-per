"use client";

import { Suspense, use } from "react";

import type { QuoteLikesViewerState } from "@/lib/domain/types";
import type { Dictionary } from "@/lib/i18n/dictionary";

interface EmptyProfileQuotesProps {
  profileId: string;
  viewerState: Promise<QuoteLikesViewerState>;
  texts: Pick<Dictionary["profile"], "quotesEmpty" | "ownQuotesEmpty">;
}

/** Un perfil sin Quotes: a su dueño le dice cómo publicar el primero. */
export function EmptyProfileQuotes(props: EmptyProfileQuotesProps) {
  return (
    <p className="text-fg-muted">
      <Suspense fallback={props.texts.quotesEmpty}>
        <EmptyTextForViewer {...props} />
      </Suspense>
    </p>
  );
}

function EmptyTextForViewer({
  profileId,
  viewerState,
  texts,
}: EmptyProfileQuotesProps) {
  const { viewer } = use(viewerState);
  return viewer.kind === "member" && viewer.id === profileId
    ? texts.ownQuotesEmpty
    : texts.quotesEmpty;
}
