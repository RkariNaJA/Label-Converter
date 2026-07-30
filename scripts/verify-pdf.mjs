// Verify src/pdf-parse.js against the known-good output file, cell by cell.
// Run from the project folder:  node scripts/verify-pdf.mjs
import { readFileSync } from "fs";
import { createRequire } from "module";
import { pathToFileURL } from "url";
import ExcelJS from "exceljs";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
import { reconstructLines, parseOrderForm } from "../src/pdf-parse.js";
import { buildWorkbook, cellText } from "../src/excel.js";

const require = createRequire(import.meta.url);
// On Windows, require.resolve() returns a drive-letter path (e.g. "C:\\...");
// pdfjs's ESM worker loader needs a file:// URL, so convert it.
GlobalWorkerOptions.workerSrc = pathToFileURL(
  require.resolve("pdfjs-dist/legacy/build/pdf.worker.mjs")
).href;

const inputPath = "Original Data/PDF/0100000.pdf";
const expectPath = "After Convert Data/EAN for BABOLAT - 0100000_2026-03-06.xlsx";
const toBuf = p => { const b = readFileSync(p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

// Extract text items from every page and reconstruct lines.
const doc = await getDocument({ data: new Uint8Array(toBuf(inputPath)) }).promise;
let lines = [];
for (let p = 1; p <= doc.numPages; p++) {
  const page = await doc.getPage(p);
  const tc = await page.getTextContent();
  const items = tc.items.map(it => ({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width }));
  lines = lines.concat(reconstructLines(items));
}

const file = parseOrderForm(lines, "0100000.pdf");
console.log("Parsed rows:", file.rows.length, "| PO:", file.po);

const got = new ExcelJS.Workbook();
await got.xlsx.load(await buildWorkbook(file));
const gws = got.worksheets[0];

const exp = new ExcelJS.Workbook();
await exp.xlsx.load(toBuf(expectPath));
const ews = exp.worksheets[0];

const norm = c => { const v = cellText(c); return String(v == null ? "" : v).trim(); };

// Same exclusions as verify.mjs: col 2 (Designation) and 12-15 are manual/user-typed
// in the reference; compare the auto-generated columns. Header row 2 always compared.
const MANUAL = new Set([2, 12, 13, 14, 15]);
let diffs = 0;
const nRows = Math.max(gws.rowCount, ews.rowCount);
for (let r = 1; r <= nRows; r++) {
  for (let c = 1; c <= 15; c++) {
    if (r !== 2 && MANUAL.has(c)) continue;
    const gv = norm(gws.getRow(r).getCell(c));
    const ev = norm(ews.getRow(r).getCell(c));
    if (gv !== ev) {
      diffs++;
      if (diffs <= 20) console.log(`DIFF at row ${r}, col ${c}: got ${JSON.stringify(gv)} expected ${JSON.stringify(ev)}`);
    }
  }
}
console.log(diffs === 0 ? `PASS: 0 differences across ${nRows} rows` : `FAIL: ${diffs} differences`);
process.exit(diffs === 0 ? 0 : 1);
