import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ChapterContent } from "@/features/reader/chapter-content";

describe("ChapterContent", () => {
  it("muestra cada verso de una estrofa en su propia línea", () => {
    const { container } = render(
      <ChapterContent
        formatted={false}
        blocks={[
          {
            kind: "verse",
            lines: ["Hay golpes en la vida,", "tan fuertes… ¡Yo no sé!"],
          },
          { kind: "paragraph", text: "Un párrafo de prosa." },
        ]}
      />,
    );

    const stanza = screen.getByText("Hay golpes en la vida,").closest("p");
    expect(stanza).not.toBeNull();
    expect(stanza?.textContent).toBe(
      "Hay golpes en la vida,tan fuertes… ¡Yo no sé!",
    );
    expect(screen.getByText("tan fuertes… ¡Yo no sé!")).toHaveClass("block");
    expect(screen.getByText("Un párrafo de prosa.")).toBeInTheDocument();
    expect(container.querySelectorAll("p")).toHaveLength(2);
  });

  it("muestra el separador de escena como una pausa entre párrafos", () => {
    render(
      <ChapterContent
        formatted={false}
        blocks={[
          { kind: "paragraph", text: "Antes." },
          { kind: "scene-break" },
          { kind: "paragraph", text: "Después." },
        ]}
      />,
    );

    const separator = screen.getByRole("separator");
    expect(separator.previousElementSibling).toHaveTextContent("Antes.");
    expect(separator.nextElementSibling).toHaveTextContent("Después.");
  });

  it("muestra las secciones del capítulo como subtítulos", () => {
    render(
      <ChapterContent
        formatted={false}
        blocks={[
          { kind: "heading", text: "II" },
          { kind: "paragraph", text: "Texto de la sección." },
        ]}
      />,
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "II" }),
    ).toBeInTheDocument();
  });

  it("en un libro propio muestra la negrita y la cursiva sin sus marcas", () => {
    const { container } = render(
      <ChapterContent
        formatted
        blocks={[
          { kind: "paragraph", text: "Era **muy** tarde y *nadie* llamó." },
        ]}
      />,
    );

    expect(container.querySelector("strong")).toHaveTextContent("muy");
    expect(container.querySelector("em")).toHaveTextContent("nadie");
    expect(container.querySelector("p")).toHaveTextContent(
      "Era muy tarde y nadie llamó.",
    );
  });

  it("en un clásico muestra los asteriscos tal cual", () => {
    const { container } = render(
      <ChapterContent
        formatted={false}
        blocks={[
          { kind: "paragraph", text: "La señora de*** y el señor de***." },
        ]}
      />,
    );

    expect(container.querySelector("strong, em")).toBeNull();
    expect(container.querySelector("p")).toHaveTextContent(
      "La señora de*** y el señor de***.",
    );
  });

  it("marca el Quote con su ancla para llegar desde el feed", () => {
    const { container } = render(
      <ChapterContent
        formatted={false}
        blocks={[{ kind: "quote", quoteId: "q-1", text: "Una frase." }]}
      />,
    );
    expect(container.querySelector("#quote-q-1")).toHaveTextContent(
      "Una frase.",
    );
  });
});
