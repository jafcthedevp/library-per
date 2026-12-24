import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { AUTH_MESSAGES } from "@/lib/auth/auth-model";
import { PhoneForm } from "@/features/auth/phone-form";
import type { PhoneState } from "@/features/auth/sign-in-model";

const savePhone =
  vi.fn<(previous: PhoneState, formData: FormData) => Promise<PhoneState>>();

function renderForm(currentPhone: string | null) {
  const user = userEvent.setup();
  render(
    <PhoneForm
      texts={es.account}
      currentPhone={currentPhone}
      savePhone={savePhone}
    />,
  );
  return user;
}

describe("Teléfono", () => {
  it("muestra el teléfono guardado y envía el nuevo", async () => {
    savePhone.mockResolvedValueOnce({ status: "saved", phone: "+51911111111" });
    const user = renderForm("+51987654321");
    const field = screen.getByLabelText("Teléfono");
    expect(field).toHaveValue("+51987654321");

    await user.clear(field);
    await user.type(field, "911111111");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(savePhone.mock.calls[0]?.[1].get("phone")).toBe("911111111");
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(es.account.phone.saved);
    expect(status).toHaveFocus();
  });

  it("vacío lo quita y lo dice", async () => {
    savePhone.mockResolvedValueOnce({ status: "saved", phone: null });
    const user = renderForm("+51987654321");
    await user.clear(screen.getByLabelText("Teléfono"));
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      es.account.phone.removed,
    );
  });

  it("un número mal escrito va junto al campo con el foco", async () => {
    savePhone.mockResolvedValueOnce({
      status: "error",
      message: AUTH_MESSAGES.invalidPhone,
    });
    const user = renderForm(null);
    const field = screen.getByLabelText("Teléfono");
    await user.type(field, "123");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      AUTH_MESSAGES.invalidPhone,
    );
    expect(field).toHaveFocus();
    expect(field).toHaveValue("123");
  });
});
