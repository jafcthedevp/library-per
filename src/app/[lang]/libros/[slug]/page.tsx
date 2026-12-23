import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { BackLink } from "@/components/ui/back-link";
import { LoadingText } from "@/components/ui/loading-text";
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

export default function BookPage({ params }: BookPageProps) {
  return (
    <div className="min-h-screen bg-canvas text-fg">
      <SiteHeader />

      <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-8">
        <BackLink href={routes.gallery()} label="Volver a la galería" />
      </div>
      <main className="mx-auto flex w-full max-w-[1320px] flex-wrap items-stretch gap-7 px-8 pt-2 pb-12">
        <Suspense fallback={<LoadingText className="text-fg-muted" />}>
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

  const target: CommentTarget = { kind: "book", bookSlug: book.slug };
  const [comments, threads, reactionCounts] = await Promise.all([
    getComments(target),
    getThreads(book.slug),
    getReactionCounts(book.slug),
  ]);

  return (
    <>
      <BookHero book={book} />
      <CommunityPanel
        bookSlug={book.slug}
        comments={comments}
        threads={threads}
        reactionCounts={reactionCounts}
        community={communityFor(target)}
        reactions={reactionsFor({ kind: "book", bookSlug: book.slug })}
      />
    </>
  );
}
