import type { Metadata } from "next";
import { getQuoteFeed } from "@/lib/data/catalog";
import { QuoteFeed } from "@/features/quotes/quote-feed";
import { toFeedItem } from "@/features/quotes/quote-feed-model";
import { quoteLikesFor } from "@/features/quotes/quote-likes-props";

export const metadata: Metadata = { title: "Quotes" };

export default async function QuotesPage() {
  const feed = await getQuoteFeed();
  return (
    <div className="bg-night">
      <QuoteFeed items={feed.map(toFeedItem)} likes={quoteLikesFor()} />
    </div>
  );
}
