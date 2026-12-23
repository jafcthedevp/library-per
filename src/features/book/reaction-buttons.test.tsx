import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ReactionCounts } from "@/lib/domain/types";
import { NO_REACTIONS } from "@/test/builders";
import {
  ANONYMOUS,
  member,
  mockChooseReaction,
  reactionsValue,
} from "@/test/community";
import { deferred } from "@/test/deferred";
import { renderSettled } from "@/test/render-settled";
import {
  ReactionButtons,
  type ReactionAppearance,
  type ReactionsValue,
} from "@/features/book/reaction-buttons";
import type { CommunityActionResult } from "@/features/comments/comment-model";

vi.mock("next/navigation", () => ({
  usePathname: () => "/es/libros/mi-libro",
}));

const COUNTS: ReactionCounts = { ...NO_REACTIONS, "Me encantó": 3 };
const PANEL: ReactionAppearance = { kind: "panel", counts: COUNTS };
const CHAPTER = {
  kind: "chapter",
  bookSlug: "mi-libro",
  chapterNumber: 2,
} as const;

async function renderButtons(
  reactions: ReactionsValue,
  appearance: ReactionAppearance = PANEL,
) {
  await renderSettled(
    <ReactionButtons reactions={reactions} appearance={appearance} />,
  );
}

describe("Reacciones", () => {
  it("mientras se lee la sesión muestra el recuento sin acción", async () => {
    await renderButtons({
      ...reactionsValue(),
      viewerState: new Promise(() => undefined),
    });
    expect(screen.getByText("Me encantó · 3")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("sin sesión cada reacción es un enlace para entrar", async () => {
    await renderButtons(reactionsValue({ viewer: ANONYMOUS }));
    expect(
      screen.getByRole("link", {
        name: "Me encantó · 3. Entra para reaccionar",
      }),
    ).toHaveAttribute("href", "/es/entrar?siguiente=%2Flibros%2Fmi-libro");
    expect(screen.getAllByRole("link")).toHaveLength(3);
  });

  it("marca al instante y suma al recuento mientras se guarda", async () => {
    const user = userEvent.setup();
    const pending = deferred<CommunityActionResult>();
    const chooseReaction = mockChooseReaction();
    chooseReaction.mockReturnValue(pending.promise);
    await renderButtons(reactionsValue({ viewer: member(), chooseReaction }));

    await user.click(screen.getByRole("button", { name: "Me hizo reír" }));

    expect(chooseReaction).toHaveBeenCalledWith(
      { kind: "book", bookSlug: "mi-libro" },
      "Me hizo reír",
    );
    expect(
      screen.getByRole("button", { name: "Me hizo reír · 1" }),
    ).toHaveAttribute("aria-pressed", "true");
    pending.resolve({ ok: true });
  });

  it("pulsar otra la cambia: resta a la anterior y suma a la nueva", async () => {
    const user = userEvent.setup();
    const pending = deferred<CommunityActionResult>();
    const chooseReaction = mockChooseReaction();
    chooseReaction.mockReturnValue(pending.promise);
    await renderButtons(
      reactionsValue({
        viewer: member(),
        reaction: "Me encantó",
        chooseReaction,
      }),
    );
    expect(
      screen.getByRole("button", { name: "Me encantó · 3" }),
    ).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Me dejó pensando" }));

    expect(chooseReaction).toHaveBeenCalledWith(
      { kind: "book", bookSlug: "mi-libro" },
      "Me dejó pensando",
    );
    expect(
      screen.getByRole("button", { name: "Me encantó · 2" }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(
      screen.getByRole("button", { name: "Me dejó pensando · 1" }),
    ).toHaveAttribute("aria-pressed", "true");
    pending.resolve({ ok: true });
  });

  it("pulsar la marcada la quita", async () => {
    const user = userEvent.setup();
    const chooseReaction = mockChooseReaction();
    await renderButtons(
      reactionsValue({
        viewer: member(),
        reaction: "Me encantó",
        chooseReaction,
      }),
    );

    await user.click(screen.getByRole("button", { name: "Me encantó · 3" }));

    expect(chooseReaction).toHaveBeenCalledWith(
      { kind: "book", bookSlug: "mi-libro" },
      null,
    );
  });

  it("si falla vuelve atrás y lo explica", async () => {
    const user = userEvent.setup();
    const chooseReaction = mockChooseReaction();
    chooseReaction.mockResolvedValue({
      ok: false,
      message: "Vas muy rápido. Espera un momento.",
    });
    await renderButtons(reactionsValue({ viewer: member(), chooseReaction }));

    await user.click(screen.getByRole("button", { name: "Me hizo reír" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Vas muy rápido. Espera un momento.",
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Me hizo reír" }),
      ).toHaveAttribute("aria-pressed", "false"),
    );
  });

  it("en el capítulo no muestra números y envía el capítulo", async () => {
    const user = userEvent.setup();
    const chooseReaction = mockChooseReaction();
    await renderButtons(
      reactionsValue({ target: CHAPTER, viewer: member(), chooseReaction }),
      { kind: "reader" },
    );

    await user.click(screen.getByRole("button", { name: "Me encantó" }));

    expect(chooseReaction).toHaveBeenCalledWith(CHAPTER, "Me encantó");
    expect(screen.queryByText(/·/u)).not.toBeInTheDocument();
  });
});
