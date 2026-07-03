// src/library/library.ts
// Local PDF library. The web app streamed PDFs to the browser and forgot them;
// a native app keeps them. PDFs live under <documentDirectory>/pdfs/ and a small
// manifest.json tracks metadata. Chapters are grouped by manga (see listManga):
// the shelf shows one card per title, and opening it lists that title's chapters.
//
// Uses the legacy expo-file-system API (stable string-URI helpers) rather than
// the new File/Directory classes, so the storage code stays simple.

import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { buildChapterPdf } from "../pdf/buildPdf";

const PDF_DIR = FileSystem.documentDirectory + "pdfs/";
const MANIFEST = PDF_DIR + "manifest.json";

// One saved chapter PDF. Carries enough manga metadata to group + de-duplicate
// without re-hitting the network.
export interface LibraryItem {
  id: string; // unique, also the pdf filename stem
  mangaId: string; // source-scoped manga id — the grouping/dedup key
  mangaTitle: string; // "Chainsaw Man"
  cover: string | null; // manga cover url (shown on the shelf card)
  source: string; // "mangadex"
  chapterId: string; // source chapter id — dedup key within a manga
  chapter: string | null; // raw chapter number, e.g. "4" — used to sort
  chapterLabel: string; // display label, e.g. "Ch. 4" or a oneshot title
  pages: number;
  createdAt: number; // epoch ms
  file: string; // absolute file:// uri to the pdf
}

// A manga and all of its downloaded chapters (built on the fly from the manifest).
export interface MangaGroup {
  key: string; // `${source}:${mangaId}`
  mangaId: string;
  source: string;
  title: string;
  cover: string | null;
  chapters: LibraryItem[]; // sorted by chapter number ascending
  updatedAt: number; // newest chapter's createdAt
}

// Human label for a single chapter PDF (share dialog / export filename).
export const displayTitle = (i: LibraryItem) => `${i.mangaTitle} — ${i.chapterLabel}`;

// Tolerate items written by older builds (before manga grouping existed).
function normalize(it: any): LibraryItem {
  return {
    id: it.id,
    mangaId: it.mangaId || it.mangaTitle || it.title || "unknown",
    mangaTitle: it.mangaTitle || it.title || "Unknown",
    cover: it.cover ?? null,
    source: it.source || "mangadex",
    chapterId: it.chapterId || it.id,
    chapter: it.chapter ?? null,
    chapterLabel: it.chapterLabel || it.title || "Chapter",
    pages: it.pages || 0,
    createdAt: it.createdAt || 0,
    file: it.file,
  };
}

async function ensureDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(PDF_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(PDF_DIR, { intermediates: true });
  }
}

async function readManifest(): Promise<LibraryItem[]> {
  try {
    const raw = await FileSystem.readAsStringAsync(MANIFEST);
    return (JSON.parse(raw) as any[]).map(normalize);
  } catch {
    return []; // missing/corrupt manifest -> empty library
  }
}

async function writeManifest(items: LibraryItem[]): Promise<void> {
  await ensureDir();
  await FileSystem.writeAsStringAsync(MANIFEST, JSON.stringify(items));
}

const safeName = (s: string) =>
  s.replace(/[^\w.\- ]+/g, "_").slice(0, 120).trim() || "chapter";

// Order chapters within a manga: by numeric chapter when available, else by date.
function byChapter(a: LibraryItem, b: LibraryItem): number {
  const na = a.chapter != null ? parseFloat(a.chapter) : NaN;
  const nb = b.chapter != null ? parseFloat(b.chapter) : NaN;
  if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
  if (!isNaN(na) && isNaN(nb)) return -1;
  if (isNaN(na) && !isNaN(nb)) return 1;
  return a.createdAt - b.createdAt;
}

export async function listLibrary(): Promise<LibraryItem[]> {
  const items = await readManifest();
  return items.sort((a, b) => b.createdAt - a.createdAt); // newest first
}

