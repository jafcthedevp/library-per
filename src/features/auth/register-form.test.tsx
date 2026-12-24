import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { AUTH_MESSAGES } from "@/lib/auth/auth-model";
import { RegisterForm } from "@/features/auth/register-form";
import type {
  ConfirmSignupState,
  RegisterState,
  ResendCodeState,
} from "@/features/auth/sign-in-model";

// Las Server Actions son el límite del sistema: se simulan como funciones.
const register =
  vi.fn<
    (previous: RegisterState, formData: FormData) => Promise<RegisterState>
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
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(
    <RegisterForm
      texts={es.account}
      next="/quotes"
      register={register}
      confirmSignup={confirmSignup}
      resendSignupCode={resendSignupCode}
    />,
  );
  return user;
}

async function fillDetails(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("@usuario"), "ana_p");
  await user.type(screen.getByLabelText("Correo"), "ana@correo.pe");
  await user.type(screen.getByLabelText("Nombre público"), "Ana Pérez");
  await user.type(screen.getByLabelText("Contraseña"), "secreta123");
  await user.type(screen.getByLabelText("Teléfono (opcional)"), "987654321");
}

async function submitDetails(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Crear cuenta" }));
}

describe("Registro", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    register.mockResolvedValue({
      status: "sent",
      email: "ana@correo.pe",
      phone: "+51987654321",
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("envía todos los datos y la ruta de vuelta, y pasa al código con el foco", async () => {
    const user = renderForm();
    await fillDetails(user);
    await submitDetails(user);

    const code = await screen.findByLabelText("Código de 6 dígitos");
    expect(code).toHaveFocus();
    const sent = register.mock.calls[0]?.[1];
    expect(sent?.get("username")).toBe("ana_p");
    expect(sent?.get("email")).toBe("ana@correo.pe");
    expect(sent?.get("displayName")).toBe("Ana Pérez");
    expect(sent?.get("password")).toBe("secreta123");
    expect(sent?.get("phone")).toBe("987654321");
    expect(sent?.get("siguiente")).toBe("/quotes");
    expect(screen.getByText("ana@correo.pe")).toBeInTheDocument();
  });

  it("cada campo tiene su autocompletado y las reglas están asociadas", () => {
    renderForm();
    expect(screen.getByLabelText("@usuario")).toHaveAttribute(
      "autocomplete",
      "username",
    );
    expect(screen.getByLabelText("Teléfono (opcional)")).toHaveAttribute(
      "autocomplete",
      "tel",
    );
    const password = screen.getByLabelText("Contraseña");
    expect(password).toHaveAttribute("type", "password");
    expect(password).toHaveAttribute("autocomplete", "new-password");
    expect(password).toHaveAccessibleDescription(
      "Al menos 8 caracteres, con una letra y un número.",
    );
  });

  it("'Mostrar' alterna la contraseña sin mover el foco", async () => {
    const user = renderForm();
    const password = screen.getByLabelText("Contraseña");
    const toggle = screen.getByRole("button", { name: "Mostrar contraseña" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(password).toHaveAttribute("type", "text");
    expect(toggle).toHaveFocus();
  });

  it("muestra cada error junto a su campo, enfoca el primero y conserva lo escrito", async () => {
    register.mockResolvedValueOnce({
      status: "error",
      message: null,
      fieldErrors: {
        username: AUTH_MESSAGES.usernameTaken,
        password: AUTH_MESSAGES.weakPassword,
      },
    });
    const user = renderForm();
    await fillDetails(user);
    await submitDetails(user);

    const username = screen.getByLabelText("@usuario");
    expect(await screen.findByText(AUTH_MESSAGES.usernameTaken)).toBeVisible();
    expect(username).toHaveFocus();
    expect(username).toHaveAttribute("aria-invalid", "true");
    expect(username).toHaveAccessibleDescription(
      `De 3 a 30: letras minúsculas, números o _. Es público. ${AUTH_MESSAGES.usernameTaken}`,
    );
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByLabelText("Correo")).toHaveAttribute(
      "aria-invalid",
      "false",
    );
    expect(username).toHaveValue("ana_p");
    expect(screen.getByLabelText("Contraseña")).toHaveValue("secreta123");
  });

  it("un error general se anuncia y recibe el foco", async () => {
    register.mockResolvedValueOnce({
      status: "error",
      message: AUTH_MESSAGES.rateLimited,
      fieldErrors: {},
    });
    const user = renderForm();
    await fillDetails(user);
    await submitDetails(user);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(AUTH_MESSAGES.rateLimited);
    expect(alert).toHaveFocus();
  });

  it("confirma con el código, el teléfono normalizado y la ruta de vuelta", async () => {
    confirmSignup.mockResolvedValueOnce({ status: "idle" });
    const user = renderForm();
    await fillDetails(user);
    await submitDetails(user);
    await user.type(
      await screen.findByLabelText("Código de 6 dígitos"),
      "123456",
    );
    await user.click(screen.getByRole("button", { name: "Confirmar cuenta" }));

    const sent = confirmSignup.mock.calls[0]?.[1];
    expect(sent?.get("code")).toBe("123456");
    expect(sent?.get("email")).toBe("ana@correo.pe");
    expect(sent?.get("phone")).toBe("+51987654321");
    expect(sent?.get("siguiente")).toBe("/quotes");
  });

  it("un código incorrecto se muestra y el foco vuelve al campo", async () => {
    confirmSignup.mockResolvedValueOnce({
      status: "error",
      message: AUTH_MESSAGES.invalidCode,
    });
    const user = renderForm();
    await fillDetails(user);
    await submitDetails(user);
    const code = await screen.findByLabelText("Código de 6 dígitos");
    await user.type(code, "000000");
    await user.click(screen.getByRole("button", { name: "Confirmar cuenta" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      AUTH_MESSAGES.invalidCode,
    );
    expect(code).toHaveFocus();
  });

  it("reenvía el código al correo después de la espera", async () => {
    resendSignupCode.mockResolvedValueOnce({ status: "sent" });
    const user = renderForm();
    await fillDetails(user);
    await submitDetails(user);
    await screen.findByLabelText("Código de 6 dígitos");
    expect(
      screen.getByRole("button", { name: "Reenviar código (1:00)" }),
    ).toHaveAttribute("aria-disabled", "true");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    await user.click(screen.getByRole("button", { name: "Reenviar código" }));

    expect(resendSignupCode.mock.calls[0]?.[1].get("email")).toBe(
      "ana@correo.pe",
    );
    const waiting = await screen.findByRole("button", {
      name: "Reenviar código (1:00)",
    });
    expect(waiting).toHaveAttribute("aria-disabled", "true");
    expect(waiting).toHaveFocus();

    await user.click(waiting);
    expect(resendSignupCode).toHaveBeenCalledTimes(1);
  });

  it("'Corregir mis datos' vuelve al formulario con todo escrito", async () => {
    const user = renderForm();
    await fillDetails(user);
    await submitDetails(user);
    await screen.findByLabelText("Código de 6 dígitos");
    await user.click(
      screen.getByRole("button", { name: "Corregir mis datos" }),
    );

    expect(screen.getByLabelText("@usuario")).toHaveValue("ana_p");
    expect(screen.getByLabelText("Contraseña")).toHaveValue("secreta123");
    expect(screen.getByLabelText("Teléfono (opcional)")).toHaveValue(
      "987654321",
    );
  });

  it("si el teléfono no se guardó lo dice y deja seguir", async () => {
    confirmSignup.mockResolvedValueOnce({
      status: "phoneFailed",
      next: "/quotes",
    });
    const user = renderForm();
    await fillDetails(user);
    await submitDetails(user);
    await user.type(
      await screen.findByLabelText("Código de 6 dígitos"),
      "123456",
    );
    await user.click(screen.getByRole("button", { name: "Confirmar cuenta" }));

    const notice = await screen.findByRole("status");
    expect(notice).toHaveTextContent(es.account.register.phoneFailed);
    expect(notice).toHaveFocus();
    expect(screen.getByRole("link", { name: "Continuar" })).toHaveAttribute(
      "href",
      "/es/quotes",
    );
  });
});
