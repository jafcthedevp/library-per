import { Link } from "@/components/ui/link";

import { CloseIcon } from "@/components/ui/icons";
import { routes } from "@/lib/routes";
import {
  GENRE_MESSAGES,
  GENRES_ANCHOR,
} from "@/features/quotes/favorite-genres-model";

/** Invitación de Para ti a quien aún no le dio ninguna señal: lleva a sus géneros. */
export function GenreInvite({ onClose }: { onClose: () => void }) {
  return (
    <aside
      aria-label="Afinar Para ti"
      className="mt-[72px] mr-4 ml-4 flex items-center gap-2 rounded-2xl bg-black/30 py-1 pl-4"
    >
      <Link
        href={`${routes.accountProfile()}#${GENRES_ANCHOR}`}
        className="flex min-h-11 flex-1 items-center text-[15px] text-snow underline underline-offset-4"
      >
        {GENRE_MESSAGES.invite}
      </Link>
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar la invitación"
        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-snow-soft"
      >
        <CloseIcon size={18} />
      </button>
    </aside>
  );
}
