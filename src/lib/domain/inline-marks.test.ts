import { describe, expect, it } from "vitest";

import {
  parseInlineMarks,
  type InlineSegment,
} from "@/lib/domain/inline-marks";

const text = (value: string): InlineSegment => ({ kind: "text", text: value });
const strong = (...children: InlineSegment[]): InlineSegment => ({
  kind: "strong",
  children,
});
const em = (...children: InlineSegment[]): InlineSegment => ({
  kind: "em",
  children,
});

describe("parseInlineMarks", () => {
  it("sin marcas devuelve el texto en un solo segmento", () => {
    expect(parseInlineMarks("Hola, mundo.")).toEqual([text("Hola, mundo.")]);
    expect(parseInlineMarks("")).toEqual([]);
  });

  it("reconoce negrita, cursiva y ambas", () => {
    expect(parseInlineMarks("Era **muy** tarde")).toEqual([
      text("Era "),
      strong(text("muy")),
      text(" tarde"),
    ]);
    expect(parseInlineMarks("Era *muy* tarde")).toEqual([
      text("Era "),
      em(text("muy")),
      text(" tarde"),
    ]);
    expect(parseInlineMarks("***Nunca***.")).toEqual([
      em(strong(text("Nunca"))),
      text("."),
    ]);
  });

  it("anida una marca dentro de otra", () => {
    expect(parseInlineMarks("**dijo *no* dos veces**")).toEqual([
      strong(text("dijo "), em(text("no")), text(" dos veces")),
    ]);
    expect(parseInlineMarks("**dijo *no***")).toEqual([
      strong(text("dijo "), em(text("no"))),
    ]);
    expect(parseInlineMarks("*un **sí** rotundo*")).toEqual([
      em(text("un "), strong(text("sí")), text(" rotundo")),
    ]);
  });

  it("acepta marcas dentro de una palabra", () => {
    expect(parseInlineMarks("in*creí*ble")).toEqual([
      text("in"),
      em(text("creí")),
      text("ble"),
    ]);
    expect(parseInlineMarks("*a**b*")).toEqual([em(text("a")), em(text("b"))]);
  });

  it("una marca sin pareja se muestra tal cual", () => {
    expect(parseInlineMarks("Un *solo asterisco")).toEqual([
      text("Un *solo asterisco"),
    ]);
    expect(parseInlineMarks("**abre y no cierra")).toEqual([
      text("**abre y no cierra"),
    ]);
    expect(parseInlineMarks("cierra* sin abrir")).toEqual([
      text("cierra* sin abrir"),
    ]);
  });

  it("no abre si la sigue un espacio ni cierra si la precede uno", () => {
    expect(parseInlineMarks("2 * 3 * 4")).toEqual([text("2 * 3 * 4")]);
    expect(parseInlineMarks("** hola **")).toEqual([text("** hola **")]);
    expect(parseInlineMarks("*hola *")).toEqual([text("*hola *")]);
  });

  it("deja tal cual las tandas de más de tres asteriscos", () => {
    expect(parseInlineMarks("****hola****")).toEqual([text("****hola****")]);
  });

  it("con una marca abierta de más, conserva sus asteriscos sobrantes", () => {
    expect(parseInlineMarks("**a*")).toEqual([text("*"), em(text("a"))]);
    expect(parseInlineMarks("*a **b*")).toEqual([text("*a *"), em(text("b"))]);
  });

  it("los nombres ocultos de los clásicos no forman marcas", () => {
    expect(parseInlineMarks("la señora de***, viuda")).toEqual([
      text("la señora de***, viuda"),
    ]);
    expect(parseInlineMarks("don *** y doña ***")).toEqual([
      text("don *** y doña ***"),
    ]);
  });
});
