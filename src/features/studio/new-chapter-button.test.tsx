import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { NewChapterButton } from "@/features/studio/new-chapter-button";
import type { NewChapterState } from "@/features/studio/studio-model";
import { deferred } from "@/test/deferred";

const createChapter =
  vi.fn<
    (previous: NewChapterState, formData: FormData) => Promise<NewChapterState>
  >();

describe("Nuevo capítulo", () => {
  it("envía el libro y se deshabilita mientras crea el capítulo", async () => {
    const pending = deferred<NewChapterState>();
    createChapter.mockReturnValueOnce(pending.promise);
    const user = userEvent.setup();
    render(<NewChapterButton bookSlug="mi-libro" action={createChapter} />);

    await user.click(screen.getByRole("button", { name: "+ Nuevo capítulo" }));

    expect(createChapter.mock.calls[0]?.[1].get("bookSlug")).toBe("mi-libro");
    expect(
      screen.getByRole("button", { name: "Creando capítulo…" }),
    ).toBeDisabled();
    pending.resolve({ status: "idle" });
    expect(
      await screen.findByRole("button", { name: "+ Nuevo capítulo" }),
    ).toBeEnabled();
  });

  it("muestra el error si no se pudo crear", async () => {
    createChapter.mockResolvedValueOnce({
      status: "error",
      message: "No pudimos crear el capítulo. Inténtalo de nuevo.",
    });
    const user = userEvent.setup();
    render(<NewChapterButton bookSlug="mi-libro" action={createChapter} />);

    await user.click(screen.getByRole("button", { name: "+ Nuevo capítulo" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No pudimos crear el capítulo. Inténtalo de nuevo.",
    );
  });
});
