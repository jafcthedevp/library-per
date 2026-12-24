import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { SignInLink } from "@/features/auth/sign-in-link";
import { UserMenu } from "@/features/auth/user-menu";

vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
}));

let pathname = "/libros/mi-libro";
beforeEach(() => {
  pathname = "/libros/mi-libro";
});

const signOut = vi.fn<(formData: FormData) => Promise<void>>();

function renderMenu(isAuthor = false, username: string | null = "ana_p") {
  render(
    <>
      <UserMenu
        texts={es.accountMenu}
        displayName="Ana Pérez"
        initials="AP"
        isAuthor={isAuthor}
        username={username}
        signOut={signOut}
      />
      <a href="#fuera">Fuera</a>
    </>,
  );
  return screen.getByRole("button", { name: "Cuenta de Ana Pérez" });
}

describe("Menú de usuario", () => {
  it("empieza cerrado y se abre con el teclado", async () => {
    const user = userEvent.setup();
    const trigger = renderMenu();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "Cambiar nombre" })).toBeNull();

    trigger.focus();
    await user.keyboard("{Enter}");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Ana Pérez")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Cambiar nombre" }),
    ).toHaveAttribute(
      "href",
      "/es/cuenta/nombre?siguiente=%2Flibros%2Fmi-libro",
    );
  });

  it("una cuenta sin @usuario ve Completa tu cuenta", async () => {
    const user = userEvent.setup();
    await user.click(renderMenu(false, null));
    expect(
      screen.getByRole("link", { name: "Completa tu cuenta" }),
    ).toHaveAttribute(
      "href",
      "/es/cuenta/completar?siguiente=%2Flibros%2Fmi-libro",
    );
    expect(screen.queryByRole("link", { name: "Tu perfil" })).toBeNull();
  });

  it("enlaza el perfil propio", async () => {
    const user = userEvent.setup();
    await user.click(renderMenu());
    expect(screen.getByRole("link", { name: "Tu perfil" })).toHaveAttribute(
      "href",
      "/es/@ana_p",
    );
  });

  it("muestra el @usuario y enlaza la contraseña y el teléfono", async () => {
    const user = userEvent.setup();
    await user.click(renderMenu());
    expect(screen.getByText("@ana_p")).toBeVisible();
    expect(screen.getByRole("link", { name: "Contraseña" })).toHaveAttribute(
      "href",
      "/es/cuenta/contrasena?siguiente=%2Flibros%2Fmi-libro",
    );
    expect(screen.getByRole("link", { name: "Teléfono" })).toHaveAttribute(
      "href",
      "/es/cuenta/telefono",
    );
  });

  it("una cuenta completa no ve Completa tu cuenta", async () => {
    const user = userEvent.setup();
    await user.click(renderMenu());
    expect(
      screen.queryByRole("link", { name: "Completa tu cuenta" }),
    ).toBeNull();
  });

  it("Escape lo cierra y devuelve el foco al botón", async () => {
    const user = userEvent.setup();
    const trigger = renderMenu();
    await user.click(trigger);
    await user.tab();
    expect(screen.getByRole("link", { name: "Tu perfil" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });

  it("se cierra al hacer clic fuera o al salir con Tab", async () => {
    const user = userEvent.setup();
    const trigger = renderMenu();
    await user.click(trigger);
    await user.click(document.body);
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);
    await user.tab(); // Tu perfil
    await user.tab(); // Cambiar nombre
    await user.tab(); // Contraseña
    await user.tab(); // Teléfono
    await user.tab(); // Salir
    await user.tab(); // Fuera
    expect(screen.getByRole("link", { name: "Fuera" })).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("solo el autor ve el Estudio", async () => {
    const user = userEvent.setup();
    await user.click(renderMenu(true));
    expect(screen.getByRole("link", { name: "Estudio" })).toHaveAttribute(
      "href",
      "/es/estudio",
    );
  });

  it("un lector no ve el Estudio", async () => {
    const user = userEvent.setup();
    await user.click(renderMenu(false));
    expect(screen.queryByRole("link", { name: "Estudio" })).toBeNull();
  });

  it("Salir envía la página actual para volver a ella", async () => {
    signOut.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    await user.click(renderMenu());
    await user.click(screen.getByRole("button", { name: "Salir" }));
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(signOut.mock.calls[0]?.[0].get("siguiente")).toBe(
      "/libros/mi-libro",
    );
  });
});

describe("Enlace Entrar", () => {
  it("en un perfil vuelve a la dirección pública, no a la interna", () => {
    pathname = "/perfil/beto";
    render(<SignInLink label={es.accountMenu.signIn} />);
    expect(screen.getByRole("link", { name: "Entrar" })).toHaveAttribute(
      "href",
      "/es/entrar?siguiente=%2F%40beto",
    );
  });

  it("lleva a /entrar con la página actual como vuelta", () => {
    render(<SignInLink label={es.accountMenu.signIn} />);
    expect(screen.getByRole("link", { name: "Entrar" })).toHaveAttribute(
      "href",
      "/es/entrar?siguiente=%2Flibros%2Fmi-libro",
    );
  });
});
