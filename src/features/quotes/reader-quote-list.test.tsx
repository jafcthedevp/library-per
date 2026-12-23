import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { QuoteCursor, ReaderQuotePage } from "@/lib/domain/types";
import { reader, readerQuote } from "@/test/builders";
import {
  ANONYMOUS,
  member,
  readerQuotesValue,
  type ReaderQuotesOptions,
} from "@/test/community";
import { renderSettled } from "@/test/render-settled";
import { ReaderQuoteList } from "@/features/quotes/reader-quote-list";
import {
  HIDDEN_QUOTE_NOTICE,
  QUOTE_LIST_FAILED,
  type QuotePageResult,
} from "@/features/quotes/reader-quote-model";

vi.mock("next/navigation", () => ({ usePathname: () => "/es/perfil/lucia" }));

const loadPage = vi.fn<(cursor: QuoteCursor) => Promise<QuotePageResult>>();

const CURSOR: QuoteCursor = {
  createdAt: "2026-12-14T20:00:00.123456+00:00",
  quoteId: "b",
};

beforeEach(() => {
  loadPage.mockReset();
});

async function renderList(
  firstPage: ReaderQuotePage,
  options: ReaderQuotesOptions = {},
  showOwner = false,
) {
  const value = readerQuotesValue(options);
  await renderSettled(
    <>
      <h2 id="titulo" tabIndex={-1}>
        Quotes
      </h2>
      <ReaderQuoteList
        firstPage={firstPage}
        value={value}
        loadPage={loadPage}
        labelledBy="titulo"
        focusFallbackId="titulo"
        showOwner={showOwner}
        empty={<p>Sin Quotes</p>}
      />
    </>,
  );
  return { user: userEvent.setup(), value };
}

const page = (...ids: string[]): ReaderQuotePage => ({
  items: ids.map((id) => readerQuote(id, { owner: reader("lucia") })),
  next: null,
});

function article(text: string): HTMLElement {
  const found = screen
    .getAllByRole("article")
    .find((item) => within(item).queryByText(`“${text}”`) !== null);
  if (found === undefined) throw new Error(`No hay un Quote "${text}"`);
  return found;
}

async function openMenu(
  user: ReturnType<typeof userEvent.setup>,
  text: string,
  option: string,
) {
  const item = within(article(text));
  await user.click(item.getByRole("button", { name: /^Más acciones/u }));
  await user.click(item.getByRole("button", { name: option }));
}

describe("Lista de Quotes de lectores", () => {
  it("muestra la frase, dónde está, la nota, la fecha y los Me gusta", async () => {
    await renderList({
      items: [
        readerQuote("a", {
          text: "Era tarde",
          note: "Me encantó",
          likeCount: 3,
          chapterNumber: 2,
        }),
      ],
      next: null,
    });

    expect(screen.getByRole("list", { name: "Quotes" })).toBeInTheDocument();
    expect(screen.getByText("“Era tarde”")).toBeInTheDocument();
    expect(screen.getByText("Me encantó")).toBeInTheDocument();
    expect(screen.getByText("14 dic.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Amor en Lima · Capítulo 2" }),
    ).toHaveAttribute(
      "href",
      "/es/libros/amor-en-lima/leer/2#:~:text=Era%20tarde",
    );
    expect(screen.getByRole("link", { name: "Comentarios" })).toHaveAttribute(
      "href",
      "/es/quotes/a/comentarios",
    );
    // En un perfil el nombre sobra.
    expect(screen.queryByRole("link", { name: /Lector/u })).toBeNull();
  });

  it("en Siguiendo el nombre enlaza al perfil", async () => {
    await renderList(
      {
        items: [
          readerQuote("a", {
            owner: reader("l", { displayName: "Lucía", username: "lucia" }),
          }),
        ],
        next: null,
      },
      {},
      true,
    );
    expect(screen.getByRole("link", { name: "Lucía" })).toHaveAttribute(
      "href",
      "/es/@lucia",
    );
  });

  it("avisa si el párrafo ya no está o si está oculto por reportes", async () => {
    await renderList({
      items: [
        readerQuote("a", { fragmentMissing: true }),
        readerQuote("b", { isHidden: true }),
      ],
      next: null,
    });
    expect(
      within(article("Fragmento a")).getByText(
        /No encontramos este fragmento/u,
      ),
    ).toBeInTheDocument();
    const hidden = within(article("Fragmento b"));
    expect(hidden.getByText(HIDDEN_QUOTE_NOTICE)).toBeInTheDocument();
    expect(hidden.queryByText(/Me gusta/u)).toBeNull();
  });

  it("sin Quotes muestra el texto vacío", async () => {
    await renderList(page());
    expect(screen.getByText("Sin Quotes")).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
  });
});

