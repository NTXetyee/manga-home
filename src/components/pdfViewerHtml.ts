// src/components/pdfViewerHtml.ts
// HTML document for the in-app PDF viewer. Rendered inside a react-native-webview
// (available in Expo Go, so no native build). It loads pdf.js from a CDN and
// renders a base64-encoded PDF — passed in from React Native — page by page into
// a vertically scrolling column of canvases, like a manga reader.
//
// The PDF bytes are injected as a base64 string rather than a file:// URL so we
// sidestep WebView file-access/CORS restrictions on Android.

// pdf.js v3 ships a UMD build (pdf.min.js) that defines window.pdfjsLib. v4+ is
// ESM-only (pdf.min.mjs) and never sets that global, so a WebView loading it via
// <script src> ends up with pdfjsLib === undefined -> "failed to load". Stay on
// the last v3 for a global that Just Works inside the WebView.
const PDFJS_VERSION = "3.11.174";
const CDN = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}`;

export function pdfViewerHtml(base64: string): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=4, user-scalable=yes" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { background: #111; }
    #pages { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 8px 0 40px; }
    canvas { max-width: 100%; height: auto; background: #fff; box-shadow: 0 1px 6px rgba(0,0,0,.5); }
    #status { color: #bbb; font: 15px -apple-system, Roboto, sans-serif; text-align: center; padding: 40px 20px; }
  </style>
</head>
<body>
  <div id="status">Loading…</div>
  <div id="pages"></div>
  <script src="${CDN}/pdf.min.js"></script>
  <script>
    const status = document.getElementById('status');
    const post = (msg) => {
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(msg));
    };

    function b64ToBytes(b64) {
      const bin = atob(b64);
      const len = bin.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    }

    (async () => {
      try {
        if (!window.pdfjsLib) throw new Error('pdf.js failed to load (no connection?)');
        pdfjsLib.GlobalWorkerOptions.workerSrc = '${CDN}/pdf.worker.min.js';

        const data = b64ToBytes(${JSON.stringify(base64)});
        const pdf = await pdfjsLib.getDocument({ data }).promise;
        const container = document.getElementById('pages');
        status.style.display = 'none';

        // Render at device pixel ratio for crispness, capped so huge chapters
        // don't blow the WebView's memory budget.
        const scale = Math.min(window.devicePixelRatio || 1, 2);

        for (let n = 1; n <= pdf.numPages; n++) {
          const page = await pdf.getPage(n);
          const viewport = page.getViewport({ scale: scale * (window.innerWidth / page.getViewport({ scale: 1 }).width) });
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.style.width = '100%';
          container.appendChild(canvas);
          await page.render({ canvasContext: ctx, viewport }).promise;
          post({ type: 'progress', page: n, total: pdf.numPages });
        }
        post({ type: 'done', total: pdf.numPages });
      } catch (err) {
        status.textContent = 'Could not display PDF: ' + (err && err.message ? err.message : err);
        post({ type: 'error', message: String(err && err.message || err) });
      }
    })();
  </script>
</body>
</html>`;
}
