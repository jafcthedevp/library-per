import { useId } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { COMING_SOON } from "@/features/comments/comment-model";
import type { CommentTone } from "@/features/comments/comment-item";

const toneStyles = {
  dark: {
    form: "px-[18px] pt-3 pb-4 border-zinc-800",
    input: "border-zinc-700 bg-night text-snow placeholder:text-zinc-400",
    button: "bg-snow text-night",
  },
  light: {
    form: "px-4 pt-3 pb-5 border-stone-200",
    input:
      "border-stone-300 bg-white text-zinc-900 placeholder:text-stone-500 text-[15px]",
    button: "bg-zinc-900 text-white",
  },
} as const satisfies Record<CommentTone, Record<string, string>>;

interface CommentComposerProps {
  tone: CommentTone;
}

/**
 * Caja para comentar. Deshabilitada hasta que exista el inicio de sesión (spec 0003):
 * publicar sin sesión no se guarda en ningún lado, así que no se finge.
 */
export function CommentComposer({ tone }: CommentComposerProps) {
  const inputId = useId();
  const styles = toneStyles[tone];

  return (
    <div className={cn("flex items-center gap-2 border-t", styles.form)}>
      <label htmlFor={inputId} className="sr-only">
        Escribe un comentario
      </label>
      <input
        id={inputId}
        type="text"
        disabled
        title={COMING_SOON}
        placeholder="Escribe un comentario…"
        className={cn(
          "h-11 min-w-0 flex-1 cursor-not-allowed rounded-full border px-4 text-sm",
          styles.input,
        )}
      />
      <button
        type="button"
        disabled
        title={COMING_SOON}
        aria-label="Enviar comentario"
        className={cn(
          "flex size-11 flex-none cursor-not-allowed items-center justify-center rounded-full border-0 opacity-60",
          styles.button,
        )}
      >
        <ArrowRightIcon />
      </button>
    </div>
  );
}
