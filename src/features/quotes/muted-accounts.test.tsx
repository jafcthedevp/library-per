import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import type { Reader } from "@/lib/domain/types";
import { deferred } from "@/test/deferred";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import { MutedAccounts } from "@/features/quotes/muted-accounts";

function person(id: string, displayName: string): Reader {
  return {
    id,
    username: id,
    displayName,
    initials: displayName.slice(0, 2).toUpperCase(),
    isAuthor: false,
  };
}

const ana = person("ana", "Ana");
const luis = person("luis", "Luis");

type Unmute = (profileId: string) => Promise<CommunityActionResult>;

function renderList(items: readonly Reader[], unmute: Unmute) {
  render(
    <MutedAccounts
      texts={es.account.profile}
      muted={{ items, hasMore: false }}
      unmute={unmute}
    />,
  );
}

const stopButton = (name: string) =>
  screen.getByRole("button", { name: `Dejar de silenciar a ${name}` });

describe("Cuentas silenciadas", () => {
  it("vacía lo dice", () => {
    renderList([], vi.fn<Unmute>());
    expect(
      screen.getByRole("heading", { name: "Cuentas silenciadas" }),
    ).toBeInTheDocument();
    expect(screen.getByText("No has silenciado a nadie.")).toBeInTheDocument();
  });

  it("muestra a cada persona con enlace a su perfil", () => {
    renderList([ana, luis], vi.fn<Unmute>());
    expect(screen.getByRole("link", { name: "@ana" })).toHaveAttribute(
      "href",
      "/es/@ana",
    );
    expect(stopButton("Luis")).toBeInTheDocument();
  });

  it("dejar de silenciar la quita al instante y pasa el foco a la siguiente", async () => {
    const user = userEvent.setup();
    const pending = deferred<CommunityActionResult>();
    const unmute = vi.fn<Unmute>(() => pending.promise);
    renderList([ana, luis], unmute);

    await user.click(stopButton("Ana"));

    expect(unmute).toHaveBeenCalledWith("ana");
    expect(screen.queryByText("Ana")).not.toBeInTheDocument();
    expect(stopButton("Luis")).toHaveFocus();

    // Las transiciones asíncronas de React van juntas: una pendiente retendría a otras.
    await act(async () => pending.resolve({ ok: true }));
  });

  it("al quitar a la última, el foco va al título", async () => {
    const user = userEvent.setup();
    const pending = deferred<CommunityActionResult>();
    renderList(
      [ana],
      vi.fn<Unmute>(() => pending.promise),
    );

    await user.click(stopButton("Ana"));

    expect(
      screen.getByRole("heading", { name: "Cuentas silenciadas" }),
    ).toHaveFocus();

    await act(async () => pending.resolve({ ok: true }));
  });

  it("si falla, vuelve a la lista y lo explica", async () => {
    const user = userEvent.setup();
    const unmute = vi.fn<Unmute>(async () => ({
      ok: false,
      message: "No pudimos guardar el cambio. Inténtalo de nuevo.",
    }));
    renderList([ana, luis], unmute);

    await user.click(stopButton("Ana"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No pudimos guardar el cambio",
    );
    await waitFor(() => expect(stopButton("Ana")).toHaveFocus());
  });
});
