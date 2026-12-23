import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, ViewTransition } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { BackLink } from "@/components/ui/back-link";
import { getDictionary } from "@/lib/i18n/dictionary";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { ChapterList } from "@/features/book/chapter-list";
import {
  BookLoading,
  CommunityLoading,
  bookColumns,
} from "@/features/book/book-loading";
import { BookHero } from "@/features/book/book-hero";
import { CommunityPanel } from "@/features/book/community-panel";
import { reactionsFor } from "@/features/book/reaction-props";
import {
  getAllBooks,
  getBookBySlug,
  getComments,
  getReactionCounts,
  getThreads,
} from "@/lib/data/catalog";
import {
  PLACEHOLDER_SEGMENT,
  withPlaceholder,
} from "@/lib/data/placeholder-params";
import type { CommentTarget } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { communityFor } from "@/features/comments/community-props";

type BookPageProps = PageProps<"/[lang]/libros/[slug]">;

export async function generateStaticParams() {
  const books = await getAllBooks();
  return withPlaceholder(
    books.map((book) => ({ slug: book.slug })),
    { slug: PLACEHOLDER_SEGMENT },
  );
}

export async function generateMetadata({
  params,
}: BookPageProps): Promise<Metadata> {
  const { slug } = await params;
  const book = await getBookBySlug(slug);
  return book ? { title: book.title, description: book.synopsis } : {};
}

export default async function BookPage({ params }: BookPageProps) {
  const { book } = await getDictionary(await getPageLanguage());
  return (
    <div className="min-h-screen bg-canvas text-fg">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1320px] px-4 pb-16 sm:px-8">
        <div className="mb-2">
          <BackLink href={routes.gallery()} label={book.back} />
        </div>
        <Suspense fallback={<BookLoading />}>
          <BookDetails params={params} />
        </Suspense>
      </main>
    </div>
  );
}

async function BookDetails({ params }: Pick<BookPageProps, "params">) {
  const { slug } = await params;
  const book = await getBookBySlug(slug);
  if (!book) notFound();

  const language = await getPageLanguage();
  const texts = await getDictionary(language);
  return (
    <>
      <BookHero book={book} language={language} texts={texts} />
      <div className={bookColumns}>
        <ChapterList book={book} texts={texts.book} />
        <Suspense
          fallback={
            <ViewTransition exit="reveal" default="none">
              <CommunityLoading />
            </ViewTransition>
          }
        >
          <ViewTransition enter="reveal" default="none">
            <BookCommunity bookSlug={book.slug} />
          </ViewTransition>
        </Suspense>
      </div>
    </>
  );
}

async function BookCommunity({ bookSlug }: { bookSlug: string }) {
  const target: CommentTarget = { kind: "book", bookSlug };
  const [comments, threads, reactionCounts] = await Promise.all([
    getComments(target),
    getThreads(bookSlug),
    getReactionCounts(bookSlug),
  ]);
  return (
    <CommunityPanel
      bookSlug={bookSlug}
      comments={comments}
      threads={threads}
      reactionCounts={reactionCounts}
      community={communityFor(target)}
      reactions={reactionsFor({ kind: "book", bookSlug })}
    />
  );
}
