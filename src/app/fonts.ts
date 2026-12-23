import { Inter, Newsreader } from "next/font/google";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  axes: ["opsz"],
});

/** Variables de las fuentes, para el `<html>` del layout raíz y del 404 global. */
export const fontVariables = `${inter.variable} ${newsreader.variable}`;
