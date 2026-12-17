import { describe, expect, it } from "vitest";

import {
  extractIndexLinks,
  extractSegments,
} from "@/lib/classics/wikisource-html";

const wrap = (body: string) =>
  `<div class="mw-content-ltr mw-parser-output" lang="es">${body}</div>`;

const HEADER = `<div class="noprint ws-noexport" id="headertemplate"><a href="/wiki/Autor:Ricardo_Palma" title="Autor:Ricardo Palma">Ricardo Palma</a> Encabezado</div>
<table class="ambox"><tr><td>Aviso de mantenimiento</td></tr></table>
<style>.x{color:red}</style>`;

describe("extractSegments", () => {
  it("quita cabeceras, avisos, estilos y notas, y devuelve párrafos limpios", () => {
    const html = wrap(`${HEADER}
      <h3 class="mw-html-heading">SI HAY MUCHOS MUNDOS</h3>
      <p>Habiendo de tratar del&#160;Nuevo Mundo<sup class="reference">[1]</sup>, parece justo.</p>
      <p>&#32;</p>
      <p>Segundo  párrafo &amp; fin.</p>`);
    expect(extractSegments(html, { unwrapLines: false })).toEqual([
      { kind: "marker", source: "heading", text: "SI HAY MUCHOS MUNDOS" },
      {
        kind: "block",
        block: {
          kind: "paragraph",
          text: "Habiendo de tratar del Nuevo Mundo, parece justo.",
        },
      },
      {
        kind: "block",
        block: { kind: "paragraph", text: "Segundo párrafo & fin." },
      },
    ]);
  });

  it("convierte un poema en estrofas separadas por líneas en blanco", () => {
    const html =
      wrap(`<div class="poem"><p><span class="mw-poem-indented">Hay golpes en la vida,</span><br>
      Golpes como del odio de Dios;<br>
      <br>
      Son pocos; pero son...</p></div>`);
    expect(extractSegments(html, { unwrapLines: false })).toEqual([
      {
        kind: "block",
        block: {
          kind: "verse",
          lines: ["Hay golpes en la vida,", "Golpes como del odio de Dios;"],
        },
      },
      {
        kind: "block",
        block: { kind: "verse", lines: ["Son pocos; pero son..."] },
      },
    ]);
  });

  it("marca las líneas solo en negrita y reconstruye párrafos de texto escaneado", () => {
    const long =
      "una línea larga que llega casi al margen derecho de la página impresa";
    const html = wrap(
      `<p><b>I</b>\n</p><p>${long}\n${long}\nfin.\n–¡Roberto!\n</p>`,
    );
    expect(extractSegments(html, { unwrapLines: true })).toEqual([
      { kind: "marker", source: "bold", text: "I" },
      {
        kind: "block",
        block: { kind: "paragraph", text: `${long} ${long} fin.` },
      },
      { kind: "block", block: { kind: "paragraph", text: "–¡Roberto!" } },
    ]);
  });

  it("lee los poemas en texto preformateado, con su HTML interpretado", () => {
    const html = wrap(`<div class="verse"><pre><i>In memoriam</i>
   Mi padre duerme. Su semblante augusto
figura un apacible corazón;

   Hay soledad en el hogar;
</pre></div>`);
    expect(extractSegments(html, { unwrapLines: false })).toEqual([
      {
        kind: "block",
        block: {
          kind: "verse",
          lines: [
            "In memoriam",
            "Mi padre duerme. Su semblante augusto",
            "figura un apacible corazón;",
          ],
        },
      },
      {
        kind: "block",
        block: { kind: "verse", lines: ["Hay soledad en el hogar;"] },
      },
    ]);
  });

  it("descarta enlaces wiki sin renderizar y une el texto suelto de un contenedor", () => {
    const html = wrap(`<div><p><br></p>
[[     |<i>Poema anterior:  </i>]] <div class="ws-div">
[[     |<i>Poema siguiente:    </i>]]</div>
Texto <i>suelto</i> de la obra.</div>`);
    expect(extractSegments(html, { unwrapLines: false })).toEqual([
      {
        kind: "block",
        block: { kind: "paragraph", text: "Texto suelto de la obra." },
      },
    ]);
  });

  it("descarta enlaces wiki sin renderizar dentro de un poema", () => {
    const html = wrap(`<div class="verse"><pre>Yo nací un día
que Dios estuvo enfermo.

[[     |<i>Poema anterior:  </i>]]
[[     |<i>Poema siguiente:    </i>]]
</pre></div>`);
    expect(extractSegments(html, { unwrapLines: false })).toEqual([
      {
        kind: "block",
        block: {
          kind: "verse",
          lines: ["Yo nací un día", "que Dios estuvo enfermo."],
        },
      },
    ]);
  });

  it("quita el índice automático de la página", () => {
    const html =
      wrap(`<div id="toc" class="toc" role="navigation"><h2 id="mw-toc-heading">Índice</h2>
<ul><li><a href="#I"><span class="tocnumber">1</span> <span class="toctext">I</span></a></li></ul></div>
<h2 id="I">I</h2><p>Texto.</p>`);
    expect(extractSegments(html, { unwrapLines: false })).toEqual([
      { kind: "marker", source: "heading", text: "I" },
      { kind: "block", block: { kind: "paragraph", text: "Texto." } },
    ]);
  });

  it("marca un bloque centrado cuyo único texto está en negrita", () => {
    const html = wrap(`<div class="ws-div" style="text-align:center;">
<b>II </b></div><p>Texto.</p>`);
    expect(extractSegments(html, { unwrapLines: false })).toEqual([
      { kind: "marker", source: "bold", text: "II" },
      { kind: "block", block: { kind: "paragraph", text: "Texto." } },
    ]);
  });

  it("no confunde un párrafo con algo de negrita con un marcador", () => {
    const html = wrap(`<p>Texto con <b>negrita</b> dentro.</p>`);
    expect(extractSegments(html, { unwrapLines: false })).toEqual([
      {
        kind: "block",
        block: { kind: "paragraph", text: "Texto con negrita dentro." },
      },
    ]);
  });
});

