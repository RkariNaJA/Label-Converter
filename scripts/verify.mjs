// Verify src/excel.js against the known-good output file, cell by cell.
// Run from the project folder:  node scripts/verify.mjs
import { readFileSync } from "fs";
import ExcelJS from "exceljs";
import { readWorkbook, parseMaster, parseFile, buildWorkbook, cellText } from "../src/excel.js";

const inputPath = "Original Data/Excel/0100000_2026-03-06.xlsx";
const masterPath = "Master Style Name/HIT BABOLAT Orders_All orders__2026.xlsx";
const expectPath = "After Convert Data/EAN for BABOLAT - 0100000_2026-03-06.xlsx";

const toBuf = p => { const b = readFileSync(p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

const master = parseMaster(await readWorkbook(toBuf(masterPath)), "master");
console.log("Master styles:", master.map.size);

const file = parseFile(await readWorkbook(toBuf(inputPath)), "0100000_2026-03-06.xlsx", master.map);
console.log("Parsed rows:", file.rows.length, "| PO:", file.po);

const got = new ExcelJS.Workbook();
await got.xlsx.load(await buildWorkbook(file));
const gws = got.worksheets[0];

const exp = new ExcelJS.Workbook();
await exp.xlsx.load(toBuf(expectPath));
const ews = exp.worksheets[0];

const norm = c => {
  const v = cellText(c);
  return String(v === null || v === undefined ? "" : v).trim();
};

// Columns 2, 12-15 are the yellow manual-entry columns — the reference file has
// user-typed values there (full designations, Hi-Tech PO, remarks) that the app
// intentionally leaves for the user, so they are excluded. Header row 2 is always compared.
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
      if (diffs <= 15) console.log(`DIFF at row ${r}, col ${c}: got ${JSON.stringify(gv)} expected ${JSON.stringify(ev)}`);
    }
  }
}
console.log(diffs === 0 ? `PASS: 0 differences across ${nRows} rows` : `FAIL: ${diffs} differences`);
process.exit(diffs === 0 ? 0 : 1);
