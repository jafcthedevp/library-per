import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { ThemeSelect } from "@/features/theme/theme-select";
import { ThemeSync } from "@/features/theme/theme-sync";

let deviceIsLight = false;
let deviceListeners: (() => void)[] = [];

beforeEach(() => {
  deviceIsLight = false;
  deviceListeners = [];
  vi.stubGlobal("matchMedia", () => ({
    matches: deviceIsLight,
    addEventListener: (_type: string, listener: () => void) =>
      deviceListeners.push(listener),
    removeEventListener: () => undefined,
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

function renderSelect() {
  render(
    <>
      <ThemeSync />
      <ThemeSelect texts={es.theme} />
    </>,
  );
  return screen.getByRole("combobox", { name: "Tema" });
}

describe("Selector de tema", () => {
  it("empieza en Oscuro y ofrece las tres opciones", () => {
    expect(renderSelect()).toHaveDisplayValue("Oscuro");
    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["Oscuro", "Claro", "Sistema"]);
  });

  it("Claro cambia la página y se recuerda", async () => {
    const select = renderSelect();
    await userEvent.selectOptions(select, "Claro");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(localStorage.getItem("tema")).toBe("light");
    expect(select).toHaveDisplayValue("Claro");
  });

  it("Sistema sigue al dispositivo sin recargar; Oscuro no", async () => {
    const select = renderSelect();
    const changeDevice = (light: boolean) =>
      act(() => {
        deviceIsLight = light;
        for (const listener of deviceListeners) listener();
      });

    await userEvent.selectOptions(select, "Sistema");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    changeDevice(true);
    expect(document.documentElement).toHaveAttribute("data-theme", "light");

    await userEvent.selectOptions(select, "Oscuro");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  });
});
