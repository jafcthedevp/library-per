"use client";

import { Link } from "@/components/ui/link";
import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from "react";

import { cn } from "@/lib/cn";
import { OWN_CATEGORIES } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { COVER_PALETTE } from "@/features/studio/cover-palette";
import {
  IDLE_NEW_BOOK,
  NEW_BOOK_FIELDS,
  NEW_BOOK_LIMITS,
  firstInvalidField,
  readNewBookInput,
  validateNewBook,
  type NewBookErrors,
  type NewBookField,
  type NewBookState,
} from "@/features/studio/new-book-model";

/** Resumen cuando fallan campos: el detalle va junto a cada uno. */
export const FIELD_ERRORS_SUMMARY = "Revisa los campos marcados.";

const inputStyles =
  "w-full rounded-[10px] border bg-white px-3 text-[15px] text-ink placeholder:text-ink-muted";

/**
 * Formulario de "Nuevo libro" (spec 0004). Valida en el navegador para avisar antes de
 * enviar, con las mismas reglas que la Server Action, que vuelve a validar todo. Los
 * errores van junto a cada campo y el foco pasa al primero que falla.
 */
export function NewBookForm({
  action,
}: {
  action: (previous: NewBookState, formData: FormData) => Promise<NewBookState>;
}) {
  const [state, formAction, pending] = useActionState(action, IDLE_NEW_BOOK);
  const [clientErrors, setClientErrors] = useState<NewBookErrors | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const hookRef = useRef<HTMLInputElement>(null);
  const synopsisRef = useRef<HTMLTextAreaElement>(null);
  const categoryRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);
  const id = useId();

  const errors: NewBookErrors =
    clientErrors ?? (state.status === "error" ? state.errors : {});
  const serverMessage =
    clientErrors === null && state.status === "error" ? state.message : null;
  const alert =
    serverMessage ??
    (firstInvalidField(errors) === null ? null : FIELD_ERRORS_SUMMARY);

  // Tras cada intento fallido, el foco va al primer campo con error o, si el error no es
  // de un campo, al aviso.
  useEffect(() => {
    const shown =
      clientErrors ?? (state.status === "error" ? state.errors : null);
    if (shown === null) return;
    const refs = {
      title: titleRef,
      hook: hookRef,
      synopsis: synopsisRef,
      category: categoryRef,
      cover: coverRef,
    } satisfies Record<NewBookField, RefObject<HTMLElement | null>>;
    const field = firstInvalidField(shown);
    (field === null ? alertRef : refs[field]).current?.focus();
  }, [state, clientErrors]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const result = validateNewBook(
      readNewBookInput(new FormData(event.currentTarget)),
    );
    if (result.ok) {
      setClientErrors(null);
      return;
    }
    event.preventDefault();
    setClientErrors(result.errors);
  }

  const errorId = (field: NewBookField) => `${id}-${field}-error`;
  const hintId = (field: NewBookField) => `${id}-${field}-hint`;
  const describedBy = (field: NewBookField, hint: boolean) =>
    [hint ? hintId(field) : null, errors[field] ? errorId(field) : null]
      .filter((value) => value !== null)
      .join(" ") || undefined;
  const { values } = state;

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-6"
    >
      {alert !== null && (
        <p
          ref={alertRef}
          role="alert"
          tabIndex={-1}
          className="rounded-[10px] bg-rose-wash px-4 py-3 text-sm text-rose-ink-deep"
        >
          {alert}
        </p>
      )}

      <Field
        label="Título"
        htmlFor={`${id}-title`}
        hint={`Hasta ${NEW_BOOK_LIMITS.title} caracteres. La dirección del libro se forma con el título y no cambia después.`}
        hintId={hintId("title")}
        error={errors.title}
        errorId={errorId("title")}
      >
        <input
          ref={titleRef}
          id={`${id}-title`}
          name={NEW_BOOK_FIELDS.title}
          type="text"
          defaultValue={values.title}
          autoComplete="off"
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={describedBy("title", true)}
          className={cn(inputStyles, "h-11", fieldBorder(errors.title))}
        />
      </Field>

      <Field
        label="Gancho"
        htmlFor={`${id}-hook`}
        hint="Una frase para la galería."
        hintId={hintId("hook")}
        error={errors.hook}
        errorId={errorId("hook")}
      >
        <input
          ref={hookRef}
          id={`${id}-hook`}
          name={NEW_BOOK_FIELDS.hook}
          type="text"
          defaultValue={values.hook}
          autoComplete="off"
          aria-invalid={errors.hook ? true : undefined}
          aria-describedby={describedBy("hook", true)}
          className={cn(inputStyles, "h-11", fieldBorder(errors.hook))}
        />
      </Field>

      <Field
        label="Sinopsis"
        htmlFor={`${id}-synopsis`}
        hint={`Hasta ${NEW_BOOK_LIMITS.synopsis} caracteres.`}
        hintId={hintId("synopsis")}
        error={errors.synopsis}
        errorId={errorId("synopsis")}
      >
        <textarea
          ref={synopsisRef}
          id={`${id}-synopsis`}
          name={NEW_BOOK_FIELDS.synopsis}
          rows={6}
          defaultValue={values.synopsis}
          aria-invalid={errors.synopsis ? true : undefined}
          aria-describedby={describedBy("synopsis", true)}
          className={cn(inputStyles, "py-2.5", fieldBorder(errors.synopsis))}
        />
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">Categoría</legend>
        <FieldError id={errorId("category")} error={errors.category} />
        <div className="flex flex-wrap gap-2">
          {OWN_CATEGORIES.map((category, index) => (
            <label
              key={category}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-sand-border bg-white px-3.5 text-sm"
            >
              <input
                ref={index === 0 ? categoryRef : undefined}
                type="radio"
                name={NEW_BOOK_FIELDS.category}
                value={category}
                defaultChecked={values.category === category}
                aria-describedby={describedBy("category", false)}
                className="size-5 accent-ink"
              />
              {category}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">Color de portada</legend>
        <FieldError id={errorId("cover")} error={errors.cover} />
        <div className="flex flex-wrap gap-2">
          {COVER_PALETTE.map((cover, index) => (
            <label
              key={cover.id}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-sand-border bg-white px-3.5 text-sm"
            >
              <input
                ref={index === 0 ? coverRef : undefined}
                type="radio"
                name={NEW_BOOK_FIELDS.cover}
                value={cover.id}
                defaultChecked={values.cover === cover.id}
                aria-describedby={describedBy("cover", false)}
                className="size-5 accent-ink"
              />
              <span
                aria-hidden="true"
                className="size-6 rounded-full"
                style={{ backgroundColor: cover.color }}
              />
              {cover.name}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="submit"
          disabled={pending}
          className="min-h-11 rounded-[10px] border-0 bg-ink px-[18px] text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-70"
        >
          {pending ? "Creando…" : "Crear libro"}
        </button>
        <Link
          href={routes.studio()}
          className="flex min-h-11 items-center rounded-[10px] border border-sand-border px-4 text-sm text-ink no-underline"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}

function fieldBorder(error: string | undefined): string {
  return error ? "border-rose-ink-deep" : "border-sand-border";
}

function Field({
  label,
  htmlFor,
  hint,
  hintId,
  error,
  errorId,
  children,
}: {
  label: string;
  htmlFor: string;
  hint: string;
  hintId: string;
  error: string | undefined;
  errorId: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      <p id={hintId} className="text-[13px] text-ink-muted">
        {hint}
      </p>
      <FieldError id={errorId} error={error} />
    </div>
  );
}

function FieldError({ id, error }: { id: string; error: string | undefined }) {
  if (!error) return null;
  return (
    <p id={id} className="text-[13px] font-medium text-rose-ink-deep">
      {error}
    </p>
  );
}
