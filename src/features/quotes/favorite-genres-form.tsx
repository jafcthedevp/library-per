"use client";

import {
  useActionState,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { BOOK_CATEGORIES, type BookCategory } from "@/lib/domain/types";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import { SubmitButton } from "@/components/ui/submit-button";
import { MAX_FAVORITE_CATEGORIES } from "@/lib/domain/for-you";
import { FieldError, FormNotice } from "@/features/auth/form-styles";
import { IDLE } from "@/features/auth/sign-in-model";
import {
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
  texts: Dictionary["account"]["profile"];
  savingLabel: string;
  categories: Dictionary["categories"];
}

/** Hasta 3 géneros favoritos: casillas en un `fieldset`; vaciarlas es válido. */
export function FavoriteGenresForm({
  current,
  saveGenres,
  texts,
  savingLabel,
  categories,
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
          {texts.genres}
        </legend>
        <p id={hintId} className="text-sm text-fg-muted">
          {fillText(texts.genresHint, { max: MAX_FAVORITE_CATEGORIES })}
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
                {categories[category]}
              </label>
            );
          })}
        </div>
        <FieldError id={errorId} message={error} />
      </fieldset>
      {state.status === "saved" ? (
        <FormNotice
          ref={statusRef}
          tone="success"
          message={texts.genresSaved}
        />
      ) : null}
      <SubmitButton
        label={texts.genresSubmit}
        pendingLabel={savingLabel}
        pending={saving}
      />
    </form>
  );
}
