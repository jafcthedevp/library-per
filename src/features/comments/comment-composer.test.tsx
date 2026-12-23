import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommentTarget, Viewer } from "@/lib/domain/types";
import { renderSettled } from "@/test/render-settled";
import {
  ANONYMOUS,
  communityValue,
  member,
  mockActions,
} from "@/test/community";
import { CommentComposer } from "@/features/comments/comment-composer";
import type { PostCommentState } from "@/features/comments/comment-model";
import { CommunityProvider } from "@/features/comments/community-context";

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  usePathname: () => "/es/libros/mi-libro",
  useSearchParams: () => search,
}));

beforeEach(() => {
  search = new URLSearchParams();
});

const CHAPTER: CommentTarget = {
  kind: "chapter",
  bookSlug: "mi-libro",
  chapterNumber: 2,
};

async function renderComposer({
  viewer = member(),
  target,
  actions = mockActions(),
}: {
  viewer?: Viewer;
  target?: CommentTarget;
  actions?: ReturnType<typeof mockActions>;
} = {}) {
  await renderSettled(
    <CommunityProvider value={communityValue({ viewer, target, actions })}>
      <CommentComposer tone="light" />
    </CommunityProvider>,
  );
  return actions;
}

/** Último `FormData` que recibió la Server Action. */
function lastForm(actions: ReturnType<typeof mockActions>): FormData {
  const call = actions.postComment.mock.lastCall;
  if (!call) throw new Error("postComment no se llamó");
  return call[1];
}

describe("Caja de comentario", () => {
  it("sin sesión invita a entrar y vuelve a la misma página", async () => {
    await renderComposer({ viewer: ANONYMOUS });
    const link = await screen.findByRole("link", {
      name: "Entra para comentar",
    });
    expect(link).toHaveAttribute(
      "href",
      "/es/entrar?siguiente=%2Flibros%2Fmi-libro",
    );
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("con sesión pero sin nombre pide elegirlo antes de comentar", async () => {
    await renderComposer({ viewer: member({ hasChosenName: false }) });
    expect(
      await screen.findByRole("link", {
        name: "Elige tu nombre para comentar",
      }),
    ).toHaveAttribute(
      "href",
      "/es/cuenta/nombre?siguiente=%2Flibros%2Fmi-libro",
    );
  });

  it("publica en el destino de la página, vacía la caja y deja el foco en ella", async () => {
    const user = userEvent.setup();
    const actions = await renderComposer();
    const input = await screen.findByRole("textbox", {
      name: "Escribe un comentario",
    });

    await user.type(input, "Qué final");
    await user.click(screen.getByRole("button", { name: "Enviar comentario" }));

    const form = lastForm(actions);
    expect(form.get("targetKind")).toBe("book");
    expect(form.get("bookSlug")).toBe("mi-libro");
    expect(form.get("body")).toBe("Qué final");
    expect(form.get("parentId")).toBeNull();
    // La acción responde después del clic: se espera a su resultado.
    await waitFor(() => expect(input).toHaveValue(""));
    expect(input).toHaveFocus();
  });

  it("muestra el error junto a la caja y conserva el texto", async () => {
    const user = userEvent.setup();
    const actions = mockActions();
    actions.postComment.mockResolvedValue({
      status: "error",
      message: "Vas muy rápido. Espera un momento.",
      body: "Hola",
    } satisfies PostCommentState);
    await renderComposer({ actions });
    const input = await screen.findByRole("textbox", {
      name: "Escribe un comentario",
    });

    await user.type(input, "Hola");
    await user.click(screen.getByRole("button", { name: "Enviar comentario" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Vas muy rápido. Espera un momento.");
    expect(input).toHaveValue("Hola");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription(
      "Vas muy rápido. Espera un momento.",
    );
    expect(input).toHaveFocus();
  });

  it("muestra el contador solo cerca del límite", async () => {
    const user = userEvent.setup();
    await renderComposer();
    const input = await screen.findByRole("textbox", {
      name: "Escribe un comentario",
    });

    await user.click(input);
    await user.paste("a".repeat(899));
    expect(screen.queryByText(/\/1000$/u)).not.toBeInTheDocument();
    await user.type(input, "a");
    expect(screen.getByText("900/1000")).toBeInTheDocument();
  });

  it("en un capítulo trae la frase citada y la envía con el comentario", async () => {
    const user = userEvent.setup();
    search = new URLSearchParams({ cita: "  Era   de noche " });
    const actions = await renderComposer({ target: CHAPTER });

    expect(await screen.findByText("“Era de noche”")).toBeInTheDocument();
    await user.type(screen.getByRole("textbox"), "Me encantó");
    await user.click(screen.getByRole("button", { name: "Enviar comentario" }));

    const form = lastForm(actions);
    expect(form.get("targetKind")).toBe("chapter");
    expect(form.get("chapterNumber")).toBe("2");
    expect(form.get("citationText")).toBe("Era de noche");
    // Tras publicar (la acción responde después del clic), la cita no se repite en el
    // siguiente comentario.
    await waitFor(() => {
      expect(screen.queryByText("“Era de noche”")).not.toBeInTheDocument();
    });
  });

  it("'Quitar cita' la descarta y devuelve el foco a la caja", async () => {
    const user = userEvent.setup();
    search = new URLSearchParams({ cita: "Era de noche" });
    const actions = await renderComposer({ target: CHAPTER });

    await user.click(
      await screen.findByRole("button", { name: "Quitar cita" }),
    );
    expect(screen.queryByText("“Era de noche”")).not.toBeInTheDocument();
    const input = screen.getByRole("textbox");
    expect(input).toHaveFocus();

    await user.type(input, "Sin cita");
    await user.click(screen.getByRole("button", { name: "Enviar comentario" }));
    expect(lastForm(actions).get("citationText")).toBeNull();
  });

  it("fuera de un capítulo ignora la cita de la URL", async () => {
    search = new URLSearchParams({ cita: "Era de noche" });
    await renderComposer();
    await screen.findByRole("textbox");
    expect(screen.queryByText("“Era de noche”")).not.toBeInTheDocument();
  });
});