describe("extractIndexLinks", () => {
  it("encuentra enlaces dentro de tablas y recuadros de índice", () => {
    const html = wrap(`${HEADER}
      <div class="ws-summary"><p><a href="/wiki/Aves_sin_nido/Proemio" title="Aves sin nido/Proemio">Proemio</a></p></div>
      <table><tr><td><a href="/wiki/Palla-Huarcuna" title="Palla-Huarcuna">Palla-Huarcuna</a></td></tr></table>`);
    expect(extractIndexLinks(html).map((link) => link.page)).toEqual([
      "Aves sin nido/Proemio",
      "Palla-Huarcuna",
    ]);
  });

  it("devuelve los enlaces de obras en orden, sin autores ni categorías", () => {
    const html = wrap(`${HEADER}
      <a href="/wiki/Los_heraldos_negros" title="Los heraldos negros">Los heraldos negros</a><br>
      <a href="/wiki/Nochebuena_(Vallejo)" title="Nochebuena (Vallejo)">Nochebuena</a>
      <a href="/wiki/Categor%C3%ADa:Poemas" title="Categoría:Poemas">Poemas</a>
      <a href="/w/index.php?title=Heces&amp;action=edit&amp;redlink=1" class="new" title="Heces (la página no existe)">Heces</a>`);
    expect(extractIndexLinks(html)).toEqual([
      {
        page: "Los heraldos negros",
        label: "Los heraldos negros",
        missing: false,
      },
      { page: "Nochebuena (Vallejo)", label: "Nochebuena", missing: false },
      { page: "Heces", label: "Heces", missing: true },
    ]);
  });
});
