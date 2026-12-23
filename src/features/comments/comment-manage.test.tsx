import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Comment, Viewer } from "@/lib/domain/types";
import { renderSettled } from "@/test/render-settled";
import { comment, limitedList, reader } from "@/test/builders";
import {
  ANONYMOUS,
  communityValue,
  member,
  mockActions,
} from "@/test/community";
import { CommentList } from "@/features/comments/comment-list";
import type { EditCommentState } from "@/features/comments/comment-model";
import { CommunityProvider } from "@/features/comments/community-context";

vi.mock("next/navigation", () => ({
  usePathname: () => "/es/libros/mi-libro",
  useSearchParams: () => new URLSearchParams(),
}));

const ana = reader("yo", { displayName: "Ana" });
const beto = reader("beto", { displayName: "Beto" });
const AUTHOR = member({ id: "autor", isAuthor: true });

async function renderList({
  comments,
  viewer = member(),
  actions = mockActions(),
}: {
  comments: readonly Comment[];
  viewer?: Viewer;
  actions?: ReturnType<typeof mockActions>;
}) {
  await renderSettled(
    <CommunityProvider value={communityValue({ viewer, actions })}>
      <CommentList
        comments={limitedList(comments)}
        tone="light"
        openFirstThread
      />
    </CommunityProvider>,
  );
  return actions;
}

function menuButton(author: string) {
  return screen.getByRole("button", {
    name: `Más acciones · comentario de ${author}`,
  });
}

async function openMenu(author: string) {
  const user = userEvent.setup();
  const button = await screen.findByRole("button", {
    name: `Más acciones · comentario de ${author}`,
  });
  await user.click(button);
  return { user, button };
}

function menuOptions(button: HTMLElement): string[] {
  const panelId = button.getAttribute("aria-controls");
  const panel = panelId ? document.getElementById(panelId) : null;
  if (!panel) throw new Error("falta el panel del menú");
  return within(panel)
    .getAllByRole("button")
    .map((option) => option.textContent ?? "");
}

describe("Menú ⋯ de un comentario", () => {
  it("sin sesión no aparece", async () => {
    await renderList({
      comments: [comment("c-1", { author: beto })],
      viewer: ANONYMOUS,
    });
    await screen.findByRole("link", { name: /Me gusta/u });
    expect(
      screen.queryByRole("button", { name: /Más acciones/u }),
    ).not.toBeInTheDocument();
  });

  it("muestra solo lo que quien mira puede hacer", async () => {
    await renderList({
      comments: [
        comment("c-1", { author: ana }),
        comment("c-2", { author: beto }),
      ],
    });
    const own = await openMenu("Ana");
    expect(menuOptions(own.button)).toEqual(["Editar", "Borrar"]);
    await own.user.keyboard("{Escape}");
    expect(own.button).toHaveFocus();

    const other = await openMenu("Beto");
    expect(menuOptions(other.button)).toEqual(["Reportar"]);
  });

  it("va en la línea del nombre: antes del texto y de Me gusta", async () => {
    await renderList({
      comments: [comment("c-1", { author: ana, body: "Qué capítulo." })],
    });
    const button = await screen.findByRole("button", {
      name: "Más acciones · comentario de Ana",
    });
    const body = screen.getByText("Qué capítulo.");
    const like = screen.getByRole("button", { name: "Me gusta" });
    const follows = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(button.compareDocumentPosition(body) & follows).toBe(follows);
    expect(button.compareDocumentPosition(like) & follows).toBe(follows);
  });

  it("el autor fija o desfija y borra comentarios ajenos", async () => {
    await renderList({
      comments: [
        comment("c-1", { author: beto }),
        comment("c-2", { author: ana, pinned: true }),
      ],
      viewer: AUTHOR,
    });
    expect(menuOptions((await openMenu("Beto")).button)).toEqual([
      "Fijar",
      "Borrar",
    ]);
    expect(menuOptions((await openMenu("Ana")).button)).toEqual([
      "Desfijar",
      "Borrar",
    ]);
    expect(screen.getByText(/· Fijado/u)).toBeInTheDocument();
  });

  it("fijar llama a la acción y devuelve el foco al botón", async () => {
    const actions = await renderList({
      comments: [comment("c-1", { author: beto })],
      viewer: AUTHOR,
    });
    const { user, button } = await openMenu("Beto");
    await user.click(screen.getByRole("button", { name: "Fijar" }));
    expect(actions.pinComment).toHaveBeenCalledWith("c-1", true);
    // La acción responde después del clic: se espera a su resultado.
    await waitFor(() => expect(button).toHaveFocus());
  });
});

