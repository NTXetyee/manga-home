// src/api/mangadex.ts
// MangaDex source, ported from the manga-downloader server's lib/mangadex.js.
// Same public API contract (getManga / getChapters / searchManga /
// getChapterPageUrls) — the difference is this runs on-device and returns page
// *URLs* that the downloader fetches directly (no server proxy in between).
// Docs: https://api.mangadex.org/docs/

import { Scheduler, politeFetch } from "./http";
import type {
  Chapter,
  Manga,
  PageImageOptions,
  SearchResult,
  Source,
} from "./types";

const API = "https://api.mangadex.org";
const USER_AGENT = "manga-reader-app/1.0 (personal use)";

// ~4 req/s, comfortably under MangaDex's ~5 req/s per-IP ceiling.
const scheduler = new Scheduler(250);

async function apiGet<T = any>(path: string): Promise<T> {
  const res = await scheduler.schedule(() =>
    politeFetch(`${API}${path}`, { headers: { "User-Agent": USER_AGENT } })
  );
  if (!res.ok) throw new Error(`MangaDex API ${res.status} for ${path}`);
  return res.json();
}

const UUID =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

// Accepts a full mangadex.org/title/<uuid>/... URL or a bare UUID.
export function parseMangaId(input?: string): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  const fromUrl = trimmed.match(/title\/([0-9a-f-]{36})/i);
  if (fromUrl) return fromUrl[1];
  const any = trimmed.match(UUID);
  return any ? any[0] : null;
}

// Build the thumbnail URL for a manga's cover_art relationship (needs the
// cover_art object included on the request via `includes[]=cover_art`).
function coverUrl(id: string, relationships?: any[]): string | null {
  const cover = relationships?.find((r) => r.type === "cover_art");
  const file = cover?.attributes?.fileName;
  return file
    ? `https://uploads.mangadex.org/covers/${id}/${file}.256.jpg`
    : null;
}

const pickText = (obj: any): string =>
  obj ? obj.en || obj[Object.keys(obj)[0]] || "" : "";

export const mangadex: Source = {
  id: "mangadex",
  name: "MangaDex",

  match(url = "") {
    return /mangadex\.org/i.test(url) || Boolean(parseMangaId(url));
  },

  parseId: parseMangaId,

  async getManga(mangaId: string): Promise<Manga> {
    const { data } = await apiGet(`/manga/${mangaId}?includes[]=cover_art`);
    const attr = data.attributes;
    return {
      id: data.id,
      title: pickText(attr.title) || "Untitled",
      description: pickText(attr.description),
      year: attr.year,
      status: attr.status,
      cover: coverUrl(data.id, data.relationships),
    };
  },

  // Cross-source search. Returns lightweight records tagged with this source id.
  async searchManga(query: string, limit = 15): Promise<SearchResult[]> {
    const params = new URLSearchParams({ title: query, limit: String(limit) });
    ["safe", "suggestive", "erotica", "pornographic"].forEach((r) =>
      params.append("contentRating[]", r)
    );
    params.append("includes[]", "cover_art");

    const { data } = await apiGet(`/manga?${params.toString()}`);
    return data.map((m: any) => ({
      source: "mangadex",
      id: m.id,
      title: pickText(m.attributes.title) || "Untitled",
      cover: coverUrl(m.id, m.relationships),
      description: pickText(m.attributes.description),
      year: m.attributes.year || null,
      status: m.attributes.status || "",
    }));
  },

  // Full chapter list for a language, paginating through the feed.
  async getChapters(mangaId: string, language = "en"): Promise<Chapter[]> {
    const chapters: Chapter[] = [];
    const limit = 100;
    let offset = 0;
    let total = Infinity;

    while (offset < total) {
      const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
        "translatedLanguage[]": language,
        "order[volume]": "asc",
        "order[chapter]": "asc",
        "includes[]": "scanlation_group",
      });
      ["safe", "suggestive", "erotica", "pornographic"].forEach((r) =>
        params.append("contentRating[]", r)
      );

      const page = await apiGet(`/manga/${mangaId}/feed?${params.toString()}`);
      total = page.total;

      for (const c of page.data) {
        // Skip external chapters that have no hosted pages on MangaDex.
        if (c.attributes.pages < 1 || c.attributes.externalUrl) continue;
        const group = c.relationships?.find(
          (r: any) => r.type === "scanlation_group"
        );
        chapters.push({
          id: c.id,
          chapter: c.attributes.chapter,
          volume: c.attributes.volume,
          title: c.attributes.title || "",
          pages: c.attributes.pages,
          language: c.attributes.translatedLanguage,
          group: group?.attributes?.name || "Unknown",
        });
      }
      offset += limit;
    }

    // De-duplicate by volume+chapter (multiple groups translate the same one).
    const seen = new Set<string>();
    return chapters.filter((c) => {
      const key = `${c.volume}-${c.chapter}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  },

  // Resolve the image server + build the ordered list of page URLs. dataSaver =
  // compressed JPEGs (smaller, always JPEG -> friendlier for on-device PDF).
  async getChapterPageUrls(
    chapterId: string,
    { dataSaver = true }: PageImageOptions = {}
  ): Promise<string[]> {
    const { baseUrl, chapter } = await apiGet(`/at-home/server/${chapterId}`);
    const mode = dataSaver ? "data-saver" : "data";
    const files: string[] = dataSaver ? chapter.dataSaver : chapter.data;
    return files.map((f) => `${baseUrl}/${mode}/${chapter.hash}/${f}`);
  },

  // MangaDex's at-home CDN and cover host serve fine to a native client with a
  // plain User-Agent — no Referer dance needed (that was only for browser
  // hotlink protection). We still send the UA to be a polite citizen.
  imageHeaders() {
    return { "User-Agent": USER_AGENT };
  },
};
