import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { AUTH_MESSAGES } from "@/lib/auth/auth-model";
import { PasswordForm } from "@/features/auth/password-form";
import type { PasswordState } from "@/features/auth/sign-in-model";

const updatePassword =
  vi.fn<
    (previous: PasswordState, formData: FormData) => Promise<PasswordState>
  >();

function renderForm() {
  const user = userEvent.setup();
  render(
    <PasswordForm
      texts={es.account}
      next="/quotes"
      updatePassword={updatePassword}
    />,
  );
  return user;
}

describe("Contraseña nueva", () => {
  it("envía la contraseña y, al guardarse, lo dice con el foco y deja seguir", async () => {
    updatePassword.mockResolvedValueOnce({ status: "saved" });
    const user = renderForm();
    const field = screen.getByLabelText("Contraseña nueva");
    expect(field).toHaveAttribute("autocomplete", "new-password");
    await user.type(field, "nueva1234");
    await user.click(
      screen.getByRole("button", { name: "Guardar contraseña" }),
    );

    expect(updatePassword.mock.calls[0]?.[1].get("password")).toBe("nueva1234");
    expect(updatePassword.mock.calls[0]?.[1].get("siguiente")).toBe("/quotes");
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(es.account.password.saved);
    expect(status).toHaveFocus();
    expect(screen.getByRole("link", { name: "Continuar" })).toHaveAttribute(
      "href",
      "/es/quotes",
    );
  });

  it("un error va junto al campo, con el foco y lo escrito", async () => {
    updatePassword.mockResolvedValueOnce({
      status: "error",
      message: AUTH_MESSAGES.samePassword,
    });
    const user = renderForm();
    const field = screen.getByLabelText("Contraseña nueva");
    await user.type(field, "vieja1234");
    await user.click(
      screen.getByRole("button", { name: "Guardar contraseña" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      AUTH_MESSAGES.samePassword,
    );
    expect(field).toHaveFocus();
    expect(field).toHaveValue("vieja1234");
    expect(field).toHaveAttribute("aria-invalid", "true");
  });
});
