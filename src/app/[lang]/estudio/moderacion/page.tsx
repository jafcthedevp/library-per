import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { Suspense } from "react";

import { LoadingText } from "@/components/ui/loading-text";
import { getModerationQueue } from "@/lib/data/moderation";
import { routes } from "@/lib/routes";
import { moderateItem } from "@/features/moderation/moderation-actions";
import { MODERATION_MESSAGES } from "@/features/moderation/moderation-model";
import {
  MODERATION_TITLE_ID,
  ModerationQueueView,
} from "@/features/moderation/moderation-queue";
import { StudioHeader } from "@/features/studio/studio-header";

export const metadata: Metadata = {
  title: "Moderación · Estudio",
  robots: { index: false, follow: false },
};

/**
 * Cola de moderación (docs/specs/0009-cola-de-moderacion.md): lo ocultado por reportes
 * y lo reportado, con volver a mostrar, descartar reportes y borrar. Solo llega aquí el
 * autor (proxy.ts y el layout); la vista de la base, además, solo le devuelve filas a él.
 */
export default function ModerationPage() {
  return (
    <div className="flex min-h-screen flex-col bg-paper-studio font-sans text-ink">
      <StudioHeader>
        <Link
          href={routes.studio()}
          className="flex min-h-11 items-center rounded-[10px] border border-sand-border px-4 text-sm text-ink no-underline"
        >
          Volver al Estudio
        </Link>
      </StudioHeader>
      <main className="flex flex-1 justify-center px-4 pt-10 pb-16 sm:px-6">
        <div className="flex w-full max-w-[880px] flex-col gap-6">
          <h1
            id={MODERATION_TITLE_ID}
            tabIndex={-1}
            className="font-serif text-[30px] leading-tight font-normal"
          >
            {MODERATION_MESSAGES.title}
          </h1>
          <Suspense fallback={<LoadingText className="text-ink-muted" />}>
            <PendingItems />
          </Suspense>
        </div>
      </main>
    </div>
  );
}

async function PendingItems() {
  const queue = await getModerationQueue();
  return <ModerationQueueView queue={queue} moderate={moderateItem} />;
}
