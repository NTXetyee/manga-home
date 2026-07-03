// src/api/types.ts
// Shared shapes for the source abstraction. Ported from the manga-downloader
// server's implicit contract (lib/sources.js) so a new source only has to
// implement `Source` and everything else (screens, PDF, library) stays generic.

export interface Manga {
  id: string;
  title: string;
  description: string;
  year?: number | null;
  status?: string;
  cover?: string | null;
}

export interface Chapter {
  id: string;
  chapter: string | null; // "12", "3.5", or null for oneshots
  volume?: string | null;
  title: string;
  pages: number | null;
  language: string;
  group: string;
}

export interface SearchResult {
  source: string;
  id: string;
  title: string;
  cover: string | null;
  description: string;
  year?: number | null;
  status?: string;
}

export interface PageImageOptions {
  dataSaver?: boolean;
}

// The common interface every source implements (mirrors lib/sources.js).
export interface Source {
  id: string;
  name: string;
  match(url: string): boolean;
  parseId(url: string): string | null;
  getManga(id: string): Promise<Manga>;
  getChapters(id: string, language?: string): Promise<Chapter[]>;
  searchManga(query: string, limit?: number): Promise<SearchResult[]>;
  getChapterPageUrls(chapterId: string, opts?: PageImageOptions): Promise<string[]>;
  // Headers a plain <Image>/fetch needs to load this source's page/cover images
  // directly (e.g. a Referer for hotlink-protected hosts). Empty for MangaDex.
  imageHeaders?(url: string): Record<string, string>;
}