describe("Editar", () => {
  it("cambia el texto en su lugar y vuelve al botón ⋯", async () => {
    const actions = await renderList({
      comments: [comment("c-1", { author: ana, body: "Texto viejo" })],
    });
    const { user, button } = await openMenu("Ana");
    await user.click(screen.getByRole("button", { name: "Editar" }));

    const input = screen.getByRole("textbox", { name: "Editar el comentario" });
    expect(input).toHaveValue("Texto viejo");
    expect(input).toHaveFocus();
    await user.clear(input);
    await user.type(input, "Texto nuevo");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    const form = actions.editComment.mock.lastCall?.[1];
    expect(form?.get("commentId")).toBe("c-1");
    expect(form?.get("body")).toBe("Texto nuevo");
    // La acción responde después del clic: se espera a su resultado.
    await waitFor(() => {
      expect(
        screen.queryByRole("textbox", { name: "Editar el comentario" }),
      ).not.toBeInTheDocument();
    });
    expect(button).toHaveFocus();
  });

  it("Escape cancela sin guardar", async () => {
    const actions = await renderList({
      comments: [comment("c-1", { author: ana })],
    });
    const { user, button } = await openMenu("Ana");
    await user.click(screen.getByRole("button", { name: "Editar" }));
    await user.keyboard("{Escape}");

    expect(actions.editComment).not.toHaveBeenCalled();
    expect(button).toHaveFocus();
  });

  it("un error deja la caja abierta con el texto y el aviso", async () => {
    const actions = mockActions();
    actions.editComment.mockResolvedValue({
      status: "error",
      message: "Máximo 2 enlaces por comentario.",
    } satisfies EditCommentState);
    await renderList({ comments: [comment("c-1", { author: ana })], actions });
    const { user } = await openMenu("Ana");
    await user.click(screen.getByRole("button", { name: "Editar" }));
    const input = screen.getByRole("textbox", { name: "Editar el comentario" });
    await user.type(input, " más");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Máximo 2 enlaces por comentario.",
    );
    expect(input).toHaveValue("Comentario c-1 más");
    expect(input).toHaveFocus();
  });
});