// Group the library by manga for the shelf. Newest-updated title first.
export async function listManga(): Promise<MangaGroup[]> {
  const items = await readManifest();
  const map = new Map<string, MangaGroup>();
  for (const it of items) {
    const key = `${it.source}:${it.mangaId}`;
    let g = map.get(key);
    if (!g) {
      g = {
        key,
        mangaId: it.mangaId,
        source: it.source,
        title: it.mangaTitle,
        cover: it.cover,
        chapters: [],
        updatedAt: 0,
      };
      map.set(key, g);
    }
    g.chapters.push(it);
    if (!g.cover && it.cover) g.cover = it.cover;
    g.updatedAt = Math.max(g.updatedAt, it.createdAt);
  }
  const groups = [...map.values()];
  for (const g of groups) g.chapters.sort(byChapter);
  return groups.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function listChaptersFor(
  source: string,
  mangaId: string
): Promise<LibraryItem[]> {
  const items = await readManifest();
  return items.filter((i) => i.source === source && i.mangaId === mangaId).sort(byChapter);
}

export interface SaveMeta {
  mangaId: string;
  mangaTitle: string;
  cover: string | null;
  source: string;
  chapterId: string;
  chapter: string | null;
  chapterLabel: string;
}

// Build a PDF from downloaded page images and persist it into the library.
// If this exact chapter was saved before (same source+manga+chapter), the old
// copy is replaced rather than duplicated.
export async function saveChapterPdf(
  images: string[],
  meta: SaveMeta
): Promise<LibraryItem> {
  await ensureDir();
  const base64 = await buildChapterPdf(images);

  const id = `${safeName(meta.mangaTitle)}-${safeName(meta.chapterLabel)}-${Date.now()}`;
  const dest = `${PDF_DIR}${id}.pdf`;
  // Write the PDF bytes straight into the library. We never touch expo-print's
  // cache file (Android won't let the legacy FS read/move it), so this is the
  // one write that actually lands the file.
  await FileSystem.writeAsStringAsync(dest, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const item: LibraryItem = {
    id,
    mangaId: meta.mangaId,
    mangaTitle: meta.mangaTitle,
    cover: meta.cover,
    source: meta.source,
    chapterId: meta.chapterId,
    chapter: meta.chapter,
    chapterLabel: meta.chapterLabel,
    pages: images.length,
    createdAt: Date.now(),
    file: dest,
  };

  const items = await readManifest();
  // Drop (and delete the file of) any prior copy of this same chapter.
  const isSameChapter = (i: LibraryItem) =>
    i.source === meta.source &&
    i.mangaId === meta.mangaId &&
    i.chapterId === meta.chapterId;
  for (const dup of items.filter(isSameChapter)) {
    await FileSystem.deleteAsync(dup.file, { idempotent: true }).catch(() => {});
  }
  const next = items.filter((i) => !isSameChapter(i));
  next.push(item);
  await writeManifest(next);
  return item;
}

export async function deleteItem(id: string): Promise<void> {
  const items = await readManifest();
  const item = items.find((i) => i.id === id);
  if (item) {
    try {
      await FileSystem.deleteAsync(item.file, { idempotent: true });
    } catch {
      /* file already gone — still drop it from the manifest */
    }
  }
  await writeManifest(items.filter((i) => i.id !== id));
}

// Hand a saved PDF to the OS share sheet (AirDrop, Files, other apps…).
export async function shareItem(item: LibraryItem): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing isn't available on this device.");
  }
  await Sharing.shareAsync(item.file, {
    mimeType: "application/pdf",
    dialogTitle: displayTitle(item),
    UTI: "com.adobe.pdf",
  });
}

// Read a saved PDF back as base64 — used to feed the in-app pdf.js viewer.
export async function readPdfBase64(item: LibraryItem): Promise<string> {
  return FileSystem.readAsStringAsync(item.file, {
    encoding: FileSystem.EncodingType.Base64,
  });
}

// ---------------------------------------------------------------------------
// "Export to device" — put a copy somewhere the OS file manager can see it, so
// you don't have to bounce through the share sheet. The app's own document dir
// is private/sandboxed; a visible copy needs the platform's export mechanism.
// Note: an export is an independent copy — deleting the chapter from the library
// does NOT remove an already-exported file (it lives outside the app sandbox).
// ---------------------------------------------------------------------------

// Persisted Storage Access Framework directory grant (Android). Once the user
// picks a folder we remember it and write there silently after.
const SAF_DIR_FILE = PDF_DIR + "saf-dir.txt";

async function getSavedSafDir(): Promise<string | null> {
  try {
    return (await FileSystem.readAsStringAsync(SAF_DIR_FILE)).trim() || null;
  } catch {
    return null;
  }
}

// True once the user has granted an export folder (so the UI can skip the
// one-time explainer on subsequent exports).
export async function hasSavedFolder(): Promise<boolean> {
  return (await getSavedSafDir()) !== null;
}

// Forget the remembered export folder so the next export re-prompts the picker.
export async function forgetSavedFolder(): Promise<void> {
  await FileSystem.deleteAsync(SAF_DIR_FILE, { idempotent: true }).catch(() => {});
}

async function requestSafDir(): Promise<string> {
  const perm =
    await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!perm.granted) throw new Error("Permission to save was declined.");
  await ensureDir();
  await FileSystem.writeAsStringAsync(SAF_DIR_FILE, perm.directoryUri);
  return perm.directoryUri;
}

async function writeToSafDir(
  dirUri: string,
  name: string,
  base64: string
): Promise<string> {
  const fileUri = await FileSystem.StorageAccessFramework.createFileAsync(
    dirUri,
    name,
    "application/pdf"
  );
  await FileSystem.writeAsStringAsync(fileUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return fileUri;
}

export type SaveOutcome =
  | { method: "android-saf"; uri: string }
  | { method: "ios-share" };

// Export a copy to a user-visible location. Returns how it exported so the UI
// can show the right confirmation.
export async function exportToDevice(item: LibraryItem): Promise<SaveOutcome> {
  if (Platform.OS !== "android") {
    // iOS has no writable public folder; route through the share sheet, which
    // includes "Save to Files".
    await shareItem(item);
    return { method: "ios-share" };
  }

  const base64 = await readPdfBase64(item);
  const name = safeName(displayTitle(item));

  let dir = await getSavedSafDir();
  if (dir) {
    try {
      const uri = await writeToSafDir(dir, name, base64);
      return { method: "android-saf", uri };
    } catch {
      dir = null; // grant went stale (folder deleted / permission revoked)
    }
  }
  const fresh = await requestSafDir();
  const uri = await writeToSafDir(fresh, name, base64);
  return { method: "android-saf", uri };
}
