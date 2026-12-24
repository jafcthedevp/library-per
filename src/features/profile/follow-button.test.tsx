import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import type { FollowViewerState } from "@/lib/domain/types";
import { ANONYMOUS, member } from "@/test/community";
import { deferred } from "@/test/deferred";
import { renderSettled } from "@/test/render-settled";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import { FollowButton } from "@/features/profile/follow-button";

const setFollowing =
  vi.fn<
    (profileId: string, following: boolean) => Promise<CommunityActionResult>
  >();

beforeEach(() => {
  setFollowing.mockReset();
});

async function renderButton(state: FollowViewerState) {
  await renderSettled(
    <FollowButton
      texts={es.profile}
      person={{ id: "lucia-id", username: "lucia", displayName: "Lucía" }}
      viewerState={Promise.resolve(state)}
      setFollowing={setFollowing}
    />,
  );
  return userEvent.setup();
}

describe("Seguir", () => {
  it("con sesión sigue y el botón cambia al instante", async () => {
    const answer = deferred<CommunityActionResult>();
    setFollowing.mockReturnValueOnce(answer.promise);
    const user = await renderButton({ viewer: member(), isFollowing: false });

    const button = screen.getByRole("button", { name: "Seguir a Lucía" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    await user.click(button);

    expect(setFollowing).toHaveBeenCalledWith("lucia-id", true);
    expect(button).toHaveAccessibleName("Siguiendo a Lucía");
    expect(button).toHaveAttribute("aria-pressed", "true");
    answer.resolve({ ok: true });
  });

  it("si ya la sigue, pulsar deja de seguir sin confirmar", async () => {
    setFollowing.mockResolvedValueOnce({ ok: true });
    const user = await renderButton({ viewer: member(), isFollowing: true });

    await user.click(screen.getByRole("button", { name: "Siguiendo a Lucía" }));
    expect(setFollowing).toHaveBeenCalledWith("lucia-id", false);
  });

  it("si falla lo explica y vuelve atrás", async () => {
    setFollowing.mockResolvedValueOnce({
      ok: false,
      message: "Vas muy rápido. Espera un momento.",
    });
    const user = await renderButton({ viewer: member(), isFollowing: false });
    const button = screen.getByRole("button", { name: "Seguir a Lucía" });
    await user.click(button);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Vas muy rápido. Espera un momento.",
    );
    await waitFor(() =>
      expect(button).toHaveAttribute("aria-pressed", "false"),
    );
    expect(button).toHaveFocus();
  });

  it("sin sesión es un enlace a entrar que vuelve al perfil", async () => {
    await renderButton({ viewer: ANONYMOUS, isFollowing: false });
    expect(
      screen.getByRole("link", { name: "Seguir a Lucía" }),
    ).toHaveAttribute("href", "/es/entrar?siguiente=%2F%40lucia");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("una cuenta sin @usuario va a completarla", async () => {
    await renderButton({
      viewer: member({ username: null }),
      isFollowing: false,
    });
    expect(
      screen.getByRole("link", { name: "Seguir a Lucía" }),
    ).toHaveAttribute("href", "/es/cuenta/completar?siguiente=%2F%40lucia");
  });

  it("en el perfil propio es Editar perfil", async () => {
    await renderButton({
      viewer: member({ id: "lucia-id" }),
      isFollowing: false,
    });
    expect(screen.getByRole("link", { name: "Editar perfil" })).toHaveAttribute(
      "href",
      "/es/cuenta/perfil",
    );
    expect(screen.queryByRole("button")).toBeNull();
  });
});
