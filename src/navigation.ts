// src/navigation.ts — route param types shared across screens.
import type { LibraryItem } from "./library/library";
import type { Manga, SearchResult } from "./api/types";

export type RootStackParamList = {
  Search: undefined;
  Title: { source: string; id: string; result?: SearchResult };
  Library: undefined; // shelf: one card per manga
  MangaShelf: { source: string; mangaId: string; title: string }; // a manga's chapters
  Viewer: { item: LibraryItem };
};

// Re-exported for screens that need the manga shape.
export type { Manga };
