import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { AUTH_MESSAGES } from "@/lib/auth/auth-model";
import { CompleteAccountForm } from "@/features/auth/complete-account-form";
import type { CompleteAccountState } from "@/features/auth/sign-in-model";

// La Server Action es el límite del sistema: se simula como función.
const completeAccount =
  vi.fn<
    (
      previous: CompleteAccountState,
      formData: FormData,
    ) => Promise<CompleteAccountState>
  >();

function renderForm(needsName: boolean) {
  const user = userEvent.setup();
  render(
    <CompleteAccountForm
      texts={es.account}
      next="/quotes"
      needsName={needsName}
      completeAccount={completeAccount}
    />,
  );
  return user;
}

describe("Completa tu cuenta", () => {
  it("con el nombre ya elegido solo pide el @usuario y lo envía con la vuelta", async () => {
    completeAccount.mockResolvedValueOnce({ status: "idle" });
    const user = renderForm(false);
    expect(screen.queryByLabelText("Nombre público")).toBeNull();

    await user.type(screen.getByLabelText("@usuario"), "ana_p");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    const sent = completeAccount.mock.calls[0]?.[1];
    expect(sent?.get("username")).toBe("ana_p");
    expect(sent?.get("siguiente")).toBe("/quotes");
  });

  it("sin nombre elegido pide también el nombre", () => {
    renderForm(true);
    expect(screen.getByLabelText("Nombre público")).toBeInTheDocument();
  });

  it("un @usuario ocupado se muestra junto al campo, con el foco y lo escrito", async () => {
    completeAccount.mockResolvedValueOnce({
      status: "error",
      message: null,
      fieldErrors: { username: AUTH_MESSAGES.usernameTaken },
    });
    const user = renderForm(true);
    await user.type(screen.getByLabelText("@usuario"), "ana_p");
    await user.type(screen.getByLabelText("Nombre público"), "Ana");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    const username = screen.getByLabelText("@usuario");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      AUTH_MESSAGES.usernameTaken,
    );
    expect(username).toHaveFocus();
    expect(username).toHaveAttribute("aria-invalid", "true");
    expect(username).toHaveValue("ana_p");
    expect(screen.getByLabelText("Nombre público")).toHaveValue("Ana");
  });

  it("un error del nombre enfoca el nombre", async () => {
    completeAccount.mockResolvedValueOnce({
      status: "error",
      message: null,
      fieldErrors: { displayName: "Escribe un nombre." },
    });
    const user = renderForm(true);
    await user.type(screen.getByLabelText("@usuario"), "ana_p");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Escribe un nombre.")).toBeVisible();
    expect(screen.getByLabelText("Nombre público")).toHaveFocus();
  });

  it("un error general se anuncia y recibe el foco", async () => {
    completeAccount.mockResolvedValueOnce({
      status: "error",
      message: AUTH_MESSAGES.unknown,
      fieldErrors: {},
    });
    const user = renderForm(false);
    await user.type(screen.getByLabelText("@usuario"), "ana_p");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(AUTH_MESSAGES.unknown);
    expect(alert).toHaveFocus();
  });
});
