import { Inter, Newsreader, Poiret_One } from "next/font/google";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  axes: ["opsz"],
});

/** La voz del sitio: logo, menú, pestañas y títulos, desde 18 px. Un solo peso. */
const poiret = Poiret_One({
  variable: "--font-poiret",
  subsets: ["latin", "latin-ext"],
  weight: "400",
});

/** Variables de las fuentes, para el `<html>` del layout raíz y del 404 global. */
export const fontVariables = `${inter.variable} ${newsreader.variable} ${poiret.variable}`;
