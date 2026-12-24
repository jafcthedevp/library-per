import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import type { BookCategory } from "@/lib/domain/types";
import { FavoriteGenresForm } from "@/features/quotes/favorite-genres-form";
import type { GenresState } from "@/features/quotes/favorite-genres-model";

type SaveGenres = (
  previous: GenresState,
  formData: FormData,
) => Promise<GenresState>;

function renderForm(
  current: readonly BookCategory[],
  saveGenres: SaveGenres = vi.fn<SaveGenres>(async () => ({
    status: "saved",
  })),
) {
  render(
    <FavoriteGenresForm
      texts={es.account.profile}
      savingLabel={es.account.saving}
      categories={es.categories}
      current={current}
      saveGenres={saveGenres}
    />,
  );
}

const box = (name: string) => screen.getByRole("checkbox", { name });
const save = () => screen.getByRole("button", { name: "Guardar géneros" });

describe("Géneros favoritos", () => {
  it("es un grupo con su ayuda y marca los guardados", () => {
    renderForm(["Poesía"]);
    const group = screen.getByRole("group", { name: "Géneros favoritos" });
    expect(group).toHaveAccessibleDescription(/Hasta 3/u);
    expect(box("Poesía")).toBeChecked();
    expect(box("Romance")).not.toBeChecked();
    expect(screen.getAllByRole("checkbox")).toHaveLength(6);
  });

  it("al marcar 3 deshabilita las demás, y al desmarcar vuelven", async () => {
    const user = userEvent.setup();
    renderForm(["Poesía", "Romance"]);

    await user.click(box("Crónica"));

    expect(box("Narrativa")).toBeDisabled();
    expect(box("Historias")).toBeDisabled();
    expect(box("Poesía")).toBeEnabled();

    await user.click(box("Poesía"));
    expect(box("Narrativa")).toBeEnabled();
  });

  it("guarda lo marcado y lo confirma con el foco en el aviso", async () => {
    const user = userEvent.setup();
    const saveGenres = vi.fn<SaveGenres>(async () => ({ status: "saved" }));
    renderForm([], saveGenres);

    await user.click(box("Romance"));
    await user.click(box("Poesía"));
    await user.click(save());

    const formData = saveGenres.mock.calls[0]?.[1];
    expect(formData?.getAll("categories")).toEqual(["Romance", "Poesía"]);
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Géneros guardados.");
    expect(status).toHaveFocus();
  });

  it("vaciarlas también se guarda", async () => {
    const user = userEvent.setup();
    const saveGenres = vi.fn<SaveGenres>(async () => ({ status: "saved" }));
    renderForm(["Poesía"], saveGenres);

    await user.click(box("Poesía"));
    await user.click(save());

    expect(saveGenres.mock.calls[0]?.[1].getAll("categories")).toEqual([]);
  });

  it("si falla lo explica junto al grupo", async () => {
    const user = userEvent.setup();
    renderForm(
      [],
      vi.fn<SaveGenres>(async () => ({
        status: "error",
        message: "Tu sesión terminó. Entra de nuevo.",
      })),
    );

    await user.click(save());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Tu sesión terminó",
    );
    expect(
      screen.getByRole("group", { name: "Géneros favoritos" }),
    ).toHaveAccessibleDescription(/Tu sesión terminó/u);
    expect(box("Romance")).toHaveFocus();
  });
});
