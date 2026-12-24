import type { Metadata } from "next";
import { Suspense } from "react";

import { getForYouPage } from "@/lib/data/viewer-state";
import { getDictionary } from "@/lib/i18n/dictionary";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { QuoteFeed } from "@/features/quotes/quote-feed";
import { toFeedItem } from "@/features/quotes/quote-feed-model";
import { QuoteFeedLoading } from "@/features/quotes/quotes-loading";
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
    <Suspense fallback={<QuoteFeedLoading />}>
      <ForYou />
    </Suspense>
  );
}

async function ForYou() {
  const { quotes, categories } = await getDictionary(await getPageLanguage());
  const { viewer, page, likedQuoteIds, inviteToPickGenres } =
    await getForYouPage({
      seen: [],
      bookId: null,
    });
  return (
    <QuoteFeed
      texts={{ quotes, categories }}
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
