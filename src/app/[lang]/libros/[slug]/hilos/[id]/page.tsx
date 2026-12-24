import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { BackLink } from "@/components/ui/back-link";
import { getBookBySlug, getComments, getThread } from "@/lib/data/catalog";
import { PLACEHOLDER_SEGMENT } from "@/lib/data/placeholder-params";
import type { CommentTarget } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { communityFor } from "@/features/comments/community-props";
import { ThreadLoading } from "@/features/comments/thread-loading";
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
    <div className="min-h-screen bg-canvas text-fg">
      <SiteHeader />

      <main className="mx-auto w-full max-w-[760px] px-4 pt-2 pb-12 sm:px-8">
        <div className="mb-2 min-h-11">
          <Suspense fallback={null}>
            <BackToBook params={params} />
          </Suspense>
        </div>
        <div className="rounded-[28px] bg-surface px-5 py-7 text-fg sm:px-8 lg:rounded-[40px] lg:px-12 lg:py-10">
          <p className="mb-3 text-xs tracking-[0.1em] text-fg-muted uppercase">
            Hilo
          </p>
          <Suspense fallback={<ThreadLoading />}>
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
    <BackLink
      href={routes.book(loaded.book.slug)}
      label={`Volver a ${loaded.book.title}`}
    />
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
