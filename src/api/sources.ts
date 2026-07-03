// src/api/sources.ts
// Registry of manga sources — the native counterpart of lib/sources.js. To add
// a source (e.g. Dynasty Scans, which the web app also supported): implement the
// `Source` interface in its own module and append it to SOURCES. Everything else
// (search, chapter list, download, PDF) is source-agnostic.

import { mangadex } from "./mangadex";
import type { Source } from "./types";

// Order = match priority. Host-specific sources would go first; MangaDex last
// since its match() also accepts bare UUIDs as a fallback.
export const SOURCES: Source[] = [mangadex];

export function resolveSource(url: string): Source | null {
  return SOURCES.find((s) => s.match(url)) || null;
}

export function getSource(id?: string): Source | null {
  return SOURCES.find((s) => s.id === id) || null;
}

export const SOURCE_NAMES: Record<string, string> = {
  mangadex: "MangaDex",
  dynasty: "Dynasty Scans",
};