describe("Me gusta con su número", () => {
  it("sin sesión lleva a entrar y vuelve al perfil", async () => {
    await renderList(page("a"), { viewer: ANONYMOUS });
    expect(
      screen.getByRole("link", { name: "Me gusta. Entra para dar Me gusta" }),
    ).toHaveAttribute("href", "/es/entrar?siguiente=%2F%40lucia");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("cambia el número y se queda guardado", async () => {
    const { user, value } = await renderList(
      { items: [readerQuote("a", { likeCount: 2 })], next: null },
      { viewer: member() },
    );
    await user.click(screen.getByRole("button", { name: "Me gusta · 2" }));

    expect(value.toggleQuoteLike).toHaveBeenCalledWith("a", true);
    const liked = await screen.findByRole("button", { name: "Me gusta · 3" });
    expect(liked).toHaveAttribute("aria-pressed", "true");

    await user.click(liked);
    expect(value.toggleQuoteLike).toHaveBeenLastCalledWith("a", false);
    expect(
      await screen.findByRole("button", { name: "Me gusta · 2" }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("si falla vuelve atrás y lo explica", async () => {
    const toggleQuoteLike = vi.fn(async () => ({
      ok: false as const,
      message: "Tu sesión terminó. Entra de nuevo.",
    }));
    const { user } = await renderList(
      { items: [readerQuote("a", { likeCount: 2 })], next: null },
      { viewer: member(), toggleQuoteLike },
    );
    await user.click(screen.getByRole("button", { name: "Me gusta · 2" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Tu sesión terminó. Entra de nuevo.",
    );
    expect(
      screen.getByRole("button", { name: "Me gusta · 2" }),
    ).toHaveAttribute("aria-pressed", "false");
  });
});

describe("Borrar y reportar", () => {
  const owner = member({ id: "lucia" });

  it("el dueño borra con confirmación y el foco va al siguiente", async () => {
    const { user, value } = await renderList(page("a", "b"), {
      viewer: owner,
    });
    await openMenu(user, "Fragmento a", "Borrar");
    expect(value.removeQuote).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Borrar" }));

    await waitFor(() =>
      expect(screen.queryByText("“Fragmento a”")).not.toBeInTheDocument(),
    );
    expect(value.removeQuote).toHaveBeenCalledWith("a");
    expect(article("Fragmento b")).toHaveFocus();
  });

  it("al borrar el último de la lista el foco va al anterior", async () => {
    const { user } = await renderList(page("a", "b"), { viewer: owner });
    await openMenu(user, "Fragmento b", "Borrar");
    await user.click(screen.getByRole("button", { name: "Borrar" }));

    await waitFor(() => expect(article("Fragmento a")).toHaveFocus());
  });

  it("al borrar el único el foco va al título", async () => {
    const { user } = await renderList(page("a"), { viewer: owner });
    await openMenu(user, "Fragmento a", "Borrar");
    await user.click(screen.getByRole("button", { name: "Borrar" }));

    expect(await screen.findByText("Sin Quotes")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Quotes" })).toHaveFocus();
  });

  it("cancelar no borra y devuelve el foco al menú", async () => {
    const { user, value } = await renderList(page("a"), { viewer: owner });
    await openMenu(user, "Fragmento a", "Borrar");
    await user.keyboard("{Escape}");

    expect(value.removeQuote).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: /^Más acciones/u }),
    ).toHaveFocus();
  });

  it("los demás reportan y reciben las gracias", async () => {
    const { user, value } = await renderList(page("a"), { viewer: member() });
    await openMenu(user, "Fragmento a", "Reportar");
    await user.click(screen.getByRole("button", { name: "Reportar" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Gracias. Lo revisaremos.",
    );
    expect(value.reportQuote).toHaveBeenCalledWith("a");
    expect(screen.getByText("“Fragmento a”")).toBeInTheDocument();
  });

  it("si no se puede borrar lo explica y el Quote sigue", async () => {
    const removeQuote = vi.fn(async () => ({
      ok: false as const,
      message: "Ya no está disponible o no puedes cambiarlo.",
    }));
    const { user } = await renderList(page("a"), {
      viewer: owner,
      removeQuote,
    });
    await openMenu(user, "Fragmento a", "Borrar");
    await user.click(screen.getByRole("button", { name: "Borrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ya no está disponible o no puedes cambiarlo.",
    );
    expect(screen.getByText("“Fragmento a”")).toBeInTheDocument();
  });
});

describe("Ver más", () => {
  const moreButton = () => screen.getByRole("button", { name: "Ver más" });

  it("añade la página siguiente con sus Me gusta y enfoca el primero nuevo", async () => {
    loadPage.mockResolvedValueOnce({
      ok: true,
      page: page("c", "d"),
      likedQuoteIds: ["d"],
    });
    const { user } = await renderList(
      { ...page("a", "b"), next: CURSOR },
      { viewer: member(), likedQuoteIds: ["a"] },
    );
    await user.click(moreButton());

    await waitFor(() => expect(article("Fragmento c")).toHaveFocus());
    expect(loadPage).toHaveBeenCalledWith(CURSOR);
    expect(screen.getAllByRole("article")).toHaveLength(4);
    expect(screen.queryByRole("button", { name: "Ver más" })).toBeNull();
    expect(
      screen
        .getAllByRole("button", { name: /^Me gusta/u })
        .map((button) => button.getAttribute("aria-pressed")),
    ).toEqual(["true", "false", "false", "true"]);
  });

  it("si no trae Quotes nuevos el foco va a la lista", async () => {
    loadPage.mockResolvedValueOnce({
      ok: true,
      page: page(),
      likedQuoteIds: [],
    });
    const { user } = await renderList({ ...page("a"), next: CURSOR });
    await user.click(moreButton());

    await waitFor(() => expect(screen.getByRole("list")).toHaveFocus());
  });

  it("si falla lo explica y deja reintentar", async () => {
    loadPage.mockResolvedValueOnce({ ok: false, message: QUOTE_LIST_FAILED });
    const { user } = await renderList({ ...page("a"), next: CURSOR });
    await user.click(moreButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      QUOTE_LIST_FAILED,
    );
    expect(moreButton()).toHaveFocus();
  });
});
