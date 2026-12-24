import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { AUTH_MESSAGES } from "@/lib/auth/auth-model";
import { BioForm } from "@/features/profile/bio-form";
import {
  PROFILE_MESSAGES,
  type BioState,
  type UsernameState,
} from "@/features/profile/profile-model";
import { UsernameForm } from "@/features/profile/username-form";

const saveBio =
  vi.fn<(previous: BioState, formData: FormData) => Promise<BioState>>();
const saveUsername =
  vi.fn<
    (previous: UsernameState, formData: FormData) => Promise<UsernameState>
  >();

beforeEach(() => {
  saveBio.mockReset();
  saveUsername.mockReset();
});

describe("Biografía", () => {
  it("muestra la guardada, cuenta los caracteres y envía la nueva", async () => {
    saveBio.mockResolvedValueOnce({ status: "saved" });
    const user = userEvent.setup();
    render(<BioForm texts={es.account} currentBio="Leo." saveBio={saveBio} />);
    const field = screen.getByRole("textbox", { name: "Biografía" });
    expect(field).toHaveValue("Leo.");
    expect(field).toHaveAccessibleDescription("4/160 caracteres");

    await user.clear(field);
    await user.type(field, "Leo de noche");
    expect(field).toHaveAccessibleDescription("12/160 caracteres");
    await user.click(screen.getByRole("button", { name: "Guardar biografía" }));

    expect(saveBio.mock.lastCall?.[1].get("bio")).toBe("Leo de noche");
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Biografía guardada.");
    expect(status).toHaveFocus();
  });

  it("un error va junto al campo, con el foco y sin perder el texto", async () => {
    saveBio.mockResolvedValueOnce({
      status: "error",
      message: PROFILE_MESSAGES.bioTooManyLinks,
    });
    const user = userEvent.setup();
    render(<BioForm texts={es.account} currentBio={null} saveBio={saveBio} />);
    const field = screen.getByRole("textbox", { name: "Biografía" });
    await user.type(field, "Hola");
    await user.click(screen.getByRole("button", { name: "Guardar biografía" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      PROFILE_MESSAGES.bioTooManyLinks,
    );
    expect(field).toHaveFocus();
    expect(field).toHaveValue("Hola");
    expect(field).toHaveAttribute("aria-invalid", "true");
  });
});

describe("Cambiar el @usuario", () => {
  it("avisa antes de guardar y confirma el nombre nuevo", async () => {
    saveUsername.mockResolvedValueOnce({ status: "saved", username: "lu_r" });
    const user = userEvent.setup();
    render(
      <UsernameForm
        texts={es.account}
        currentUsername="lucia"
        availableAt={null}
        saveUsername={saveUsername}
      />,
    );
    const field = screen.getByRole("textbox", { name: "@usuario" });
    expect(field).toHaveValue("lucia");
    expect(field).toHaveAccessibleDescription(
      /los enlaces a @lucia dejarán de funcionar/u,
    );

    await user.clear(field);
    await user.type(field, "lu_r");
    await user.click(screen.getByRole("button", { name: "Cambiar @usuario" }));

    expect(saveUsername.mock.lastCall?.[1].get("username")).toBe("lu_r");
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Tu @usuario ahora es @lu_r.");
    expect(status).toHaveFocus();
  });

  it("un nombre ocupado va junto al campo", async () => {
    saveUsername.mockResolvedValueOnce({
      status: "error",
      message: AUTH_MESSAGES.usernameTaken,
    });
    const user = userEvent.setup();
    render(
      <UsernameForm
        texts={es.account}
        currentUsername="lucia"
        availableAt={null}
        saveUsername={saveUsername}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Cambiar @usuario" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      AUTH_MESSAGES.usernameTaken,
    );
    expect(screen.getByRole("textbox", { name: "@usuario" })).toHaveFocus();
  });

  it("antes de los 30 días está deshabilitado y dice desde cuándo", () => {
    render(
      <UsernameForm
        texts={es.account}
        currentUsername="lucia"
        availableAt="2026-12-31T15:00:00.000Z"
        saveUsername={saveUsername}
      />,
    );
    const field = screen.getByRole("textbox", { name: "@usuario" });
    expect(field).toBeDisabled();
    expect(field).toHaveAccessibleDescription(
      "Podrás cambiarlo el 31 dic. 2026.",
    );
    expect(screen.queryByRole("button")).toBeNull();
  });
});
