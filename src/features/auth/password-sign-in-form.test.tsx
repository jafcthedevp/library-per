import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { AUTH_MESSAGES } from "@/lib/auth/auth-model";
import { PasswordSignInForm } from "@/features/auth/password-sign-in-form";
import type {
  ConfirmSignupState,
  PasswordSignInState,
  ResendCodeState,
} from "@/features/auth/sign-in-model";

// Las Server Actions son el límite del sistema: se simulan como funciones.
const signIn =
  vi.fn<
    (
      previous: PasswordSignInState,
      formData: FormData,
    ) => Promise<PasswordSignInState>
  >();
const confirmSignup =
  vi.fn<
    (
      previous: ConfirmSignupState,
      formData: FormData,
    ) => Promise<ConfirmSignupState>
  >();
const resendSignupCode =
  vi.fn<
    (previous: ResendCodeState, formData: FormData) => Promise<ResendCodeState>
  >();

function renderForm() {
  const user = userEvent.setup();
  render(
    <PasswordSignInForm
      texts={es.account}
      next="/quotes"
      signIn={signIn}
      confirmSignup={confirmSignup}
      resendSignupCode={resendSignupCode}
    />,
  );
  return user;
}

async function submit(
  user: ReturnType<typeof userEvent.setup>,
  identifier = "@ana_p",
  password = "secreta123",
) {
  await user.type(screen.getByLabelText("@usuario o correo"), identifier);
  await user.type(screen.getByLabelText("Contraseña"), password);
  await user.click(screen.getByRole("button", { name: "Entrar" }));
}

describe("Entrar con contraseña", () => {
  it("envía el @usuario o correo, la contraseña y la vuelta", async () => {
    signIn.mockResolvedValueOnce({ status: "idle" });
    const user = renderForm();
    await submit(user);

    const sent = signIn.mock.calls[0]?.[1];
    expect(sent?.get("identifier")).toBe("@ana_p");
    expect(sent?.get("password")).toBe("secreta123");
    expect(sent?.get("siguiente")).toBe("/quotes");
  });

  it("los campos permiten el autocompletado del gestor de contraseñas", () => {
    renderForm();
    expect(screen.getByLabelText("@usuario o correo")).toHaveAttribute(
      "autocomplete",
      "username",
    );
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute(
      "autocomplete",
      "current-password",
    );
  });

  it("credenciales incorrectas: mensaje general con el foco y lo escrito intacto", async () => {
    signIn.mockResolvedValueOnce({
      status: "error",
      message: AUTH_MESSAGES.invalidCredentials,
      field: null,
    });
    const user = renderForm();
    await submit(user);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(AUTH_MESSAGES.invalidCredentials);
    expect(alert).toHaveFocus();
    expect(screen.getByLabelText("@usuario o correo")).toHaveValue("@ana_p");
    expect(screen.getByLabelText("Contraseña")).toHaveValue("secreta123");
  });

  it("un error de un campo va junto a él y le da el foco", async () => {
    signIn.mockResolvedValueOnce({
      status: "error",
      message: AUTH_MESSAGES.missingPassword,
      field: "password",
    });
    const user = renderForm();
    await user.type(screen.getByLabelText("@usuario o correo"), "ana_p");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    const password = screen.getByLabelText("Contraseña");
    expect(
      await screen.findByText(AUTH_MESSAGES.missingPassword),
    ).toBeVisible();
    expect(password).toHaveFocus();
    expect(password).toHaveAttribute("aria-invalid", "true");
  });

  it("una cuenta sin confirmar pasa al código y confirma sin teléfono", async () => {
    signIn.mockResolvedValueOnce({
      status: "unconfirmed",
      email: "ana@correo.pe",
    });
    confirmSignup.mockResolvedValueOnce({ status: "idle" });
    const user = renderForm();
    await submit(user);

    expect(
      await screen.findByText(
        "Falta confirmar tu cuenta. Escribe el código para entrar.",
      ),
    ).toBeVisible();
    const code = screen.getByLabelText("Código de 6 dígitos");
    expect(code).toHaveFocus();
    await user.type(code, "123456");
    await user.click(
      screen.getByRole("button", { name: "Confirmar y entrar" }),
    );

    const sent = confirmSignup.mock.calls[0]?.[1];
    expect(sent?.get("email")).toBe("ana@correo.pe");
    expect(sent?.get("code")).toBe("123456");
    expect(sent?.get("phone")).toBe("");
    expect(sent?.get("siguiente")).toBe("/quotes");
  });

  it("'Volver' regresa al formulario con lo escrito", async () => {
    signIn.mockResolvedValueOnce({
      status: "unconfirmed",
      email: "ana@correo.pe",
    });
    const user = renderForm();
    await submit(user);
    await user.click(await screen.findByRole("button", { name: "Volver" }));

    expect(screen.getByLabelText("@usuario o correo")).toHaveValue("@ana_p");
  });
});
