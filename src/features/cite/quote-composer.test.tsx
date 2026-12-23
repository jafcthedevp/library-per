import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ANONYMOUS, member } from "@/test/community";
import { renderSettled } from "@/test/render-settled";
import {
  CITE_MESSAGES,
  type CiteSelection,
  type PublishQuoteState,
} from "@/features/cite/cite-model";
import { QuoteComposer } from "@/features/cite/quote-composer";
import type { Viewer } from "@/lib/domain/types";
import { SITE_NAME } from "@/lib/site";

const READY: CiteSelection = { kind: "ready", text: "Una frase inolvidable" };
const CITE_HREF = "/libros/libro-01/leer/3/citar?texto=Una+frase+inolvidable";
const PUBLISH = `Publicar en ${SITE_NAME}`;

function mockPublish(
  result: PublishQuoteState = { status: "published" },
): ReturnType<
  typeof vi.fn<
    (
      previous: PublishQuoteState,
      formData: FormData,
    ) => Promise<PublishQuoteState>
  >
> {
  return vi.fn(async () => result);
}

async function renderComposer({
  selection = READY,
  viewer = member(),
  publishQuote = mockPublish(),
}: {
  selection?: CiteSelection;
  viewer?: Viewer;
  publishQuote?: ReturnType<typeof mockPublish>;
} = {}) {
  await renderSettled(
    <QuoteComposer
      bookSlug="libro-01"
      bookTitle="Mi libro"
      chapterNumber={3}
      selection={selection}
      viewer={Promise.resolve(viewer)}
      publishQuote={publishQuote}
    />,
  );
  return { user: userEvent.setup(), publishQuote };
}

const publishButton = () => screen.getByRole("button", { name: PUBLISH });

describe("Citar un fragmento", () => {
  it("muestra la frase seleccionada en el texto y en la tarjeta", async () => {
    await renderComposer();

    expect(screen.getByText("Una frase inolvidable")).toBeInTheDocument();
    expect(screen.getByText("“Una frase inolvidable”")).toBeInTheDocument();
    expect(screen.getByText("Mi libro · Cap. 3")).toBeInTheDocument();
  });

  it("sin frase invita a volver al capítulo y no deja publicar", async () => {
    await renderComposer({ selection: { kind: "empty" } });

    expect(
      screen.getByRole("link", { name: "Vuelve al capítulo" }),
    ).toHaveAttribute("href", "/es/libros/libro-01/leer/3");
    expect(screen.getByText("“Tu frase aparecerá aquí”")).toBeInTheDocument();
    expect(publishButton()).toBeDisabled();
  });

  it.each([
    ["too-long", /pasa de 280 caracteres/u],
    ["not-found", /no está tal cual en un párrafo/u],
  ] as const)(
    "si la frase no se puede publicar (%s) dice por qué antes de intentarlo",
    async (kind, reason) => {
      await renderComposer({ selection: { kind, text: "Una frase" } });

      expect(publishButton()).toBeDisabled();
      expect(publishButton()).toHaveAccessibleDescription(reason);
      expect(
        screen.getByRole("link", { name: "Vuelve al capítulo" }),
      ).toBeInTheDocument();
    },
  );

  it("cambia el color de la tarjeta", async () => {
    const { user } = await renderComposer();

    expect(screen.getByRole("button", { name: "Vino" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(screen.getByRole("button", { name: "Índigo" }));

    expect(screen.getByRole("button", { name: "Índigo" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Vino" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });
});

describe("Publicar la cita", () => {
  it("envía la frase, el color y el comentario, y enlaza al perfil", async () => {
    const { user, publishQuote } = await renderComposer();

    await user.click(screen.getByRole("button", { name: "Verde azulado" }));
    await user.type(
      screen.getByRole("textbox", { name: /Tu comentario/u }),
      "Me hizo pensar",
    );
    expect(screen.getByText("14/280 caracteres")).toBeInTheDocument();
    await user.click(publishButton());

    const notice = await screen.findByRole("status");
    expect(notice).toHaveTextContent("Quote publicado.");
    expect(notice).toHaveFocus();
    expect(
      screen.getByRole("link", { name: "Ver en tu perfil" }),
    ).toHaveAttribute("href", "/es/@ana_p");
    expect(screen.queryByRole("button", { name: PUBLISH })).toBeNull();

    const formData = publishQuote.mock.calls[0]?.[1];
    expect(formData && Object.fromEntries(formData)).toEqual({
      bookSlug: "libro-01",
      chapterNumber: "3",
      text: "Una frase inolvidable",
      color: "verde-azulado",
      note: "Me hizo pensar",
    });
  });

  it("si falla lo explica y conserva lo escrito", async () => {
    const { user } = await renderComposer({
      publishQuote: mockPublish({
        status: "error",
        message: CITE_MESSAGES.duplicate,
      }),
    });
    const note = screen.getByRole("textbox", { name: /Tu comentario/u });
    await user.type(note, "Otra vez");
    await user.click(publishButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ya publicaste este Quote.",
    );
    expect(note).toHaveValue("Otra vez");
    await waitFor(() => expect(note).toHaveFocus());
    expect(publishButton()).toBeEnabled();
  });

  it("sin sesión lleva a entrar y vuelve a Citar con la misma frase", async () => {
    const { publishQuote } = await renderComposer({ viewer: ANONYMOUS });

    const link = screen.getByRole("link", {
      name: `Entra para publicar en ${SITE_NAME}`,
    });
    expect(link).toHaveAttribute(
      "href",
      `/es/entrar?siguiente=${encodeURIComponent(CITE_HREF)}`,
    );
    expect(screen.queryByRole("button", { name: PUBLISH })).toBeNull();
    expect(publishQuote).not.toHaveBeenCalled();
  });

  it("sin @usuario lleva a completar la cuenta y vuelve con la misma frase", async () => {
    await renderComposer({ viewer: member({ username: null }) });

    expect(
      screen.getByRole("link", { name: "Completa tu cuenta para publicar" }),
    ).toHaveAttribute(
      "href",
      `/es/cuenta/completar?siguiente=${encodeURIComponent(CITE_HREF)}`,
    );
  });
});
