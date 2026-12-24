import type { Metadata } from "next";
import { buttonClassName } from "@/components/ui/button-styles";
import { Link } from "@/components/ui/link";
import { Suspense, type ReactNode } from "react";

import { getFollowingFeed } from "@/lib/data/viewer-state";
import { cn } from "@/lib/cn";
import { getDictionary } from "@/lib/i18n/dictionary";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { routes } from "@/lib/routes";
import { FeedHeader, FeedTabLink } from "@/features/quotes/feed-tabs";
import { loadFollowingQuotes } from "@/features/quotes/quote-actions";
import { readerQuotesFor } from "@/features/quotes/quote-likes-props";
import {
  QuoteCardsLoading,
  quoteColumns,
} from "@/features/quotes/quotes-loading";
import { ReaderQuoteList } from "@/features/quotes/reader-quote-list";
import { FOLLOWING_MESSAGES } from "@/features/quotes/reader-quote-model";

export const metadata: Metadata = { title: "Quotes de quienes sigues" };

const TITLE_ID = "siguiendo-titulo";

/** La pestaña Siguiendo del feed: necesita la sesión y no se guarda en caché. */
export default async function FollowingQuotesPage() {
  const { quotes: texts } = await getDictionary(await getPageLanguage());
  return (
    <div className="mx-auto w-full max-w-[600px] lg:max-w-[1100px]">
      <FeedHeader texts={texts}>
        <FeedTabLink href={routes.quotes()} label={texts.forYou} />
        <FeedTabLink
          href={routes.quotesFollowing()}
          label={texts.following}
          current
        />
      </FeedHeader>
      <main className="@container px-4 pt-4 pb-16 lg:px-0">
        <h1
          id={TITLE_ID}
          tabIndex={-1}
          className="mb-5 font-display text-[24px] lg:text-[32px]"
        >
          {texts.followingTitle}
        </h1>
        <Suspense fallback={<QuoteCardsLoading />}>
          <FollowingQuotes />
        </Suspense>
      </main>
    </div>
  );
}

function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="leading-relaxed text-fg-soft">{children}</p>;
}

async function FollowingQuotes() {
  const feed = await getFollowingFeed();
  if (feed.kind === "anonymous") {
    return (
      <>
        <EmptyNote>{FOLLOWING_MESSAGES.anonymous}</EmptyNote>
        <Link
          href={routes.signIn(routes.quotesFollowing())}
          className={cn(buttonClassName("primary"), "mt-5")}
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
      listClassName={quoteColumns}
      empty={<EmptyNote>{FOLLOWING_MESSAGES.noQuotes}</EmptyNote>}
    />
  );
}
