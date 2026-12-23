import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { useSessionFlag } from "@/components/ui/use-session-flag";

function Banner({
  flagKey,
  label = "Cerrar",
}: {
  flagKey: string;
  label?: string;
}) {
  const [closed, close] = useSessionFlag(flagKey, true);
  if (closed) return <p>Cerrado</p>;
  return (
    <button type="button" onClick={close}>
      {label}
    </button>
  );
}

afterEach(() => window.sessionStorage.clear());

describe("useSessionFlag", () => {
  it("sin marca, muestra lo que se puede cerrar", () => {
    render(<Banner flagKey="aviso" />);
    expect(screen.getByRole("button", { name: "Cerrar" })).toBeInTheDocument();
  });

  it("al marcarla la guarda y avisa a los demás componentes", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Banner flagKey="aviso" label="Cerrar A" />
        <Banner flagKey="aviso" label="Cerrar B" />
      </>,
    );

    await user.click(screen.getByRole("button", { name: "Cerrar A" }));

    expect(screen.getAllByText("Cerrado")).toHaveLength(2);
    expect(window.sessionStorage.getItem("aviso")).toBe("1");
  });

  it("una marca guardada se respeta al montar", () => {
    window.sessionStorage.setItem("aviso", "1");
    render(<Banner flagKey="aviso" />);
    expect(screen.getByText("Cerrado")).toBeInTheDocument();
  });

  it("cada clave es independiente", async () => {
    window.sessionStorage.setItem("otro", "1");
    render(<Banner flagKey="aviso" />);
    await act(async () => {});
    expect(screen.getByRole("button", { name: "Cerrar" })).toBeInTheDocument();
  });
});
