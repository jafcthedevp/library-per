import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { EmailCodeForm } from "@/features/auth/email-code-form";
import type {
  RequestCodeState,
  VerifyCodeState,
} from "@/features/auth/sign-in-model";

// Las Server Actions son el límite del sistema: se simulan como funciones.
const requestCode =
  vi.fn<
    (
      previous: RequestCodeState,
      formData: FormData,
    ) => Promise<RequestCodeState>
  >();
const verifyCode =
  vi.fn<
    (previous: VerifyCodeState, formData: FormData) => Promise<VerifyCodeState>
  >();

function renderForm() {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(
    <EmailCodeForm
      texts={es.account}
      next="/libros/mi-libro"
      requestCode={requestCode}
      verifyCode={verifyCode}
      codeSubmitLabel="Entrar"
      codePendingLabel="Entrando…"
    />,
  );
  return user;
}

async function sendCode(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Correo"), "ana@correo.pe");
  await user.click(screen.getByRole("button", { name: "Enviarme un código" }));
  return screen.findByLabelText("Código de 6 dígitos");
}

describe("Entrar con un código", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    requestCode.mockImplementation(async (_previous, formData) => ({
      status: "sent",
      email: String(formData.get("email")),
    }));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("pide el código y pasa al segundo paso con el foco en el código", async () => {
    const user = renderForm();
    const codeInput = await sendCode(user);

    expect(requestCode).toHaveBeenCalledTimes(1);
    expect(requestCode.mock.calls[0]?.[1].get("email")).toBe("ana@correo.pe");
    expect(screen.getByText("ana@correo.pe")).toBeInTheDocument();
    expect(codeInput).toHaveFocus();
    expect(codeInput).toHaveAttribute("autocomplete", "one-time-code");
    expect(codeInput).toHaveAttribute("inputmode", "numeric");
  });

  it("muestra el error del correo junto al campo y le da el foco", async () => {
    requestCode.mockResolvedValueOnce({
      status: "error",
      message: "Revisa el correo: falta algo.",
      email: "ana@",
    });
    const user = renderForm();
    await user.type(screen.getByLabelText("Correo"), "ana@");
    await user.click(
      screen.getByRole("button", { name: "Enviarme un código" }),
    );

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Revisa el correo: falta algo.");
    const email = screen.getByLabelText("Correo");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAccessibleDescription("Revisa el correo: falta algo.");
    expect(email).toHaveValue("ana@");
    expect(email).toHaveFocus();
  });

  it("envía el código con el correo y la ruta de vuelta", async () => {
    verifyCode.mockResolvedValueOnce({ status: "idle" });
    const user = renderForm();
    const codeInput = await sendCode(user);
    await user.type(codeInput, "123456");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(verifyCode).toHaveBeenCalledTimes(1);
    const data = verifyCode.mock.calls[0]?.[1];
    expect(data?.get("code")).toBe("123456");
    expect(data?.get("email")).toBe("ana@correo.pe");
    expect(data?.get("siguiente")).toBe("/libros/mi-libro");
  });

  it("muestra el error del código y vuelve a enfocarlo", async () => {
    verifyCode.mockResolvedValueOnce({
      status: "error",
      message: "El código no es válido o ya venció. Pide uno nuevo.",
    });
    const user = renderForm();
    const codeInput = await sendCode(user);
    await user.type(codeInput, "000000");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "El código no es válido o ya venció. Pide uno nuevo.",
    );
    const input = screen.getByLabelText("Código de 6 dígitos");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveFocus();
  });

  it("bloquea el reenvío 60 s con la cuenta atrás y lo anuncia al terminar", async () => {
    const user = renderForm();
    await sendCode(user);

    const resend = screen.getByRole("button", {
      name: "Reenviar código (1:00)",
    });
    expect(resend).toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByText("Ya puedes pedir otro código.")).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(18_000);
    });
    expect(
      screen.getByRole("button", { name: "Reenviar código (0:42)" }),
    ).toHaveAttribute("aria-disabled", "true");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(42_000);
    });
    const ready = screen.getByRole("button", { name: "Reenviar código" });
    expect(ready).toHaveAttribute("aria-disabled", "false");
    expect(
      screen.getByText("Ya puedes pedir otro código."),
    ).toBeInTheDocument();

    await user.click(ready);
    expect(requestCode).toHaveBeenCalledTimes(2);
    expect(requestCode.mock.calls[1]?.[1].get("email")).toBe("ana@correo.pe");
    expect(
      await screen.findByRole("button", { name: "Reenviar código (1:00)" }),
    ).toHaveAttribute("aria-disabled", "true");
  });

  it("un error al reenviar se muestra sin salir del paso del código", async () => {
    const user = renderForm();
    await sendCode(user);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    requestCode.mockResolvedValueOnce({
      status: "error",
      message:
        "Ya enviamos varios códigos. Espera un momento antes de pedir otro.",
      email: "ana@correo.pe",
    });
    await user.click(screen.getByRole("button", { name: "Reenviar código" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ya enviamos varios códigos.",
    );
    expect(screen.getByLabelText("Código de 6 dígitos")).toBeInTheDocument();
  });

  it("'Usar otro correo' vuelve al primer paso con el correo escrito", async () => {
    const user = renderForm();
    await sendCode(user);
    await user.click(screen.getByRole("button", { name: "Usar otro correo" }));

    const email = screen.getByLabelText("Correo");
    expect(email).toHaveValue("ana@correo.pe");
    expect(email).toHaveFocus();
    expect(screen.queryByLabelText("Código de 6 dígitos")).toBeNull();
  });
});
