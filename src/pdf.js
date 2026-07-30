// Browser adapter: load a PDF with pdfjs-dist, extract text, and delegate to the
// pure parser. Kept separate from src/pdf-parse.js so the parser stays Node-safe.
import * as pdfjsLib from "pdfjs-dist";
import { reconstructLines, parseOrderForm } from "./pdf-parse.js";

// Worker served from CDN (matches how the app already depends on the network for
// fonts). Version-pinned to the bundled pdfjs so worker and API always match.
pdfjsLib.GlobalWorkerOptions.workerSrc =
  `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

export async function parsePdf(arrayBuffer, fileName) {
  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
  let lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const items = tc.items.map(it => ({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width }));
    lines = lines.concat(reconstructLines(items));
  }
  return parseOrderForm(lines, fileName);
}
