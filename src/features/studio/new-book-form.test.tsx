import { render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  FIELD_ERRORS_SUMMARY,
  NewBookForm,
} from "@/features/studio/new-book-form";
import type {
  NewBookInput,
  NewBookState,
} from "@/features/studio/new-book-model";

const createBook =
  vi.fn<
    (previous: NewBookState, formData: FormData) => Promise<NewBookState>
  >();

beforeEach(() => {
  createBook.mockReset();
});

async function fillValidBook(user: UserEvent): Promise<void> {
  await user.type(screen.getByLabelText("Título"), "Cartas de Barranco");
  await user.type(screen.getByLabelText("Gancho"), "Un amor a mano.");
  await user.type(screen.getByLabelText("Sinopsis"), "Dos vecinos.");
  await user.click(screen.getByRole("radio", { name: "Romance" }));
}

const filled: NewBookInput = {
  title: "Cartas de Barranco",
  hook: "Un amor a mano.",
  synopsis: "Dos vecinos.",
  category: "Romance",
  cover: "vino",
};

describe("Nuevo libro", () => {
  it("muestra cada campo con su etiqueta y el primer color elegido", () => {
    render(<NewBookForm action={createBook} />);

    expect(screen.getByLabelText("Título")).toHaveAccessibleDescription(
      "Hasta 120 caracteres. La dirección del libro se forma con el título y no cambia después.",
    );
    expect(screen.getByLabelText("Gancho")).toBeInTheDocument();
    expect(screen.getByLabelText("Sinopsis")).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Categoría" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Vino" })).toBeChecked();
    expect(screen.getAllByRole("radio", { checked: false })).toHaveLength(
      3 + 5,
    );
    expect(screen.getByRole("link", { name: "Cancelar" })).toHaveAttribute(
      "href",
      "/es/estudio",
    );
  });

  it("avisa antes de enviar: no llama a la acción y enfoca el primer campo con error", async () => {
    const user = userEvent.setup();
    render(<NewBookForm action={createBook} />);

    await user.click(screen.getByRole("button", { name: "Crear libro" }));

    expect(createBook).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(FIELD_ERRORS_SUMMARY);
    const title = screen.getByLabelText("Título");
    expect(title).toHaveFocus();
    expect(title).toHaveAttribute("aria-invalid", "true");
    expect(title).toHaveAccessibleDescription(
      expect.stringContaining("Escribe el título del libro."),
    );
    expect(screen.getByText("Elige una categoría.")).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Romance" }),
    ).toHaveAccessibleDescription("Elige una categoría.");
  });

  it("con todo válido envía los campos a la acción", async () => {
    createBook.mockResolvedValueOnce({ status: "idle", values: filled });
    const user = userEvent.setup();
    render(<NewBookForm action={createBook} />);

    await fillValidBook(user);
    await user.click(screen.getByRole("radio", { name: "Ciruela" }));
    await user.click(screen.getByRole("button", { name: "Crear libro" }));

    const data = createBook.mock.calls[0]?.[1];
    expect(data?.get("title")).toBe("Cartas de Barranco");
    expect(data?.get("hook")).toBe("Un amor a mano.");
    expect(data?.get("synopsis")).toBe("Dos vecinos.");
    expect(data?.get("category")).toBe("Romance");
    expect(data?.get("cover")).toBe("ciruela");
  });

  it("un error de la base se muestra en el aviso, con el foco, y conserva lo escrito", async () => {
    createBook.mockResolvedValueOnce({
      status: "error",
      values: filled,
      errors: {},
      message: "No puedes hacer esto.",
    });
    const user = userEvent.setup();
    render(<NewBookForm action={createBook} />);

    await fillValidBook(user);
    await user.click(screen.getByRole("button", { name: "Crear libro" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("No puedes hacer esto.");
    expect(alert).toHaveFocus();
    expect(screen.getByLabelText("Título")).toHaveValue("Cartas de Barranco");
    expect(screen.getByRole("radio", { name: "Romance" })).toBeChecked();
  });

  it("los errores de campo que devuelve el servidor enfocan el primero", async () => {
    createBook.mockResolvedValueOnce({
      status: "error",
      values: filled,
      errors: { hook: "El gancho admite 200 caracteres (tienes 201)." },
      message: null,
    });
    const user = userEvent.setup();
    render(<NewBookForm action={createBook} />);

    await fillValidBook(user);
    await user.click(screen.getByRole("button", { name: "Crear libro" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      FIELD_ERRORS_SUMMARY,
    );
    expect(screen.getByLabelText("Gancho")).toHaveFocus();
    expect(
      screen.getByText("El gancho admite 200 caracteres (tienes 201)."),
    ).toBeInTheDocument();
  });
});
