import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { DisplayNameForm } from "@/features/auth/display-name-form";
import type { DisplayNameState } from "@/features/auth/sign-in-model";

const saveDisplayName =
  vi.fn<
    (
      previous: DisplayNameState,
      formData: FormData,
    ) => Promise<DisplayNameState>
  >();

describe("Nombre público", () => {
  it("la primera vez el campo está vacío y explica para qué sirve", () => {
    render(
      <DisplayNameForm
        texts={es.account}
        currentName=""
        next="/"
        saveDisplayName={saveDisplayName}
      />,
    );
    const input = screen.getByLabelText("Nombre público");
    expect(input).toHaveValue("");
    expect(input).toHaveAccessibleDescription(
      "Así aparecerás en los comentarios. Hasta 40 caracteres.",
    );
  });

  it("envía el nombre y la ruta de vuelta", async () => {
    saveDisplayName.mockResolvedValueOnce({ status: "idle" });
    const user = userEvent.setup();
    render(
      <DisplayNameForm
        texts={es.account}
        currentName="Ana"
        next="/quotes"
        saveDisplayName={saveDisplayName}
      />,
    );
    const input = screen.getByLabelText("Nombre público");
    expect(input).toHaveValue("Ana");
    await user.clear(input);
    await user.type(input, "Ana Pérez");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    const data = saveDisplayName.mock.calls[0]?.[1];
    expect(data?.get("displayName")).toBe("Ana Pérez");
    expect(data?.get("siguiente")).toBe("/quotes");
  });

  it("muestra el error, conserva lo escrito y enfoca el campo", async () => {
    saveDisplayName.mockResolvedValueOnce({
      status: "error",
      message: "Escribe un nombre.",
      value: "   ",
    });
    const user = userEvent.setup();
    render(
      <DisplayNameForm
        texts={es.account}
        currentName=""
        next="/"
        saveDisplayName={saveDisplayName}
      />,
    );
    await user.type(screen.getByLabelText("Nombre público"), "   ");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Escribe un nombre.",
    );
    const input = screen.getByLabelText("Nombre público");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveValue("   ");
    expect(input).toHaveFocus();
  });
});
