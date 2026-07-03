// src/download/downloadChapter.ts
// Download every page of a chapter as base64 data URIs, reporting progress.
//
// This is the on-device replacement for the server's /api/chapter/:id/prepare
// SSE flow. Two differences from the web app:
//   1. No sharp transcode step. The web server converted WebP/GIF -> JPEG because
//      pdfkit can't embed them. Here the PDF is produced by expo-print via a
//      system WebView, which decodes WebP/GIF natively, so the raw bytes embed
//      fine as <img src="data:...">.
//   2. Progress is a plain callback, not Server-Sent Events.
//
// Binary is fetched with FileSystem.downloadAsync (a real streamed download that
// accepts custom headers) and read back as base64 — far more reliable in Expo Go
// than fetch().blob() + FileReader, which silently returns empty for some images.

import * as FileSystem from "expo-file-system/legacy";
import type { Source } from "../api/types";

export interface DownloadProgress {
  done: number;
  total: number;
}

export interface DownloadOptions {
  dataSaver?: boolean;
  signal?: { aborted: boolean }; // cheap cooperative-cancel flag
  onProgress?: (p: DownloadProgress) => void;
}

const TMP_ROOT = FileSystem.cacheDirectory + "chapter-dl/";

// Map a downloaded file's content-type (or extension) to a data-URI mime type.
function mimeFor(contentType: string | undefined, url: string): string {
  const ct = (contentType || "").toLowerCase();
  if (ct.startsWith("image/")) return ct.split(";")[0];
  if (/\.png(\?|$)/i.test(url)) return "image/png";
  if (/\.webp(\?|$)/i.test(url)) return "image/webp";
  if (/\.gif(\?|$)/i.test(url)) return "image/gif";
  return "image/jpeg"; // MangaDex data-saver is always JPEG
}

// Returns the ordered list of page images as base64 data URIs, ready to embed.
export async function downloadChapterImages(
  source: Source,
  chapterId: string,
  { dataSaver = true, signal, onProgress }: DownloadOptions = {}
): Promise<string[]> {
  const urls = await source.getChapterPageUrls(chapterId, { dataSaver });
  if (urls.length === 0) throw new Error("This chapter has no pages.");
  const headers = source.imageHeaders ? source.imageHeaders("") : {};

  // Fresh temp dir per run so a previous failed run can't leak files.
  await FileSystem.makeDirectoryAsync(TMP_ROOT, { intermediates: true }).catch(
    () => {}
  );

  const images: string[] = [];
  onProgress?.({ done: 0, total: urls.length });

  try {
    for (let i = 0; i < urls.length; i++) {
      if (signal?.aborted) throw new Error("aborted");
      const tmp = `${TMP_ROOT}p${i}.img`;
      const res = await FileSystem.downloadAsync(urls[i], tmp, { headers });
      if (res.status < 200 || res.status >= 300) {
        throw new Error(`Image ${i + 1} failed (HTTP ${res.status}).`);
      }
      const b64 = await FileSystem.readAsStringAsync(tmp, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const mime = mimeFor(
        (res.headers && (res.headers["Content-Type"] || res.headers["content-type"])) as
          | string
          | undefined,
        urls[i]
      );
      images.push(`data:${mime};base64,${b64}`);
      await FileSystem.deleteAsync(tmp, { idempotent: true }).catch(() => {});
      onProgress?.({ done: i + 1, total: urls.length });
    }
  } finally {
    // Best-effort cleanup of the temp dir.
    await FileSystem.deleteAsync(TMP_ROOT, { idempotent: true }).catch(() => {});
  }

  return images;
}
