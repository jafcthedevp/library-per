import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SubmitButton } from "@/components/ui/submit-button";

function renderForm(pending: boolean) {
  const send = vi.fn();
  render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <input aria-label="Nombre" />
      <SubmitButton
        label="Guardar"
        pendingLabel="Guardando…"
        pending={pending}
      />
    </form>,
  );
  return send;
}

describe("Botón de enviar", () => {
  it("envía el formulario", async () => {
    const user = userEvent.setup();
    const send = renderForm(false);
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("mientras se envía lo dice, conserva el foco y no envía otra vez", async () => {
    const user = userEvent.setup();
    const send = renderForm(true);
    const button = screen.getByRole("button", { name: "Guardando…" });
    await user.click(button);
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute("aria-disabled", "true");

    await user.type(screen.getByRole("textbox"), "Ana{Enter}");
    expect(send).not.toHaveBeenCalled();
  });
});
