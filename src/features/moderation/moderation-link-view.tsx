import { Link } from "@/components/ui/link";

import { routes } from "@/lib/routes";
import { moderationLinkText } from "@/features/moderation/moderation-model";

/** El enlace a la cola; `count` es `null` mientras llega o si no se pudo contar. */
export function ModerationLinkView({ count }: { count: number | null }) {
  const { text, label } = moderationLinkText(count);
  return (
    <Link
      href={routes.studioModeration()}
      aria-label={label}
      className="flex min-h-11 items-center rounded-[10px] px-3 text-sm text-ink underline-offset-2 hover:underline"
    >
      {text}
    </Link>
  );
}
