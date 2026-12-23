import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { LoadingText } from "@/components/ui/loading-text";
import { getBookBySlug, getComments, getThread } from "@/lib/data/catalog";
import { PLACEHOLDER_SEGMENT } from "@/lib/data/placeholder-params";
import type { CommentTarget } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { SITE_NAME } from "@/lib/site";
import { HeaderAccount } from "@/features/auth/header-account";
import { communityFor } from "@/features/comments/community-props";
import { ThreadView } from "@/features/comments/thread-view";

type ThreadPageProps = PageProps<"/[lang]/libros/[slug]/hilos/[id]">;

/**
 * Los hilos los abren los lectores después del build: solo se declara el parámetro de
 * relleno (no supera la validación y responde 404). El resto se genera al pedirlo.
 */
export async function generateStaticParams() {
  return [{ slug: PLACEHOLDER_SEGMENT, id: PLACEHOLDER_SEGMENT }];
}

async function loadThread(params: ThreadPageProps["params"]) {
  const { slug, id } = await params;
  const [book, thread] = await Promise.all([
    getBookBySlug(slug),
    getThread(slug, id),
  ]);
  return book && thread ? { book, thread } : null;
}

export async function generateMetadata({
  params,
}: ThreadPageProps): Promise<Metadata> {
  const loaded = await loadThread(params);
  return loaded
    ? { title: `${loaded.thread.topic} · ${loaded.book.title}` }
    : {};
}

export default function ThreadPage({ params }: ThreadPageProps) {
  return (
    <div className="min-h-screen bg-night text-snow">
      <header className="mx-auto flex w-full max-w-[1320px] items-center justify-between gap-4 px-8 py-5">
        <Suspense fallback={<span className="min-h-11" />}>
          <BackToBook params={params} />
        </Suspense>
        <span className="font-serif text-[26px] font-semibold">
          {SITE_NAME}
        </span>
        <HeaderAccount />
      </header>

      <main className="mx-auto w-full max-w-[760px] px-4 pt-2 pb-12 sm:px-8">
        <div className="rounded-[20px] bg-stone-50 px-5 py-7 text-zinc-900 sm:px-8">
          <p className="mb-3 text-xs tracking-[0.1em] text-stone-600 uppercase">
            Hilo
          </p>
          <Suspense fallback={<LoadingText className="text-stone-600" />}>
            <ThreadDetails params={params} />
          </Suspense>
        </div>
      </main>
    </div>
  );
}

/** Si el hilo no existe, `ThreadDetails` responde con la página 404. */
async function BackToBook({ params }: Pick<ThreadPageProps, "params">) {
  const loaded = await loadThread(params);
  if (!loaded) return null;
  return (
    <Link
      href={routes.book(loaded.book.slug)}
      className="flex min-h-11 items-center gap-1.5 text-sm text-zinc-300 no-underline hover:text-white"
    >
      <ChevronLeftIcon />
      Volver a {loaded.book.title}
    </Link>
  );
}

async function ThreadDetails({ params }: Pick<ThreadPageProps, "params">) {
  const loaded = await loadThread(params);
  if (!loaded) notFound();

  const { book, thread } = loaded;
  const target: CommentTarget = {
    kind: "thread",
    bookSlug: book.slug,
    threadId: thread.id,
  };
  return (
    <ThreadView
      thread={thread}
      comments={await getComments(target)}
      community={communityFor(target)}
    />
  );
}
