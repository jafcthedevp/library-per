import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Comment, Viewer } from "@/lib/domain/types";
import { deferred } from "@/test/deferred";
import { renderSettled } from "@/test/render-settled";
import { comment, reader } from "@/test/builders";
import {
  ANONYMOUS,
  communityValue,
  member,
  mockActions,
} from "@/test/community";
import { CommentItem } from "@/features/comments/comment-item";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import {
  CommunityProvider,
  type CommunityContextValue,
} from "@/features/comments/community-context";

vi.mock("next/navigation", () => ({
  usePathname: () => "/es/libros/mi-libro",
  useSearchParams: () => new URLSearchParams(),
}));

async function renderItem({
  item = comment("c-1", { likeCount: 4 }),
  viewer = member(),
  likedCommentIds = [],
  actions = mockActions(),
  community,
}: {
  item?: Comment;
  viewer?: Viewer;
  likedCommentIds?: readonly string[];
  actions?: ReturnType<typeof mockActions>;
  community?: CommunityContextValue;
} = {}) {
  await renderSettled(
    <CommunityProvider
      value={community ?? communityValue({ viewer, likedCommentIds, actions })}
    >
      <CommentItem comment={item} tone="light" />
    </CommunityProvider>,
  );
  return actions;
}

describe("Quién escribe", () => {
  it("su nombre enlaza a su perfil si tiene @usuario", async () => {
    await renderItem({
      item: comment("c-1", {
        author: reader("r-1", { displayName: "Lucía", username: "lucia" }),
      }),
    });
    expect(screen.getByRole("link", { name: "Lucía" })).toHaveAttribute(
      "href",
      "/es/@lucia",
    );
  });

  it("sin @usuario no tiene perfil: es solo texto", async () => {
    await renderItem({
      item: comment("c-1", {
        author: reader("r-1", { displayName: "Lucía", username: null }),
      }),
    });
    expect(screen.getByText("Lucía")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Lucía" })).toBeNull();
  });
});

describe("Me gusta de un comentario", () => {
  it("mientras se lee la sesión muestra el número sin acción", async () => {
    await renderItem({
      community: {
        ...communityValue(),
        viewerState: new Promise(() => undefined),
      },
    });
    expect(screen.getByText("Me gusta · 4")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Me gusta/u }),
    ).not.toBeInTheDocument();
  });

  it("sin sesión es un enlace para entrar, y no hay Responder", async () => {
    await renderItem({ viewer: ANONYMOUS });
    const link = await screen.findByRole("link", {
      name: "Me gusta · 4. Entra para dar Me gusta",
    });
    expect(link).toHaveAttribute(
      "href",
      "/es/entrar?siguiente=%2Flibros%2Fmi-libro",
    );
    expect(
      screen.queryByRole("button", { name: "Responder" }),
    ).not.toBeInTheDocument();
  });

  it("cambia al instante mientras se guarda", async () => {
    const user = userEvent.setup();
    const actions = mockActions();
    const pending = deferred<CommunityActionResult>();
    actions.toggleCommentLike.mockReturnValue(pending.promise);
    await renderItem({ actions });

    const button = await screen.findByRole("button", { name: "Me gusta · 4" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    await user.click(button);

    expect(actions.toggleCommentLike).toHaveBeenCalledWith("c-1", true);
    expect(
      screen.getByRole("button", { name: "Me gusta · 5" }),
    ).toHaveAttribute("aria-pressed", "true");
    pending.resolve({ ok: true });
  });

  it("si falla vuelve atrás y lo explica", async () => {
    const user = userEvent.setup();
    const actions = mockActions();
    actions.toggleCommentLike.mockResolvedValue({
      ok: false,
      message: "Tu sesión terminó. Entra de nuevo.",
    });
    await renderItem({ actions });

    await user.click(
      await screen.findByRole("button", { name: "Me gusta · 4" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Tu sesión terminó. Entra de nuevo.",
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Me gusta · 4" }),
      ).toHaveAttribute("aria-pressed", "false"),
    );
  });

  it("un Me gusta propio se muestra marcado y al pulsarlo se quita", async () => {
    const user = userEvent.setup();
    const actions = await renderItem({ likedCommentIds: ["c-1"] });

    const button = await screen.findByRole("button", { name: "Me gusta · 4" });
    expect(button).toHaveAttribute("aria-pressed", "true");
    await user.click(button);

    expect(actions.toggleCommentLike).toHaveBeenCalledWith("c-1", false);
  });
});

describe("Responder", () => {
  const withReply = comment("c-1", {
    replies: [comment("c-1-1", { body: "Primera", author: reader("r-2") })],
  });

  it("abre una caja con el foco y Escape la cierra devolviendo el foco", async () => {
    const user = userEvent.setup();
    await renderItem({ item: withReply });

    const toggle = await screen.findByRole("button", { name: "Responder" });
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const input = await screen.findByRole("textbox", {
      name: "Escribe una respuesta",
    });
    expect(input).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("textbox", { name: "Escribe una respuesta" }),
    ).not.toBeInTheDocument();
    expect(toggle).toHaveFocus();
  });

  it("publica la respuesta al comentario raíz y abre el hilo para verla", async () => {
    const user = userEvent.setup();
    const actions = await renderItem({ item: withReply });

    await user.click(await screen.findByRole("button", { name: "Responder" }));
    await user.type(
      await screen.findByRole("textbox", { name: "Escribe una respuesta" }),
      "Coincido",
    );
    await user.click(screen.getByRole("button", { name: "Enviar respuesta" }));

    const form = actions.postComment.mock.lastCall?.[1];
    expect(form?.get("parentId")).toBe("c-1");
    expect(form?.get("body")).toBe("Coincido");
    // La acción responde después del clic: se espera a su resultado.
    await waitFor(() => {
      expect(
        screen.queryByRole("textbox", { name: "Escribe una respuesta" }),
      ).not.toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Responder" })).toHaveFocus();
    expect(screen.getByText("Primera")).toBeInTheDocument();
  });

  it("'Cancelar' también cierra la caja", async () => {
    const user = userEvent.setup();
    await renderItem();

    await user.click(await screen.findByRole("button", { name: "Responder" }));
    await user.click(await screen.findByRole("button", { name: "Cancelar" }));
    expect(
      screen.queryByRole("textbox", { name: "Escribe una respuesta" }),
    ).not.toBeInTheDocument();
  });
});
