"use client";

import { useEffect } from "react";

import { keepDocumentTheme } from "@/lib/theme/theme-store";

/** Aplica el tema cuando cambia el dispositivo o la elección. No dibuja nada. */
export function ThemeSync() {
  useEffect(keepDocumentTheme, []);
  return null;
}
