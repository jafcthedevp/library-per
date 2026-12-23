"use client";

import { useSyncExternalStore } from "react";

import { storedPreference } from "@/lib/stored-preference";
import type { Theme } from "@/lib/theme/theme-model";
import { readSiteTheme, useSiteTheme } from "@/lib/theme/theme-store";
import {
  nextFontSize,
  parseFontSize,
  parseReaderTheme,
  READER_SIZE_KEY,
  READER_THEME_KEY,
  toggledReaderTheme,
  type FontSizeId,
} from "@/features/reader/reader-preferences";

const theme = storedPreference(READER_THEME_KEY);
const size = storedPreference(READER_SIZE_KEY);

const readTheme = () => parseReaderTheme(theme.read());
const readSize = () => parseFontSize(size.read());

function applyToDocument(): void {
  const { dataset } = document.documentElement;
  const ownTheme = readTheme();
  if (ownTheme === null) delete dataset.readerTheme;
  else dataset.readerTheme = ownTheme;
  dataset.readerSize = readSize();
}

/** Mantiene `<html>` al día mientras el lector está abierto; antes lo hizo `READER_SCRIPT`. */
export function keepReaderPreferences(): () => void {
  const stops = [
    theme.subscribe(applyToDocument),
    size.subscribe(applyToDocument),
  ];
  return () => stops.forEach((stop) => stop());
}

export function useReaderTheme(): Theme {
  const siteTheme = useSiteTheme();
  const ownTheme = useSyncExternalStore(theme.subscribe, readTheme, () => null);
  return ownTheme ?? siteTheme;
}

export function useReaderFontSize(): FontSizeId {
  return useSyncExternalStore(size.subscribe, readSize, () => "normal");
}

export function toggleReaderTheme(): void {
  const site = readSiteTheme();
  theme.save(toggledReaderTheme(readTheme() ?? site, site));
}

export function enlargeReaderText(): void {
  size.save(nextFontSize(readSize()));
}
