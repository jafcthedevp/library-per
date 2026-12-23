"use client";

import { Suspense, use } from "react";

import type { QuoteLikesViewerState } from "@/lib/domain/types";
import { emptyProfileQuotes } from "@/features/quotes/reader-quote-model";

interface EmptyProfileQuotesProps {
  profileId: string;
  viewerState: Promise<QuoteLikesViewerState>;
}

/** Un perfil sin Quotes: a su dueño le dice cómo publicar el primero. */
export function EmptyProfileQuotes(props: EmptyProfileQuotesProps) {
  return (
    <p className="text-fg-muted">
      <Suspense fallback={emptyProfileQuotes(false)}>
        <EmptyTextForViewer {...props} />
      </Suspense>
    </p>
  );
}

function EmptyTextForViewer({
  profileId,
  viewerState,
}: EmptyProfileQuotesProps) {
  const { viewer } = use(viewerState);
  return emptyProfileQuotes(
    viewer.kind === "member" && viewer.id === profileId,
  );
}
