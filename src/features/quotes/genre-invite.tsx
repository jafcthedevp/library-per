import { Link } from "@/components/ui/link";

import { CloseIcon } from "@/components/ui/icons";
import { MAX_FAVORITE_CATEGORIES } from "@/lib/domain/for-you";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import { routes } from "@/lib/routes";
import { GENRES_ANCHOR } from "@/features/quotes/favorite-genres-model";

/** Invitación de Para ti a quien aún no le dio ninguna señal: lleva a sus géneros. */
export function GenreInvite({
  texts,
  onClose,
}: {
  texts: Pick<Dictionary["quotes"], "invite" | "inviteLabel" | "inviteClose">;
  onClose: () => void;
}) {
  return (
    <aside
      data-theme="dark"
      aria-label={texts.inviteLabel}
      className="mt-[72px] mr-4 ml-4 flex items-center gap-2 rounded-2xl bg-black/30 py-1 pl-4 lg:mx-auto lg:mt-1 lg:mb-4 lg:w-fit lg:rounded-full lg:bg-surface lg:pl-6"
    >
      <Link
        href={`${routes.accountProfile()}#${GENRES_ANCHOR}`}
        className="flex min-h-11 flex-1 items-center text-[15px] text-fg underline underline-offset-4"
      >
        {fillText(texts.invite, { max: MAX_FAVORITE_CATEGORIES })}
      </Link>
      <button
        type="button"
        onClick={onClose}
        aria-label={texts.inviteClose}
        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-fg"
      >
        <CloseIcon size={18} />
      </button>
    </aside>
  );
}
