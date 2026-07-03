# Graph Report - .  (2026-07-03)

## Corpus Check
- Corpus is ~26,785 words - fits in a single context window. You may not need a graph.

## Summary
- 180 nodes · 268 edges · 14 communities
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.74)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Dependencies & Package Config|Dependencies & Package Config]]
- [[_COMMUNITY_PDF Library & Storage|PDF Library & Storage]]
- [[_COMMUNITY_App Config & Icons|App Config & Icons]]
- [[_COMMUNITY_UI Screens & Navigation|UI Screens & Navigation]]
- [[_COMMUNITY_Source Types & Title Screens|Source Types & Title Screens]]
- [[_COMMUNITY_HTTP Fetch & Rate Limiting|HTTP Fetch & Rate Limiting]]
- [[_COMMUNITY_Source Interface & Download|Source Interface & Download]]
- [[_COMMUNITY_Expo Stack & Architecture|Expo Stack & Architecture]]
- [[_COMMUNITY_On-Device PDF Pipeline|On-Device PDF Pipeline]]
- [[_COMMUNITY_TypeScript Config|TypeScript Config]]
- [[_COMMUNITY_Android Adaptive Icon Layers|Android Adaptive Icon Layers]]
- [[_COMMUNITY_App Icon Assets|App Icon Assets]]
- [[_COMMUNITY_Source Extensibility|Source Extensibility]]
- [[_COMMUNITY_MangaDex API Layer|MangaDex API Layer]]

## God Nodes (most connected - your core abstractions)
1. `expo` - 12 edges
2. `Source` - 11 edges
3. `exportToDevice()` - 9 edges
4. `readManifest()` - 7 edges
5. `saveChapterPdf()` - 7 edges
6. `RootStackParamList` - 7 edges
7. `theme` - 7 edges
8. `android` - 5 edges
9. `adaptiveIcon` - 5 edges
10. `scripts` - 5 edges

## Surprising Connections (you probably didn't know these)
- `AGENTS.md Project Instructions` --references--> `Expo SDK 57`  [EXTRACTED]
  CLAUDE.md → AGENTS.md
- `Manga Reader (Expo)` --references--> `Expo SDK 57`  [EXTRACTED]
  README.md → AGENTS.md
- `Android Adaptive Icon Monochrome Layer` --semantically_similar_to--> `Android Adaptive Icon Foreground Layer`  [INFERRED] [semantically similar]
  assets/android-icon-monochrome.png → assets/android-icon-foreground.png
- `Web Favicon - Blue Chevron/Caret Mark` --semantically_similar_to--> `Main App Icon - Blue Gradient Chevron on Light Blue`  [INFERRED] [semantically similar]
  assets/favicon.png → assets/icon.png
- `Android Adaptive Icon Foreground Layer` --conceptually_related_to--> `Android Adaptive Icon Background Layer`  [INFERRED]
  assets/android-icon-foreground.png → assets/android-icon-background.png

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Download-to-Read PDF Pipeline** — readme_src_download_downloadchapter, readme_src_pdf_buildpdf, readme_src_library_library, readme_src_screens_viewerscreen [INFERRED 0.85]
- **On-Device API Source Layer** — readme_src_api_mangadex, readme_src_api_sources, readme_src_api_http, readme_src_api_types [INFERRED 0.85]
- **Android Adaptive Icon Layers** — assets_android_icon_background_layer, assets_android_icon_foreground_layer, assets_android_icon_monochrome_layer [INFERRED 0.85]

## Communities (14 total, 0 thin omitted)

### Community 0 - "Dependencies & Package Config"
Cohesion: 0.07
Nodes (27): dependencies, expo, expo-file-system, expo-print, expo-sharing, expo-status-bar, react, react-native (+19 more)

### Community 1 - "PDF Library & Storage"
Cohesion: 0.16
Nodes (23): byChapter(), deleteItem(), displayTitle(), ensureDir(), exportToDevice(), getSavedSafDir(), hasSavedFolder(), listChaptersFor() (+15 more)

### Community 2 - "App Config & Icons"
Cohesion: 0.08
Nodes (23): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, package, predictiveBackGestureEnabled, versionCode (+15 more)

### Community 3 - "UI Screens & Navigation"
Cohesion: 0.13
Nodes (14): App(), navTheme, Stack, pdfViewerHtml(), MangaGroup, RootStackParamList, Props, styles (+6 more)

### Community 4 - "Source Types & Title Screens"
Cohesion: 0.16
Nodes (15): mangadex, getSource(), resolveSource(), SOURCE_NAMES, SOURCES, Chapter, Manga, SearchResult (+7 more)

### Community 5 - "HTTP Fetch & Rate Limiting"
Cohesion: 0.19
Nodes (7): FetchOptions, politeFetch(), Scheduler, sleep(), apiGet(), scheduler, PageImageOptions

### Community 6 - "Source Interface & Download"
Cohesion: 0.17
Nodes (5): Source, downloadChapterImages(), DownloadOptions, DownloadProgress, mimeFor()

### Community 7 - "Expo Stack & Architecture"
Cohesion: 0.25
Nodes (8): Expo SDK 57, Expo v57.0.0 Versioned Docs, AGENTS.md Project Instructions, expo-sharing, manga-downloader (web app), Manga Reader (Expo), On-Device Serverless Architecture, React Navigation (native-stack)

### Community 8 - "On-Device PDF Pipeline"
Cohesion: 0.33
Nodes (7): expo-file-system (legacy API), expo-print (HTML to PDF), react-native-webview + pdf.js, src/download/downloadChapter.ts, src/library/library.ts, src/pdf/buildPdf.ts, src/screens/ViewerScreen.tsx

### Community 9 - "TypeScript Config"
Cohesion: 0.50
Nodes (3): compilerOptions, strict, extends

### Community 10 - "Android Adaptive Icon Layers"
Cohesion: 0.67
Nodes (3): Android Adaptive Icon Background Layer, Android Adaptive Icon Foreground Layer, Android Adaptive Icon Monochrome Layer

### Community 11 - "App Icon Assets"
Cohesion: 1.00
Nodes (3): Web Favicon - Blue Chevron/Caret Mark, Main App Icon - Blue Gradient Chevron on Light Blue, Splash Screen Icon - Faint Concentric Circles Placeholder

### Community 12 - "Source Extensibility"
Cohesion: 1.00
Nodes (3): Dynasty Scans source (src/api/dynasty.ts), src/api/sources.ts, src/api/types.ts (Source interface)

### Community 13 - "MangaDex API Layer"
Cohesion: 0.67
Nodes (3): MangaDex API, src/api/http.ts (per-source rate limiting), src/api/mangadex.ts

## Knowledge Gaps
- **75 isolated node(s):** `Stack`, `navTheme`, `name`, `slug`, `version` (+70 more)
  These have ≤1 connection - possible missing edges or undocumented components.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Source` connect `Source Interface & Download` to `Source Types & Title Screens`, `HTTP Fetch & Rate Limiting`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **What connects `Stack`, `navTheme`, `name` to the rest of the system?**
  _76 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Dependencies & Package Config` be split into smaller, more focused modules?**
  _Cohesion score 0.07142857142857142 - nodes in this community are weakly interconnected._
- **Should `App Config & Icons` be split into smaller, more focused modules?**
  _Cohesion score 0.08333333333333333 - nodes in this community are weakly interconnected._
- **Should `UI Screens & Navigation` be split into smaller, more focused modules?**
  _Cohesion score 0.13438735177865613 - nodes in this community are weakly interconnected._