describe("Borrar", () => {
  it("pide confirmar, avisa de las respuestas y Cancelar vuelve al botón", async () => {
    const actions = await renderList({
      comments: [
        comment("c-1", {
          author: ana,
          replies: [comment("c-1-1", { author: beto })],
        }),
      ],
    });
    const { user, button } = await openMenu("Ana");
    await user.click(screen.getByRole("button", { name: "Borrar" }));

    const confirm = screen.getByRole("group", {
      name: "¿Borrar este comentario? También se borran sus respuestas.",
    });
    expect(
      within(confirm).getByRole("button", { name: "Cancelar" }),
    ).toHaveFocus();
    await user.click(within(confirm).getByRole("button", { name: "Cancelar" }));

    expect(actions.removeComment).not.toHaveBeenCalled();
    expect(button).toHaveFocus();
  });

  it("al borrar, el foco pasa al comentario siguiente", async () => {
    const actions = await renderList({
      comments: [
        comment("c-1", { author: ana }),
        comment("c-2", { author: beto, body: "El siguiente" }),
      ],
    });
    const { user } = await openMenu("Ana");
    await user.click(screen.getByRole("button", { name: "Borrar" }));
    const confirm = screen.getByRole("group", {
      name: "¿Borrar este comentario?",
    });
    await user.click(within(confirm).getByRole("button", { name: "Borrar" }));

    expect(actions.removeComment).toHaveBeenCalledWith("c-1");
    // La acción responde después del clic: se espera a su resultado.
    await waitFor(() => {
      expect(document.activeElement?.tagName).toBe("ARTICLE");
    });
    expect(document.activeElement).toHaveTextContent("El siguiente");
  });

  it("al borrar el último, el foco pasa a la lista", async () => {
    await renderList({ comments: [comment("c-1", { author: ana })] });
    const { user } = await openMenu("Ana");
    await user.click(screen.getByRole("button", { name: "Borrar" }));
    await user.click(
      within(screen.getByRole("group")).getByRole("button", { name: "Borrar" }),
    );

    // La acción responde después del clic: se espera a su resultado.
    await waitFor(() => {
      expect(screen.getByRole("list", { name: "Comentarios" })).toHaveFocus();
    });
  });

  it("al borrar la única respuesta, el foco vuelve al comentario raíz", async () => {
    const actions = await renderList({
      comments: [
        comment("c-1", {
          author: beto,
          body: "El raíz",
          replies: [comment("c-1-1", { author: ana, body: "Mi respuesta" })],
        }),
      ],
    });
    const { user } = await openMenu("Ana");
    await user.click(screen.getByRole("button", { name: "Borrar" }));
    const confirm = screen.getByRole("group", {
      name: "¿Borrar esta respuesta?",
    });
    await user.click(within(confirm).getByRole("button", { name: "Borrar" }));

    expect(actions.removeComment).toHaveBeenCalledWith("c-1-1");
    // La acción responde después del clic: se espera a su resultado.
    await waitFor(() => {
      expect(document.activeElement?.tagName).toBe("ARTICLE");
    });
    expect(document.activeElement).toHaveTextContent("El raíz");
  });

  it("si falla, lo explica y devuelve el foco al botón", async () => {
    const actions = mockActions();
    actions.removeComment.mockResolvedValue({
      ok: false,
      message: "Ya no está disponible o no puedes cambiarlo.",
    });
    await renderList({ comments: [comment("c-1", { author: ana })], actions });
    const { user } = await openMenu("Ana");
    await user.click(screen.getByRole("button", { name: "Borrar" }));
    await user.click(
      within(screen.getByRole("group")).getByRole("button", { name: "Borrar" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ya no está disponible o no puedes cambiarlo.",
    );
    expect(menuButton("Ana")).toHaveFocus();
  });
});

describe("Reportar", () => {
  it("pide confirmar y agradece el reporte", async () => {
    const actions = await renderList({
      comments: [comment("c-1", { author: beto })],
    });
    const { user } = await openMenu("Beto");
    await user.click(screen.getByRole("button", { name: "Reportar" }));
    const confirm = screen.getByRole("group", {
      name: "¿Reportar este comentario? Se ocultará si varias personas lo reportan.",
    });
    await user.click(within(confirm).getByRole("button", { name: "Reportar" }));

    expect(actions.reportComment).toHaveBeenCalledWith("c-1");
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Gracias. Lo revisaremos.",
    );
  });

  it("un reporte repetido lo dice", async () => {
    const actions = mockActions();
    actions.reportComment.mockResolvedValue({
      ok: false,
      message: "Ya lo reportaste.",
    });
    await renderList({ comments: [comment("c-1", { author: beto })], actions });
    const { user } = await openMenu("Beto");
    await user.click(screen.getByRole("button", { name: "Reportar" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("group")).not.toBeInTheDocument();

    await user.click(menuButton("Beto"));
    await user.click(screen.getByRole("button", { name: "Reportar" }));
    await user.click(
      within(screen.getByRole("group")).getByRole("button", {
        name: "Reportar",
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ya lo reportaste.",
    );
  });
});
