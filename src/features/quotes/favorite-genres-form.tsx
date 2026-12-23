"use client";

import { buttonClassName } from "@/components/ui/button-styles";
import {
  useActionState,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { BOOK_CATEGORIES, type BookCategory } from "@/lib/domain/types";
import { FieldError } from "@/features/auth/form-styles";
import { IDLE } from "@/features/auth/sign-in-model";
import {
  GENRE_MESSAGES,
  GENRES_ANCHOR,
  isGenreLocked,
  toggleGenre,
  type GenresState,
} from "@/features/quotes/favorite-genres-model";

interface FavoriteGenresFormProps {
  current: readonly BookCategory[];
  saveGenres: (
    previous: GenresState,
    formData: FormData,
  ) => Promise<GenresState>;
}

/** Hasta 3 géneros favoritos: casillas en un `fieldset`; vaciarlas es válido. */
export function FavoriteGenresForm({
  current,
  saveGenres,
}: FavoriteGenresFormProps) {
  const [state, action, saving] = useActionState(saveGenres, IDLE);
  const [selected, setSelected] = useState<ReadonlySet<BookCategory>>(
    () => new Set(current),
  );
  const statusRef = useRef<HTMLParagraphElement>(null);
  const fieldsetRef = useRef<HTMLFieldSetElement>(null);
  const hintId = useId();
  const errorId = useId();
  const error = state.status === "error" ? state.message : null;

  useLayoutEffect(() => {
    if (state.status === "saved") statusRef.current?.focus();
    if (state.status === "error") {
      fieldsetRef.current?.querySelector("input")?.focus();
    }
  }, [state]);

  return (
    <form
      id={GENRES_ANCHOR}
      action={action}
      className="flex scroll-mt-8 flex-col gap-3"
      noValidate
    >
      <fieldset
        ref={fieldsetRef}
        aria-describedby={error === null ? hintId : `${hintId} ${errorId}`}
        className="m-0 flex flex-col gap-2 border-0 p-0"
      >
        <legend className="mb-2 p-0 text-sm font-medium text-fg">
          {GENRE_MESSAGES.legend}
        </legend>
        <p id={hintId} className="text-sm text-fg-muted">
          {GENRE_MESSAGES.hint}
        </p>
        <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
          {BOOK_CATEGORIES.map((category) => {
            const locked = isGenreLocked(selected, category);
            return (
              <label
                key={category}
                className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] text-fg has-disabled:cursor-not-allowed has-disabled:text-fg-muted"
              >
                <input
                  type="checkbox"
                  name="categories"
                  value={category}
                  checked={selected.has(category)}
                  disabled={locked}
                  onChange={() =>
                    setSelected((value) => toggleGenre(value, category))
                  }
                  className="size-5 accent-fg"
                />
                {category}
              </label>
            );
          })}
        </div>
        <FieldError id={errorId} message={error} />
      </fieldset>
      {state.status === "saved" ? (
        <p
          ref={statusRef}
          role="status"
          tabIndex={-1}
          className="text-sm text-fg"
        >
          {GENRE_MESSAGES.saved}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={saving}
        className={buttonClassName("primary")}
      >
        {saving ? "Guardando…" : "Guardar géneros"}
      </button>
    </form>
  );
}
