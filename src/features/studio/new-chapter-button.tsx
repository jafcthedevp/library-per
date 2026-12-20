"use client";

import { useActionState } from "react";

import {
  IDLE_NEW_CHAPTER,
  NEW_CHAPTER_FIELDS,
  type NewChapterState,
} from "@/features/studio/studio-model";

/** "+ Nuevo capítulo": crea un borrador al final del libro y lo abre (spec 0004). */
export function NewChapterButton({
  bookSlug,
  action,
}: {
  bookSlug: string;
  action: (
    previous: NewChapterState,
    formData: FormData,
  ) => Promise<NewChapterState>;
}) {
  const [state, formAction, pending] = useActionState(action, IDLE_NEW_CHAPTER);
  return (
    <form action={formAction} className="mt-1.5">
      <input
        type="hidden"
        name={NEW_CHAPTER_FIELDS.bookSlug}
        value={bookSlug}
      />
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 w-full rounded-[10px] border border-dashed border-stone-400 bg-transparent text-sm font-medium text-ink disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "Creando capítulo…" : "+ Nuevo capítulo"}
      </button>
      {state.status === "error" && (
        <p role="alert" className="mt-1.5 text-[13px] text-rose-ink-deep">
          {state.message}
        </p>
      )}
    </form>
  );
}
