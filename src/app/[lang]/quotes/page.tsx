import type { Metadata } from "next";
import { Suspense } from "react";

import { LoadingText } from "@/components/ui/loading-text";
import { getForYouPage } from "@/lib/data/viewer-state";
import { QuoteFeed } from "@/features/quotes/quote-feed";
import { toFeedItem } from "@/features/quotes/quote-feed-model";
import {
  dismissFeedQuote,
  muteQuoteOwner,
  undoDismissFeedQuote,
} from "@/features/quotes/feed-actions";
import {
  loadForYouQuotes,
  reportQuote,
  toggleQuoteLike,
} from "@/features/quotes/quote-actions";

export const metadata: Metadata = { title: "Quotes" };

/** Para ti (spec 0007): con sesión se calcula para cada persona, así que va en Suspense. */
export default function QuotesPage() {
  return (
    <div className="bg-canvas">
      <Suspense
        fallback={
          <div className="flex min-h-dvh items-center justify-center">
            <LoadingText className="text-fg-muted" />
          </div>
        }
      >
        <ForYou />
      </Suspense>
    </div>
  );
}

async function ForYou() {
  const { viewer, page, likedQuoteIds, inviteToPickGenres } =
    await getForYouPage({
      seen: [],
      bookId: null,
    });
  return (
    <QuoteFeed
      viewer={viewer}
      firstPage={{ items: page.items.map(toFeedItem), hasMore: page.hasMore }}
      likedQuoteIds={likedQuoteIds}
      inviteToPickGenres={inviteToPickGenres}
      toggleQuoteLike={toggleQuoteLike}
      loadPage={loadForYouQuotes}
      actions={{
        dismiss: dismissFeedQuote,
        undoDismiss: undoDismissFeedQuote,
        mute: muteQuoteOwner,
        report: reportQuote,
      }}
    />
  );
}
