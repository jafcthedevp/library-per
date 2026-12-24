import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Viewer } from "@/lib/domain/types";
import { es } from "@/lib/i18n/dictionaries/es";
import { ANONYMOUS, member, mockToggleQuoteLike } from "@/test/community";
import { deferred } from "@/test/deferred";
import { BOOK_A_ID, feedItem, readerFeedItem } from "@/test/feed";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import {
  QuoteFeed,
  type FeedActions,
  type LoadFeedPage,
} from "@/features/quotes/quote-feed";
import type {
  FeedItem,
  FeedPageResult,
} from "@/features/quotes/quote-feed-model";
import type { ToggleQuoteLike } from "@/features/quotes/quote-like-button";

const navigation = vi.hoisted(() => ({
  pathname: "/es/quotes",
  back: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ back: navigation.back }),
}));

const items = [feedItem(1, "a"), feedItem(2, "b"), feedItem(3, "a")];

interface FeedOptions {
  feed?: readonly FeedItem[];
  hasMore?: boolean;
  viewer?: Viewer;
  likedQuoteIds?: readonly string[];
  toggleQuoteLike?: ToggleQuoteLike;
  loadPage?: LoadFeedPage;
  actions?: Partial<FeedActions>;
  inviteToPickGenres?: boolean;
}

function okAction() {
  return vi.fn(async (): Promise<CommunityActionResult> => ({ ok: true }));
}

function mockActions(overrides: Partial<FeedActions> = {}): FeedActions {
  return {
    dismiss: okAction(),
    undoDismiss: okAction(),
    mute: okAction(),
    report: okAction(),
    ...overrides,
  };
}

function mockLoadPage(result: FeedPageResult = emptyPage()) {
  return vi.fn<LoadFeedPage>(async () => result);
}

function emptyPage(): FeedPageResult {
  return { ok: true, page: { items: [], hasMore: false }, likedQuoteIds: [] };
}

function renderFeed({
  feed = items,
  hasMore = false,
  viewer = ANONYMOUS,
  likedQuoteIds = [],
  toggleQuoteLike = mockToggleQuoteLike(),
  loadPage = mockLoadPage(),
  actions = {},
  inviteToPickGenres = false,
}: FeedOptions = {}) {
  render(
    <QuoteFeed
      texts={es}
      viewer={viewer}
      firstPage={{ items: feed, hasMore }}
      likedQuoteIds={likedQuoteIds}
      inviteToPickGenres={inviteToPickGenres}
      toggleQuoteLike={toggleQuoteLike}
      loadPage={loadPage}
      actions={mockActions(actions)}
    />,
  );
}

const like = () => screen.getByRole("button", { name: "Me gusta" });
const next = () => screen.getByRole("button", { name: "Quote siguiente" });
const readLink = () => screen.getByRole("link", { name: "Leer este capítulo" });

