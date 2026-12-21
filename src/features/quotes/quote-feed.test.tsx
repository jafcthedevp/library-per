import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  ANONYMOUS,
  member,
  mockToggleQuoteLike,
  quoteLikesValue,
} from "@/test/community";
import { deferred } from "@/test/deferred";
import { renderSettled } from "@/test/render-settled";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import { QuoteFeed } from "@/features/quotes/quote-feed";
import type { FeedItem } from "@/features/quotes/quote-feed-model";
import type { QuoteLikesValue } from "@/features/quotes/quote-like-button";

vi.mock("next/navigation", () => ({
  usePathname: () => "/quotes",
}));

function item(n: number, bookSlug: string): FeedItem {
  return {
    quoteId: `q-${n}`,
    text: `Fragmento ${n}`,
    bookSlug,
    bookTitle: `Libro ${bookSlug}`,
    bookNumberLabel: "01",
    category: "Romance",
    chapterNumber: n,
    chapterTitle: `Capítulo ${n}`,
    coverColor: "#8C2F39",
    fragmentMissing: false,
  };
}

const items = [item(1, "a"), item(2, "b"), item(3, "a")];

async function renderFeed(
  feed: readonly FeedItem[] = items,
  likes: QuoteLikesValue = quoteLikesValue(),
) {
  await renderSettled(<QuoteFeed items={feed} likes={likes} />);
}

const like = () => screen.getByRole("button", { name: "Me gusta" });
const next = () => screen.getByRole("button", { name: "Siguiente fragmento" });

describe("Feed de Quotes", () => {
  it("muestra el primer fragmento y enlaza al capítulo en el punto exacto", async () => {
    await renderFeed();

    expect(screen.getByText("“Fragmento 1”")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Leer este capítulo" }),
    ).toHaveAttribute("href", "/libros/a/leer/1#quote-q-1");
    expect(screen.getByText(/Fragmento 1 de 3/u)).toBeInTheDocument();
  });

  it("si el párrafo del Quote cambió, lo avisa y enlaza al inicio del capítulo", async () => {
    await renderFeed([{ ...item(1, "a"), fragmentMissing: true }]);

    expect(
      screen.getByText(
        "No encontramos este fragmento: el párrafo original se editó o se eliminó.",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Leer este capítulo" }),
    ).toHaveAttribute("href", "/libros/a/leer/1");
  });

  it("avanza al siguiente fragmento y vuelve al inicio al final", async () => {
    const user = userEvent.setup();
    await renderFeed();
    await user.click(next());
    expect(screen.getByText("“Fragmento 2”")).toBeInTheDocument();
    await user.click(next());
    await user.click(next());
    expect(screen.getByText("“Fragmento 1”")).toBeInTheDocument();
  });

  it("Este libro muestra solo los fragmentos del libro actual", async () => {
    const user = userEvent.setup();
    await renderFeed();

    await user.click(screen.getByRole("button", { name: "Este libro" }));

    expect(screen.getByText(/Fragmento 1 de 2/u)).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Siguiente fragmento" }),
    );
    expect(screen.getByText("“Fragmento 3”")).toBeInTheDocument();
  });

  it("Siguiendo es otra página, entre Para ti y Este libro", async () => {
    await renderFeed();
    const tabs = within(screen.getByRole("group", { name: "Qué Quotes ver" }));
    expect(tabs.getByRole("link", { name: "Siguiendo" })).toHaveAttribute(
      "href",
      "/quotes/siguiendo",
    );
    expect(tabs.getByRole("button", { name: "Para ti" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("el enlace Citar lleva el texto del fragmento", async () => {
    await renderFeed();
    expect(screen.getByRole("link", { name: "Citar" })).toHaveAttribute(
      "href",
      "/libros/a/leer/1/citar?texto=Fragmento+1",
    );
  });

  it("muestra un estado vacío si no hay Quotes", async () => {
    await renderFeed([]);
    expect(
      screen.getByText("Todavía no hay Quotes publicados."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a la galería" }),
    ).toHaveAttribute("href", "/");
    expect(
      screen.getByRole("link", { name: "Ver los de quienes sigues" }),
    ).toHaveAttribute("href", "/quotes/siguiendo");
  });
});

describe("Me gusta de un Quote", () => {
  it("mientras se lee la sesión muestra el corazón sin acción", async () => {
    await renderFeed(items, {
      ...quoteLikesValue(),
      viewerState: new Promise(() => undefined),
    });
    expect(screen.getByText("Me gusta")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Me gusta" }),
    ).not.toBeInTheDocument();
  });

  it("sin sesión es un enlace para entrar", async () => {
    await renderFeed(items, quoteLikesValue({ viewer: ANONYMOUS }));
    expect(
      screen.getByRole("link", { name: "Me gusta. Entra para dar Me gusta" }),
    ).toHaveAttribute("href", "/entrar?siguiente=%2Fquotes");
  });

  it("marca al instante solo el fragmento actual", async () => {
    const user = userEvent.setup();
    const pending = deferred<CommunityActionResult>();
    const toggleQuoteLike = mockToggleQuoteLike();
    toggleQuoteLike.mockReturnValue(pending.promise);
    await renderFeed(
      items,
      quoteLikesValue({ viewer: member(), toggleQuoteLike }),
    );

    await user.click(like());
    expect(toggleQuoteLike).toHaveBeenCalledWith("q-1", true);
    expect(like()).toHaveAttribute("aria-pressed", "true");

    await user.click(next());
    expect(like()).toHaveAttribute("aria-pressed", "false");
    pending.resolve({ ok: true });
  });

  it("un Me gusta guardado se muestra marcado y al pulsarlo se quita", async () => {
    const user = userEvent.setup();
    const toggleQuoteLike = mockToggleQuoteLike();
    await renderFeed(
      items,
      quoteLikesValue({
        viewer: member(),
        likedQuoteIds: ["q-1"],
        toggleQuoteLike,
      }),
    );

    expect(like()).toHaveAttribute("aria-pressed", "true");
    await user.click(like());
    expect(toggleQuoteLike).toHaveBeenCalledWith("q-1", false);
  });

  it("si falla vuelve atrás y lo explica", async () => {
    const user = userEvent.setup();
    const toggleQuoteLike = mockToggleQuoteLike();
    toggleQuoteLike.mockResolvedValue({
      ok: false,
      message: "Tu sesión terminó. Entra de nuevo.",
    });
    await renderFeed(
      items,
      quoteLikesValue({ viewer: member(), toggleQuoteLike }),
    );

    await user.click(like());

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Tu sesión terminó. Entra de nuevo.",
    );
    await waitFor(() =>
      expect(like()).toHaveAttribute("aria-pressed", "false"),
    );
  });
});
