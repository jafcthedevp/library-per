import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { publicProfile } from "@/test/builders";
import { ProfileHeader } from "@/features/profile/profile-header";

describe("Cabecera del perfil", () => {
  it("muestra nombre, @usuario, biografía y los conteos enlazados", () => {
    render(
      <ProfileHeader
        texts={es.profile}
        language="es"
        profile={publicProfile("a", {
          username: "lucia",
          displayName: "Lucía",
          bio: "Leo de noche.",
          followerCount: 120,
          followingCount: 1,
        })}
        action={<button type="button">Acción</button>}
      />,
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Lucía" }),
    ).toBeInTheDocument();
    expect(screen.getByText("@lucia")).toBeInTheDocument();
    expect(screen.getByText("Leo de noche.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "120 seguidores" }),
    ).toHaveAttribute("href", "/es/@lucia/seguidores");
    expect(screen.getByRole("link", { name: "1 seguido" })).toHaveAttribute(
      "href",
      "/es/@lucia/siguiendo",
    );
    expect(screen.getByRole("button", { name: "Acción" })).toBeInTheDocument();
    expect(screen.queryByText("Autor")).toBeNull();
  });

  it("marca al autor", () => {
    render(
      <ProfileHeader
        texts={es.profile}
        language="es"
        profile={publicProfile("a", { isAuthor: true })}
        action={null}
      />,
    );
    expect(screen.getByText("Autor")).toBeInTheDocument();
  });
});
