import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { LimitedList, Thread, Viewer } from "@/lib/domain/types";
import { limitedList, reader, thread } from "@/test/builders";
import {
  ANONYMOUS,
  communityValue,
  member,
  mockActions,
} from "@/test/community";
import { renderSettled } from "@/test/render-settled";
import type { OpenThreadState } from "@/features/comments/comment-model";
import { CommunityProvider } from "@/features/comments/community-context";
import { ThreadList } from "@/features/comments/thread-list";

vi.mock("next/navigation", () => ({
  usePathname: () => "/es/libros/mi-libro",
}));

const THREAD_ID = "0b6f8a52-3c1d-4e2f-9a7b-1c2d3e4f5a6b";

async function renderThreads({
  threads = limitedList<Thread>([]),
  viewer = ANONYMOUS,
  actions = mockActions(),
}: {
  threads?: LimitedList<Thread>;
  viewer?: Viewer;
  actions?: ReturnType<typeof mockActions>;
} = {}) {
  await renderSettled(
    <CommunityProvider value={communityValue({ viewer, actions })}>
      <ThreadList threads={threads} tone="light" bookSlug="mi-libro" />
    </CommunityProvider>,
  );
  return actions;
}

describe("Lista de hilos", () => {
  it("sin hilos muestra el estado vacío", async () => {
    await renderThreads();
    expect(screen.getByText("Todavía no hay hilos.")).toBeInTheDocument();
  });

  it("cada hilo enlaza a su página con quién lo abrió y sus respuestas", async () => {
    await renderThreads({
      threads: limitedList([
        thread(THREAD_ID, {
          topic: "El final",
          openedBy: reader("r-1", { displayName: "Ana" }),
          replyCount: 1,
        }),
      ]),
    });
    expect(screen.getByRole("link", { name: "El final" })).toHaveAttribute(
      "href",
      `/es/libros/mi-libro/hilos/${THREAD_ID}`,
    );
    expect(
      screen.getByText("Abierto por Ana · 1 respuesta"),
    ).toBeInTheDocument();
  });

  it("quien abrió el hilo enlaza a su perfil si tiene @usuario", async () => {
    await renderThreads({
      threads: limitedList([
        thread(THREAD_ID, {
          openedBy: reader("r-1", { displayName: "Ana", username: "ana_p" }),
        }),
      ]),
    });
    expect(screen.getByRole("link", { name: "Ana" })).toHaveAttribute(
      "href",
      "/es/@ana_p",
    );
  });

  it("avisa cuando la lista se cortó en 50", async () => {
    await renderThreads({ threads: limitedList([thread("t-1")], true) });
    expect(
      screen.getByText("Se muestran los 50 hilos más recientes."),
    ).toBeInTheDocument();
  });
});

describe("Abrir un hilo nuevo", () => {
  it("mientras se lee la sesión no hay acción", async () => {
    await renderSettled(
      <CommunityProvider
        value={{
          ...communityValue(),
          viewerState: new Promise(() => undefined),
        }}
      >
        <ThreadList threads={limitedList([])} tone="dark" bookSlug="mi-libro" />
      </CommunityProvider>,
    );
    expect(screen.getByText("Abrir un hilo nuevo")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("sin sesión invita a entrar", async () => {
    await renderThreads();
    expect(
      screen.getByRole("link", { name: "Entra para abrir un hilo" }),
    ).toHaveAttribute("href", "/es/entrar?siguiente=%2Flibros%2Fmi-libro");
  });

  it("sin nombre elegido invita a elegirlo", async () => {
    await renderThreads({ viewer: member({ hasChosenName: false }) });
    expect(
      screen.getByRole("link", { name: "Elige tu nombre para abrir un hilo" }),
    ).toHaveAttribute(
      "href",
      "/es/cuenta/nombre?siguiente=%2Flibros%2Fmi-libro",
    );
  });

  it("despliega el formulario con el foco en el tema y Escape lo cierra", async () => {
    const user = userEvent.setup();
    await renderThreads({ viewer: member() });
    const toggle = screen.getByRole("button", { name: "Abrir un hilo nuevo" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("textbox", { name: "Tema" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("textbox", { name: "Tema" }),
    ).not.toBeInTheDocument();
    expect(toggle).toHaveFocus();
  });

  it("publica con el libro, el tema y el mensaje", async () => {
    const user = userEvent.setup();
    const actions = await renderThreads({ viewer: member() });
    await user.click(
      screen.getByRole("button", { name: "Abrir un hilo nuevo" }),
    );
    await user.type(
      screen.getByRole("textbox", { name: "Tema" }),
      "¿Quién narra?",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Mensaje" }),
      "Tengo una teoría.",
    );
    await user.click(screen.getByRole("button", { name: "Publicar hilo" }));

    const [, formData] = actions.openThread.mock.calls[0] ?? [];
    expect(formData?.get("bookSlug")).toBe("mi-libro");
    expect(formData?.get("topic")).toBe("¿Quién narra?");
    expect(formData?.get("body")).toBe("Tengo una teoría.");
  });

  it("si falla lo explica, conserva lo escrito y vuelve al tema", async () => {
    const user = userEvent.setup();
    const actions = mockActions();
    actions.openThread.mockResolvedValue({
      status: "error",
      message: "Vas muy rápido. Espera un momento.",
      topic: "Tema",
      body: "Mensaje",
    } satisfies OpenThreadState);
    await renderThreads({ viewer: member(), actions });
    await user.click(
      screen.getByRole("button", { name: "Abrir un hilo nuevo" }),
    );
    await user.type(screen.getByRole("textbox", { name: "Tema" }), "Tema");
    await user.type(
      screen.getByRole("textbox", { name: "Mensaje" }),
      "Mensaje",
    );
    await user.click(screen.getByRole("button", { name: "Publicar hilo" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Vas muy rápido. Espera un momento.",
    );
    const topic = screen.getByRole("textbox", { name: "Tema" });
    expect(topic).toHaveValue("Tema");
    expect(topic).toHaveFocus();
    expect(screen.getByRole("textbox", { name: "Mensaje" })).toHaveValue(
      "Mensaje",
    );
  });
});
