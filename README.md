# Manga Reader (Expo)

A local, on-device version of the [manga-downloader](../manga-downloader) web app.
Search MangaDex, download chapters as PDFs **on the phone**, and read them **inside
the app** — no server, no browser.

The web app needed a Node server only to work around browser limits (CORS, image
hotlink protection, and Node-only PDF/image libraries). A native app has none of
those limits, so the whole server disappears: the app calls the MangaDex API
directly and builds/reads PDFs on-device.

## How it maps to the web app

| manga-downloader (server) | manga-reader (on-device)                          |
| ------------------------- | ------------------------------------------------- |
| `lib/mangadex.js`         | `src/api/mangadex.ts` — same API, runs on-device  |
| `lib/sources.js`          | `src/api/sources.ts` — source registry            |
| polite fetch + scheduler  | `src/api/http.ts` — per-source rate limiting      |
| `/api/chapter/:id/prepare`| `src/download/downloadChapter.ts` — progress cb   |
| `lib/image.js` (sharp)    | *not needed* — the print WebView decodes WebP/GIF |
| `lib/pdf.js` (pdfkit)     | `src/pdf/buildPdf.ts` — expo-print (HTML → PDF)    |
| streamed download, no save| `src/library/library.ts` — persistent PDF library |
| browser PDF viewer        | `src/screens/ViewerScreen.tsx` — pdf.js in WebView|

## Stack

- **Expo SDK 57** (managed) — runs in **Expo Go**, no native build required.
- **expo-print** — renders the downloaded pages (one `<img>` per page) to a real
  PDF via the system print engine. The WebView decodes every web image format, so
  no `sharp` transcode step is needed.
- **react-native-webview + pdf.js** — the in-app PDF reader.
- **expo-file-system** (legacy API) — stores PDFs under the app document dir with
  a small `manifest.json`.
- **expo-sharing** — hand a PDF to the OS share sheet.
- **React Navigation** (native-stack) — Search → Title → Library → Viewer.

## Run it

```bash
cd manga-reader
npm install
npx expo start
```

Then scan the QR code with **Expo Go** (Android/iOS), or press `a` / `i` for an
emulator/simulator.

### Flow

1. **Search** a title (or paste a `mangadex.org/title/...` URL).
2. Open a title → pick chapters + quality (data-saver / original).
3. **Download as PDF** — each chapter is fetched, built into a PDF, and saved.
4. **Library** → tap a PDF to read it in-app, or Share / Delete.

## Notes & limitations

- **Adding sources:** the `Source` interface (`src/api/types.ts`) is source-agnostic.
  Dynasty Scans (supported by the web app) can be added by porting `lib/dynasty.js`
  to `src/api/dynasty.ts` and appending it to `SOURCES` — everything else is generic.
- The pdf.js viewer loads its library from a CDN, so first-time viewing needs a
  connection (as does downloading). Bundle pdf.js locally for fully offline viewing.
- Be polite: requests are serialized and rate-limited per source, matching the
  web app. Don't hammer MangaDex.
