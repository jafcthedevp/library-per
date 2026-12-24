import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import type {
  FollowCursor,
  FollowListKind,
  FollowPage,
} from "@/lib/domain/types";
import { followEntry } from "@/test/builders";
import { FollowList } from "@/features/profile/follow-list";
import {
  PROFILE_MESSAGES,
  type FollowPageResult,
} from "@/features/profile/profile-model";

const loadPage =
  vi.fn<
    (
      profileId: string,
      kind: FollowListKind,
      cursor: FollowCursor,
    ) => Promise<FollowPageResult>
  >();

const CURSOR: FollowCursor = {
  followedAt: "2026-12-14T20:00:00.123456+00:00",
  personId: "b",
};

beforeEach(() => {
  loadPage.mockReset();
});

function renderList(firstPage: FollowPage, kind: FollowListKind = "followers") {
  render(
    <FollowList
      texts={es.profile}
      profileId="lucia-id"
      displayName="Lucía"
      kind={kind}
      firstPage={firstPage}
      loadPage={loadPage}
    />,
  );
  return userEvent.setup();
}

const moreButton = () => screen.getByRole("button", { name: "Ver más" });

describe("Lista de seguidores", () => {
  it("cada persona enlaza a su perfil", () => {
    renderList({ items: [followEntry("a"), followEntry("b")], next: null });
    expect(
      screen.getByRole("list", { name: "Seguidores de Lucía" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Lector a @usuario_a" }),
    ).toHaveAttribute("href", "/es/@usuario_a");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("vacía lo dice según la lista", () => {
    renderList({ items: [], next: null }, "following");
    expect(
      screen.getByText("Lucía todavía no sigue a nadie."),
    ).toBeInTheDocument();
  });

  it("'Ver más' añade la página siguiente y enfoca a la primera persona nueva", async () => {
    loadPage.mockResolvedValueOnce({
      ok: true,
      page: { items: [followEntry("c"), followEntry("d")], next: null },
    });
    const user = renderList({
      items: [followEntry("a"), followEntry("b")],
      next: CURSOR,
    });
    await user.click(moreButton());

    expect(loadPage).toHaveBeenCalledWith("lucia-id", "followers", CURSOR);
    const firstNew = await screen.findByRole("link", { name: /usuario_c/u });
    expect(firstNew).toHaveFocus();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.queryByRole("button", { name: "Ver más" })).toBeNull();
  });

  it("la siguiente página se pide desde el último cursor", async () => {
    const second: FollowCursor = { ...CURSOR, personId: "c" };
    loadPage
      .mockResolvedValueOnce({
        ok: true,
        page: { items: [followEntry("c")], next: second },
      })
      .mockResolvedValueOnce({
        ok: true,
        page: { items: [followEntry("d")], next: null },
      });
    const user = renderList({ items: [followEntry("b")], next: CURSOR });
    await user.click(moreButton());
    await screen.findByRole("link", { name: /usuario_c/u });
    await user.click(moreButton());

    expect(
      await screen.findByRole("link", { name: /usuario_d/u }),
    ).toHaveFocus();
    expect(loadPage).toHaveBeenLastCalledWith("lucia-id", "followers", second);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("si la página nueva no trae a nadie, el foco no se pierde", async () => {
    loadPage.mockResolvedValueOnce({
      ok: true,
      page: { items: [], next: null },
    });
    const user = renderList({ items: [followEntry("a")], next: CURSOR });
    await user.click(moreButton());

    await waitFor(() => expect(screen.getByRole("list")).toHaveFocus());
  });

  it("si falla lo explica y deja reintentar", async () => {
    loadPage.mockResolvedValueOnce({
      ok: false,
      message: PROFILE_MESSAGES.listFailed,
    });
    const user = renderList({ items: [followEntry("a")], next: CURSOR });
    await user.click(moreButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      PROFILE_MESSAGES.listFailed,
    );
    expect(moreButton()).toHaveFocus();
  });
});
