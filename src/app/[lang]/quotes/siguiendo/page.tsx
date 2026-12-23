import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { Suspense, type ReactNode } from "react";

import { LoadingText } from "@/components/ui/loading-text";
import { getFollowingFeed } from "@/lib/data/viewer-state";
import { routes } from "@/lib/routes";
import { FeedHeader, FeedTabLink } from "@/features/quotes/feed-tabs";
import { loadFollowingQuotes } from "@/features/quotes/quote-actions";
import { readerQuotesFor } from "@/features/quotes/quote-likes-props";
import { ReaderQuoteList } from "@/features/quotes/reader-quote-list";
import { FOLLOWING_MESSAGES } from "@/features/quotes/reader-quote-model";

export const metadata: Metadata = { title: "Quotes de quienes sigues" };

const TITLE_ID = "siguiendo-titulo";

/** La pestaña Siguiendo del feed: necesita la sesión y no se guarda en caché. */
export default function FollowingQuotesPage() {
  return (
    <div className="min-h-dvh bg-night text-snow">
      <div className="mx-auto max-w-[600px]">
        <FeedHeader>
          <FeedTabLink href={routes.quotes()} label="Para ti" />
          <FeedTabLink
            href={routes.quotesFollowing()}
            label="Siguiendo"
            current
          />
        </FeedHeader>
        <main className="px-4 pt-4 pb-16">
          <h1
            id={TITLE_ID}
            tabIndex={-1}
            className="mb-5 font-serif text-[24px] font-normal"
          >
            Quotes de quienes sigues
          </h1>
          <Suspense fallback={<LoadingText className="text-zinc-400" />}>
            <FollowingQuotes />
          </Suspense>
        </main>
      </div>
    </div>
  );
}

function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="leading-relaxed text-zinc-300">{children}</p>;
}

async function FollowingQuotes() {
  const feed = await getFollowingFeed();
  if (feed.kind === "anonymous") {
    return (
      <>
        <EmptyNote>{FOLLOWING_MESSAGES.anonymous}</EmptyNote>
        <Link
          href={routes.signIn(routes.quotesFollowing())}
          className="mt-5 inline-flex min-h-11 items-center rounded-full border border-snow bg-snow px-6 text-sm font-semibold text-night no-underline hover:bg-white"
        >
          Entrar
        </Link>
      </>
    );
  }
  if (feed.kind === "follows-nobody") {
    return <EmptyNote>{FOLLOWING_MESSAGES.followsNobody}</EmptyNote>;
  }
  return (
    <ReaderQuoteList
      firstPage={feed.page}
      value={readerQuotesFor(feed.page.items)}
      loadPage={loadFollowingQuotes}
      labelledBy={TITLE_ID}
      focusFallbackId={TITLE_ID}
      showOwner
      empty={<EmptyNote>{FOLLOWING_MESSAGES.noQuotes}</EmptyNote>}
    />
  );
}
