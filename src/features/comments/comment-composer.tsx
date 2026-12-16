"use client";

import { useId, useState, type FormEvent, type Ref } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import {
  COMMENT_MAX_LENGTH,
  validateCommentBody,
} from "@/features/comments/comment-model";
import type { CommentTone } from "@/features/comments/comment-item";

const toneStyles = {
  dark: {
    form: "px-[18px] pt-3 pb-4 border-zinc-800",
    input: "border-zinc-700 bg-night text-snow placeholder:text-zinc-400",
    button: "bg-snow text-night",
    error: "text-rose",
  },
  light: {
    form: "px-4 pt-3 pb-5 border-stone-200",
    input:
      "border-stone-300 bg-white text-zinc-900 placeholder:text-stone-500 text-[15px]",
    button: "bg-zinc-900 text-white",
    error: "text-rose-ink",
  },
} as const satisfies Record<CommentTone, Record<string, string>>;

interface CommentComposerProps {
  tone: CommentTone;
  onSubmit: (body: string) => void;
  inputRef?: Ref<HTMLInputElement>;
}

export function CommentComposer({
  tone,
  onSubmit,
  inputRef,
}: CommentComposerProps) {
  const inputId = useId();
  const errorId = useId();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const styles = toneStyles[tone];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateCommentBody(value);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSubmit(result.body);
    setValue("");
    setError(null);
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={cn("flex flex-col gap-1.5 border-t", styles.form)}
    >
      <div className="flex items-center gap-2">
        <label htmlFor={inputId} className="sr-only">
          Escribe un comentario
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          value={value}
          maxLength={COMMENT_MAX_LENGTH}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Escribe un comentario…"
          aria-invalid={error !== null}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            "h-11 min-w-0 flex-1 rounded-full border px-4 text-sm",
            styles.input,
          )}
        />
        <button
          type="submit"
          aria-label="Enviar comentario"
          className={cn(
            "flex size-11 flex-none cursor-pointer items-center justify-center rounded-full border-0",
            styles.button,
          )}
        >
          <ArrowRightIcon />
        </button>
      </div>
      {error && (
        <p
          id={errorId}
          role="alert"
          className={cn("px-4 text-xs", styles.error)}
        >
          {error}
        </p>
      )}
    </form>
  );
}
