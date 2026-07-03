// src/pdf/buildPdf.ts
// Assemble a chapter's page images into a PDF on-device. This replaces the
// server's lib/pdf.js (pdfkit): we lay the images out one-per-page in HTML and
// let expo-print render it to a real PDF file through the system print engine.
//
// Why HTML/print instead of a JS PDF lib: the WebView print engine decodes
// every web image format (JPEG/PNG/WebP/GIF), so we don't need the sharp
// transcode the Node server relied on. One <img> per page + page-break gives the
// same "each image is its own page" result as pdfkit's addPage-per-image loop.

import * as Print from "expo-print";

// Each image fills its own page with no margins; `page-break-after` forces the
// next image onto a fresh page. `object-fit: contain` keeps aspect ratio and
// avoids stretching/cropping tall manga pages.
function buildHtml(images: string[]): string {
  const pages = images
    .map(
      (src) =>
        `<div class="page"><img src="${src}" /></div>`
    )
    .join("\n");

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      @page { margin: 0; }
      html, body { background: #fff; }
      .page {
        width: 100%;
        height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        page-break-after: always;
        break-after: page;
        overflow: hidden;
      }
      .page:last-child { page-break-after: auto; break-after: auto; }
      .page img { max-width: 100%; max-height: 100vh; object-fit: contain; }
    </style>
  </head>
  <body>
    ${pages || '<div class="page">No pages could be downloaded.</div>'}
  </body>
</html>`;
}

// Render the images to a PDF and return its bytes as a base64 string.
//
// We ask expo-print for base64 rather than reading its output file, because on
// Android the print module writes into a scoped cache dir (cache/Print/) that
// the (legacy) file-system module can't read/move/copy out of ("isn't
// readable"). Getting the bytes straight from print sidesteps that entirely —
// the caller writes them wherever it wants with writeAsStringAsync(Base64).
export async function buildChapterPdf(images: string[]): Promise<string> {
  const html = buildHtml(images);
  const { base64 } = await Print.printToFileAsync({ html, base64: true });
  if (!base64) throw new Error("PDF generation returned no data.");
  return base64;
}