describe("Feed de Quotes", () => {
  it("muestra el primer fragmento con su motivo y enlaza a su ancla", () => {
    renderFeed();

    expect(screen.getByText("“Fragmento 1”")).toBeInTheDocument();
    expect(screen.getByText("Destacado por el autor")).toBeInTheDocument();
    expect(readLink()).toHaveAttribute("href", "/es/libros/a/leer/1#quote-q-1");
    expect(screen.getByText(/Quote 1 de 3/u)).toBeInTheDocument();
  });

  it("mientras hay más páginas no muestra el total", () => {
    renderFeed({ hasMore: true });
    expect(screen.getByText("Quote 1")).toBeInTheDocument();
  });

  it("un Quote de lectora muestra quién lo publicó, su nota y lleva a la frase", () => {
    renderFeed({ feed: [readerFeedItem(1)] });

    expect(screen.getByText("Porque sigues a @ana")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "@ana" })).toHaveAttribute(
      "href",
      "/es/@ana",
    );
    expect(screen.getByText("Me encantó")).toBeInTheDocument();
    expect(readLink()).toHaveAttribute(
      "href",
      "/es/libros/a/leer/1#:~:text=Fragmento%201",
    );
  });

  it("si el párrafo del Quote cambió, lo avisa y enlaza al inicio del capítulo", () => {
    renderFeed({ feed: [{ ...feedItem(1), fragmentMissing: true }] });

    expect(
      screen.getByText(
        "No encontramos este fragmento: el párrafo original se editó o se eliminó.",
      ),
    ).toBeVisible();
    expect(readLink()).toHaveAttribute("href", "/es/libros/a/leer/1");
  });

  it("al final ya no da la vuelta: lo dice y mueve el foco al aviso", async () => {
    const user = userEvent.setup();
    renderFeed();
    await user.click(next());
    expect(screen.getByText("“Fragmento 2”")).toBeInTheDocument();
    await user.click(next());
    await user.click(next());

    const end = screen.getByRole("heading", {
      name: "Ya viste todos los Quotes por ahora",
    });
    expect(end).toHaveFocus();
    expect(
      screen.getByRole("link", { name: "Ver los de quienes sigues" }),
    ).toHaveAttribute("href", "/es/quotes/siguiendo");
    expect(
      screen.getByRole("link", { name: "Ir a los libros" }),
    ).toHaveAttribute("href", "/es");
  });

  it("cerca del final pide la página siguiente con lo ya visto", async () => {
    const user = userEvent.setup();
    const loadPage = mockLoadPage({
      ok: true,
      page: { items: [feedItem(4), feedItem(5)], hasMore: false },
      likedQuoteIds: [],
    });
    renderFeed({ hasMore: true, loadPage });

    await user.click(next());
    expect(loadPage).toHaveBeenCalledWith(["q-1", "q-2", "q-3"], null);

    await user.click(next());
    await user.click(next());
    expect(await screen.findByText("“Fragmento 4”")).toBeInTheDocument();
    expect(screen.getByText(/Quote 4 de 5/u)).toBeInTheDocument();
  });

  it("si llega al último mientras carga, espera y avanza al llegar la página", async () => {
    const user = userEvent.setup();
    const pending = deferred<FeedPageResult>();
    const loadPage = vi.fn<LoadFeedPage>(() => pending.promise);
    renderFeed({ feed: [feedItem(1)], hasMore: true, loadPage });

    await user.click(next());
    expect(next()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Cargando más Quotes…",
    );
    await user.click(next());
    expect(loadPage).toHaveBeenCalledTimes(1);

    pending.resolve({
      ok: true,
      page: { items: [feedItem(2)], hasMore: false },
      likedQuoteIds: [],
    });
    expect(await screen.findByText("“Fragmento 2”")).toBeInTheDocument();
  });

  it("si la página no carga, lo explica y se queda donde estaba", async () => {
    const user = userEvent.setup();
    const loadPage = mockLoadPage({
      ok: false,
      message: "No pudimos cargar más Quotes. Inténtalo de nuevo.",
    });
    renderFeed({ feed: [feedItem(1)], hasMore: true, loadPage });

    await user.click(next());
    expect(await screen.findByRole("status")).toHaveTextContent(
      "No pudimos cargar más Quotes. Inténtalo de nuevo.",
    );
    expect(screen.getByText("“Fragmento 1”")).toBeInTheDocument();
  });

  it("Este libro empieza por el Quote actual, pide el resto y no muestra el motivo", async () => {
    const user = userEvent.setup();
    const loadPage = mockLoadPage({
      ok: true,
      page: { items: [feedItem(7, "a")], hasMore: false },
      likedQuoteIds: [],
    });
    renderFeed({ loadPage });

    await user.click(screen.getByRole("button", { name: "Este libro" }));
    expect(loadPage).toHaveBeenCalledWith(["q-1"], BOOK_A_ID);
    expect(screen.getByText("“Fragmento 1”")).toBeInTheDocument();
    expect(
      screen.queryByText("Destacado por el autor"),
    ).not.toBeInTheDocument();

    await waitFor(() =>
      expect(screen.getByText(/Quote 1 de 2/u)).toBeInTheDocument(),
    );
    await user.click(next());
    expect(screen.getByText("“Fragmento 7”")).toBeInTheDocument();
    await user.click(next());
    expect(
      screen.getByRole("heading", {
        name: "Ya viste todos los Quotes de este libro",
      }),
    ).toHaveFocus();
  });

  it("al volver a Para ti sigue en el Quote donde estaba", async () => {
    const user = userEvent.setup();
    renderFeed();
    await user.click(next());
    await user.click(screen.getByRole("button", { name: "Este libro" }));
    await user.click(screen.getByRole("button", { name: "Para ti" }));
    expect(screen.getByText("“Fragmento 2”")).toBeInTheDocument();
  });

  it("Siguiendo es otra página, entre Para ti y Este libro", () => {
    renderFeed();
    const tabs = within(screen.getByRole("group", { name: "Qué Quotes ver" }));
    expect(tabs.getByRole("link", { name: "Siguiendo" })).toHaveAttribute(
      "href",
      "/es/quotes/siguiendo",
    );
    expect(tabs.getByRole("button", { name: "Para ti" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("el enlace Citar lleva el texto del fragmento", () => {
    renderFeed();
    expect(screen.getByRole("link", { name: "Citar" })).toHaveAttribute(
      "href",
      "/es/libros/a/leer/1/citar?texto=Fragmento+1",
    );
  });

  it("muestra un estado vacío si no hay Quotes", () => {
    renderFeed({ feed: [] });
    expect(
      screen.getByText("Todavía no hay Quotes publicados."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a la galería" }),
    ).toHaveAttribute("href", "/es");
    expect(
      screen.getByRole("link", { name: "Ver los de quienes sigues" }),
    ).toHaveAttribute("href", "/es/quotes/siguiendo");
  });
});

describe("Avanzar y volver", () => {
  const previous = () => screen.getByRole("button", { name: "Quote anterior" });

  it("en el primero no hay anterior; en el segundo, vuelve al primero", async () => {
    const user = userEvent.setup();
    renderFeed();
    expect(
      screen.queryByRole("button", { name: "Quote anterior" }),
    ).not.toBeInTheDocument();

    await user.click(next());
    expect(next()).toHaveFocus();
    await user.click(previous());

    // El botón pulsado ya no existe: el foco va al Quote.
    expect(screen.getByText("“Fragmento 1”").parentElement).toHaveFocus();
  });

  it("las flechas avanzan y vuelven, y se anuncia el Quote nuevo", async () => {
    const user = userEvent.setup();
    renderFeed();

    await user.keyboard("{ArrowRight}");
    expect(screen.getByText("“Fragmento 2”")).toBeInTheDocument();
    expect(screen.getByText("Fragmento 2 Libro b")).toHaveAttribute(
      "aria-live",
      "polite",
    );
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByText("“Fragmento 1”")).toBeInTheDocument();
  });

  it("las flechas no actúan al escribir ni con el menú abierto", async () => {
    const user = userEvent.setup();
    renderFeed({ viewer: member() });
    const field = document.createElement("textarea");
    document.body.append(field);

    field.focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByText("“Fragmento 1”")).toBeInTheDocument();
    field.remove();

    await user.click(
      screen.getByRole("button", { name: "Más opciones del Quote" }),
    );
    await user.keyboard("{ArrowRight}");
    expect(screen.getByText("“Fragmento 1”")).toBeInTheDocument();
  });

  it("desde el final se vuelve al último", async () => {
    const user = userEvent.setup();
    renderFeed({ feed: [feedItem(1)] });
    await user.click(next());
    await user.click(previous());
    expect(screen.getByText("“Fragmento 1”").parentElement).toHaveFocus();
  });
});

describe("Comentarios junto al feed", () => {
  afterEach(() => {
    navigation.pathname = "/es/quotes";
    navigation.back.mockClear();
  });

  it("Comentar lleva a la dirección de sus comentarios", () => {
    renderFeed();
    expect(screen.getByRole("link", { name: "Comentar" })).toHaveAttribute(
      "href",
      "/es/quotes/q-1/comentarios",
    );
  });

  it("cambiar de Quote con el panel abierto lo cierra", async () => {
    const user = userEvent.setup();
    navigation.pathname = "/es/quotes/q-1/comentarios";
    renderFeed();

    await user.keyboard("{ArrowRight}");

    expect(navigation.back).toHaveBeenCalledTimes(1);
    expect(screen.getByText("“Fragmento 2”")).toBeInTheDocument();
  });

  it("sin panel, cambiar de Quote no navega", async () => {
    const user = userEvent.setup();
    renderFeed();
    await user.click(next());
    expect(navigation.back).not.toHaveBeenCalled();
  });
});

describe("Me gusta de un Quote", () => {
  it("sin sesión es un enlace para entrar", () => {
    renderFeed();
    expect(
      screen.getByRole("link", { name: "Me gusta. Entra para dar Me gusta" }),
    ).toHaveAttribute("href", "/es/entrar?siguiente=%2Fquotes");
  });

  it("marca al instante solo el fragmento actual", async () => {
    const user = userEvent.setup();
    const pending = deferred<CommunityActionResult>();
    const toggleQuoteLike = mockToggleQuoteLike();
    toggleQuoteLike.mockReturnValue(pending.promise);
    renderFeed({ viewer: member(), toggleQuoteLike });

    await user.click(like());
    expect(toggleQuoteLike).toHaveBeenCalledWith("q-1", true);
    expect(like()).toHaveAttribute("aria-pressed", "true");

    await user.click(next());
    expect(like()).toHaveAttribute("aria-pressed", "false");
    pending.resolve({ ok: true });
  });

  it("lo guardado se recuerda al volver al Quote", async () => {
    const user = userEvent.setup();
    renderFeed({ viewer: member() });

    await user.click(like());
    await waitFor(() => expect(like()).toHaveAttribute("aria-pressed", "true"));
    await user.click(screen.getByRole("button", { name: "Este libro" }));
    expect(like()).toHaveAttribute("aria-pressed", "true");
  });

  it("un Me gusta guardado se muestra marcado y al pulsarlo se quita", async () => {
    const user = userEvent.setup();
    const toggleQuoteLike = mockToggleQuoteLike();
    renderFeed({ viewer: member(), likedQuoteIds: ["q-1"], toggleQuoteLike });

    expect(like()).toHaveAttribute("aria-pressed", "true");
    await user.click(like());
    expect(toggleQuoteLike).toHaveBeenCalledWith("q-1", false);
  });

  it("los Me gusta de una página nueva llegan con ella", async () => {
    const user = userEvent.setup();
    const loadPage = mockLoadPage({
      ok: true,
      page: { items: [feedItem(2)], hasMore: false },
      likedQuoteIds: ["q-2"],
    });
    renderFeed({
      feed: [feedItem(1)],
      hasMore: true,
      viewer: member(),
      loadPage,
    });

    await user.click(next());
    expect(await screen.findByText("“Fragmento 2”")).toBeInTheDocument();
    expect(like()).toHaveAttribute("aria-pressed", "true");
  });

  it("si falla vuelve atrás y lo explica", async () => {
    const user = userEvent.setup();
    const toggleQuoteLike = mockToggleQuoteLike();
    toggleQuoteLike.mockResolvedValue({
      ok: false,
      message: "Tu sesión terminó. Entra de nuevo.",
    });
    renderFeed({ viewer: member(), toggleQuoteLike });

    await user.click(like());

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Tu sesión terminó. Entra de nuevo.",
    );
    await waitFor(() =>
      expect(like()).toHaveAttribute("aria-pressed", "false"),
    );
  });
});

describe("Menú ⋯ del feed", () => {
  const luis = member({ id: "luis", username: "luis" });
  const menu = () =>
    screen.getByRole("button", { name: "Más opciones del Quote" });

  it("sin sesión no hay menú", () => {
    renderFeed({ feed: [readerFeedItem(1)] });
    expect(
      screen.queryByRole("button", { name: "Más opciones del Quote" }),
    ).not.toBeInTheDocument();
  });

  it("en un destacado ofrece No me interesa y Reportar, sin silenciar", async () => {
    const user = userEvent.setup();
    renderFeed({ viewer: luis });

    await user.click(menu());

    expect(menu()).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("button", { name: "No me interesa" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Reportar" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /No ver Quotes de/u }),
    ).not.toBeInTheDocument();
  });

  it("No me interesa lo cambia por Deshacer y lo guarda", async () => {
    const user = userEvent.setup();
    const dismiss = okAction();
    renderFeed({ viewer: luis, actions: { dismiss } });

    await user.click(menu());
    await user.click(screen.getByRole("button", { name: "No me interesa" }));

    expect(screen.getByText("No verás este Quote.")).toBeInTheDocument();
    expect(screen.queryByText("“Fragmento 1”")).not.toBeInTheDocument();
    expect(dismiss).toHaveBeenCalledWith("q-1");
    expect(
      screen.getByText("No verás este Quote.").parentElement,
    ).toHaveFocus();
  });

  it("Deshacer lo devuelve y enfoca el Quote", async () => {
    const user = userEvent.setup();
    const undoDismiss = okAction();
    renderFeed({ viewer: luis, actions: { undoDismiss } });

    await user.click(menu());
    await user.click(screen.getByRole("button", { name: "No me interesa" }));
    await user.click(screen.getByRole("button", { name: "Deshacer" }));

    expect(undoDismiss).toHaveBeenCalledWith("q-1");
    const quote = await screen.findByText("“Fragmento 1”");
    expect(quote.parentElement).toHaveFocus();
  });

  it("Deshacer funciona aunque No me interesa se esté guardando", async () => {
    const user = userEvent.setup();
    const saving = deferred<CommunityActionResult>();
    const dismiss = vi.fn(() => saving.promise);
    const undoDismiss = okAction();
    renderFeed({ viewer: luis, actions: { dismiss, undoDismiss } });

    await user.click(menu());
    await user.click(screen.getByRole("button", { name: "No me interesa" }));
    await user.click(screen.getByRole("button", { name: "Deshacer" }));

    expect(undoDismiss).toHaveBeenCalledWith("q-1");
    expect(await screen.findByText("“Fragmento 1”")).toBeInTheDocument();
    saving.resolve({ ok: true });
  });

  it("si No me interesa falla, vuelve el Quote y lo explica", async () => {
    const user = userEvent.setup();
    const dismiss = vi.fn(async (): Promise<CommunityActionResult> => ({
      ok: false,
      message: "Tu sesión terminó. Entra de nuevo.",
    }));
    renderFeed({ viewer: luis, actions: { dismiss } });

    await user.click(menu());
    await user.click(screen.getByRole("button", { name: "No me interesa" }));

    expect(
      await screen.findByText("Tu sesión terminó. Entra de nuevo."),
    ).toBeInTheDocument();
    expect(screen.getByText("“Fragmento 1”")).toBeInTheDocument();
  });

  it("silenciar pide confirmación, quita sus Quotes y sigue en el siguiente", async () => {
    const user = userEvent.setup();
    const mute = okAction();
    renderFeed({
      viewer: luis,
      feed: [readerFeedItem(1), readerFeedItem(2), feedItem(3, "a")],
      actions: { mute },
    });

    await user.click(menu());
    await user.click(
      screen.getByRole("button", { name: "No ver Quotes de @ana" }),
    );
    const strip = screen.getByRole("group", { name: /No ver Quotes de @ana/u });
    expect(
      within(strip).getByRole("button", { name: "Cancelar" }),
    ).toHaveFocus();
    await user.click(within(strip).getByRole("button", { name: "Silenciar" }));

    expect(mute).toHaveBeenCalledWith("ana");
    expect(await screen.findByText("“Fragmento 3”")).toBeInTheDocument();
    expect(screen.getByText("Ya no verás Quotes de @ana.")).toBeInTheDocument();
    expect(screen.getByText(/Quote 1 de 1/u)).toBeInTheDocument();
    expect(screen.getByText("“Fragmento 3”").parentElement).toHaveFocus();
  });

  it("si al silenciar no queda nada cargado, pide la página siguiente", async () => {
    const user = userEvent.setup();
    const loadPage = mockLoadPage({
      ok: true,
      page: { items: [feedItem(5, "a")], hasMore: false },
      likedQuoteIds: [],
    });
    renderFeed({
      viewer: luis,
      feed: [readerFeedItem(1)],
      hasMore: true,
      loadPage,
    });

    await user.click(menu());
    await user.click(
      screen.getByRole("button", { name: "No ver Quotes de @ana" }),
    );
    await user.click(screen.getByRole("button", { name: "Silenciar" }));

    expect(loadPage).toHaveBeenCalledWith([], null);
    expect(await screen.findByText("“Fragmento 5”")).toBeInTheDocument();
  });

  it("cancelar devuelve el foco al menú", async () => {
    const user = userEvent.setup();
    renderFeed({ viewer: luis, feed: [readerFeedItem(1)] });

    await user.click(menu());
    await user.click(
      screen.getByRole("button", { name: "No ver Quotes de @ana" }),
    );
    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(menu()).toHaveFocus();
    expect(
      screen.queryByRole("group", { name: /No ver Quotes/u }),
    ).not.toBeInTheDocument();
  });

  it("reportar confirma y agradece", async () => {
    const user = userEvent.setup();
    const report = okAction();
    renderFeed({ viewer: luis, actions: { report } });

    await user.click(menu());
    await user.click(screen.getByRole("button", { name: "Reportar" }));
    const strip = screen.getByRole("group", {
      name: /¿Reportar este Quote\?/u,
    });
    await user.click(within(strip).getByRole("button", { name: "Reportar" }));

    expect(report).toHaveBeenCalledWith("q-1");
    expect(
      await screen.findByText("Gracias. Lo revisaremos."),
    ).toBeInTheDocument();
    expect(menu()).toHaveFocus();
  });
});

describe("Invitación de géneros", () => {
  afterEach(() => window.sessionStorage.clear());

  const invite = () =>
    screen.queryByRole("link", {
      name: "Elige hasta 3 géneros para afinar Para ti",
    });

  it("lleva a los géneros de Editar perfil", () => {
    renderFeed({ viewer: member(), inviteToPickGenres: true });
    expect(invite()).toHaveAttribute("href", "/es/cuenta/perfil#generos");
  });

  it("sin invitación no aparece", () => {
    renderFeed({ viewer: member() });
    expect(invite()).not.toBeInTheDocument();
  });

  it("no se muestra en Este libro", async () => {
    const user = userEvent.setup();
    renderFeed({ viewer: member(), inviteToPickGenres: true });

    await user.click(screen.getByRole("button", { name: "Este libro" }));

    expect(invite()).not.toBeInTheDocument();
  });

  it("al cerrarla el foco va al Quote y no vuelve en esta visita", async () => {
    const user = userEvent.setup();
    renderFeed({ viewer: member(), inviteToPickGenres: true });

    await user.click(
      screen.getByRole("button", { name: "Cerrar la invitación" }),
    );

    expect(invite()).not.toBeInTheDocument();
    expect(screen.getByText("“Fragmento 1”").parentElement).toHaveFocus();

    cleanup();
    renderFeed({ viewer: member(), inviteToPickGenres: true });
    expect(invite()).not.toBeInTheDocument();
  });
});
