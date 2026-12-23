import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Viewer } from "@/lib/domain/types";
import { limitedList, reader, threadDetail } from "@/test/builders";
import {
  ANONYMOUS,
  communityValue,
  member,
  mockActions,
} from "@/test/community";
import { renderSettled } from "@/test/render-settled";
import { ThreadView } from "@/features/comments/thread-view";

vi.mock("next/navigation", () => ({
  usePathname: () => "/es/libros/mi-libro/hilos/h-1",
  useSearchParams: () => new URLSearchParams(),
}));

const THREAD_ID = "0b6f8a52-3c1d-4e2f-9a7b-1c2d3e4f5a6b";
const ana = reader("ana", { displayName: "Ana" });
const theThread = threadDetail(THREAD_ID, {
  topic: "¿Quién narra?",
  body: "Tengo una teoría.",
  openedBy: ana,
  editedAt: "2026-12-15T10:00:00-05:00",
});

async function renderThread({
  viewer = ANONYMOUS,
  actions = mockActions(),
}: { viewer?: Viewer; actions?: ReturnType<typeof mockActions> } = {}) {
  await renderSettled(
    <ThreadView
      thread={theThread}
      comments={limitedList([])}
      community={communityValue({
        target: { kind: "thread", bookSlug: "mi-libro", threadId: THREAD_ID },
        viewer,
        actions,
      })}
    />,
  );
  return actions;
}

const menuButton = () =>
  screen.getByRole("button", { name: "Más acciones · hilo de Ana" });

async function openMenu() {
  const user = userEvent.setup();
  await user.click(menuButton());
  return user;
}

function menuOptions(): string[] {
  const panel = document.getElementById(
    menuButton().getAttribute("aria-controls") ?? "",
  );
  if (panel === null) return [];
  return within(panel)
    .getAllByRole("button")
    .map((button) => button.textContent ?? "");
}

describe("Página del hilo", () => {
  it("muestra el tema, quién lo abrió, el mensaje y las respuestas vacías", async () => {
    await renderThread();
    expect(
      screen.getByRole("heading", { level: 1, name: "¿Quién narra?" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Ana")).toBeInTheDocument();
    expect(screen.getByText("editado")).toBeInTheDocument();
    expect(screen.getByText("Tengo una teoría.")).toBeInTheDocument();
    expect(screen.getByText("Todavía no hay respuestas.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Entra para comentar" }),
    ).toBeInTheDocument();
  });

  it("sin sesión no hay menú ⋯", async () => {
    await renderThread();
    expect(
      screen.queryByRole("button", { name: "Más acciones · hilo de Ana" }),
    ).not.toBeInTheDocument();
  });

  it("el menú muestra solo lo que quien mira puede hacer", async () => {
    await renderThread({ viewer: member({ id: "ana" }) });
    await openMenu();
    expect(menuOptions()).toEqual(["Editar", "Borrar"]);
  });

  it("otro lector solo puede reportar", async () => {
    await renderThread({ viewer: member({ id: "beto" }) });
    await openMenu();
    expect(menuOptions()).toEqual(["Reportar"]);
  });

  it("el autor puede borrar un hilo ajeno", async () => {
    await renderThread({ viewer: member({ id: "autor", isAuthor: true }) });
    await openMenu();
    expect(menuOptions()).toEqual(["Borrar"]);
  });
});

describe("Editar el hilo", () => {
  it("cambia el tema y el mensaje en su lugar y vuelve al ⋯", async () => {
    const actions = await renderThread({ viewer: member({ id: "ana" }) });
    const user = await openMenu();
    await user.click(screen.getByRole("button", { name: "Editar" }));

    const topic = screen.getByRole("textbox", { name: "Tema" });
    expect(topic).toHaveValue("¿Quién narra?");
    expect(topic).toHaveFocus();
    expect(screen.getByRole("textbox", { name: "Mensaje" })).toHaveValue(
      "Tengo una teoría.",
    );
    await user.clear(topic);
    await user.type(topic, "El narrador");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    const [, formData] = actions.editThread.mock.calls[0] ?? [];
    expect(formData?.get("threadId")).toBe(THREAD_ID);
    expect(formData?.get("topic")).toBe("El narrador");
    expect(formData?.get("body")).toBe("Tengo una teoría.");
    // La acción responde después del clic: se espera a su resultado.
    await waitFor(() => {
      expect(
        screen.queryByRole("textbox", { name: "Tema" }),
      ).not.toBeInTheDocument();
    });
    expect(menuButton()).toHaveFocus();
  });

  it("Escape cancela sin guardar", async () => {
    const actions = await renderThread({ viewer: member({ id: "ana" }) });
    const user = await openMenu();
    await user.click(screen.getByRole("button", { name: "Editar" }));
    await user.keyboard("{Escape}");

    expect(actions.editThread).not.toHaveBeenCalled();
    expect(screen.getByText("Tengo una teoría.")).toBeInTheDocument();
    expect(menuButton()).toHaveFocus();
  });

  it("un error deja el formulario abierto con el aviso", async () => {
    const actions = mockActions();
    actions.editThread.mockResolvedValue({
      status: "error",
      message: "Escribe el tema del hilo.",
    });
    await renderThread({ viewer: member({ id: "ana" }), actions });
    const user = await openMenu();
    await user.click(screen.getByRole("button", { name: "Editar" }));
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Escribe el tema del hilo.",
    );
    expect(screen.getByRole("textbox", { name: "Tema" })).toHaveFocus();
  });
});

describe("Borrar y reportar el hilo", () => {
  it("borrar pide confirmar y Cancelar vuelve al ⋯", async () => {
    const actions = await renderThread({ viewer: member({ id: "ana" }) });
    const user = await openMenu();
    await user.click(screen.getByRole("button", { name: "Borrar" }));

    const strip = screen.getByRole("group", {
      name: "¿Borrar este hilo? También se borran sus respuestas.",
    });
    expect(
      within(strip).getByRole("button", { name: "Cancelar" }),
    ).toHaveFocus();
    await user.click(within(strip).getByRole("button", { name: "Cancelar" }));

    expect(actions.removeThread).not.toHaveBeenCalled();
    expect(menuButton()).toHaveFocus();
  });

  it("confirmar borra el hilo; si falla lo explica", async () => {
    const actions = mockActions();
    actions.removeThread.mockResolvedValue({
      ok: false,
      message: "Ya no está disponible o no puedes cambiarlo.",
    });
    await renderThread({ viewer: member({ id: "ana" }), actions });
    const user = await openMenu();
    await user.click(screen.getByRole("button", { name: "Borrar" }));
    await user.click(
      within(screen.getByRole("group")).getByRole("button", { name: "Borrar" }),
    );

    expect(actions.removeThread).toHaveBeenCalledWith(THREAD_ID);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ya no está disponible o no puedes cambiarlo.",
    );
    expect(menuButton()).toHaveFocus();
  });

  it("reportar pide confirmar y agradece", async () => {
    const actions = await renderThread({ viewer: member({ id: "beto" }) });
    const user = await openMenu();
    await user.click(screen.getByRole("button", { name: "Reportar" }));
    const strip = screen.getByRole("group", {
      name: "¿Reportar este hilo? Se ocultará si varias personas lo reportan.",
    });
    await user.click(within(strip).getByRole("button", { name: "Reportar" }));

    expect(actions.reportThread).toHaveBeenCalledWith(THREAD_ID);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Gracias. Lo revisaremos.",
    );
  });
});
