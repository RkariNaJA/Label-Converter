// Parity check: run the ORIGINAL Version/app.js in a VM (DOM stubbed) and compare
// its generated workbook cell-by-cell against the React port's src/excel.js output.
import { readFileSync } from "fs";
import vm from "vm";
import ExcelJS from "exceljs";
import { readWorkbook, parseMaster, parseFile, buildWorkbook, cellText } from "../src/excel.js";

const root = ".";
const toBuf = p => { const b = readFileSync(p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

// ---- run original app.js with stubbed DOM ----
const el = () => ({
  addEventListener() {}, classList: { toggle() {}, add() {}, remove() {} },
  style: {}, dataset: {}, textContent: "", innerHTML: "", hidden: false,
  querySelectorAll: () => [], value: "", files: []
});
const context = vm.createContext({
  document: { getElementById: () => el(), documentElement: el(), createElement: () => el() },
  localStorage: { getItem: () => null, setItem() {} },
  matchMedia: () => ({ matches: false }),
  window: { scrollTo() {} },
  console, ExcelJS, Blob, URL, setTimeout,
});
vm.runInContext(readFileSync(`${root}/Version/app.js`, "utf8"), context);

const masterWb = new ExcelJS.Workbook();
await masterWb.xlsx.load(toBuf(`${root}/Master Style Name/HIT BABOLAT Orders_All orders__2026.xlsx`));
const inputWb = new ExcelJS.Workbook();
await inputWb.xlsx.load(toBuf(`${root}/Original Data/0100000_2026-03-06.xlsx`));

context.masterWb = masterWb;
context.inputWb = inputWb;
vm.runInContext(`master = parseMaster(masterWb, "master");
  origFile = parseFile(inputWb, "0100000_2026-03-06.xlsx");
  origBlobP = buildWorkbook(origFile);`, context);
const origBuf = Buffer.from(await (await context.origBlobP).arrayBuffer());

// ---- run the React port ----
const master = parseMaster(await readWorkbook(toBuf(`${root}/Master Style Name/HIT BABOLAT Orders_All orders__2026.xlsx`)), "master");
const file = parseFile(await readWorkbook(toBuf(`${root}/Original Data/0100000_2026-03-06.xlsx`)), "0100000_2026-03-06.xlsx", master.map);
const portBuf = await buildWorkbook(file);

// ---- compare ----
const a = new ExcelJS.Workbook(); await a.xlsx.load(origBuf.buffer.slice(origBuf.byteOffset, origBuf.byteOffset + origBuf.byteLength));
const b = new ExcelJS.Workbook(); await b.xlsx.load(portBuf);
const ws1 = a.worksheets[0], ws2 = b.worksheets[0];
console.log("Original rows:", ws1.rowCount, "| Port rows:", ws2.rowCount, "| sheets:", ws1.name, "/", ws2.name);

const norm = c => JSON.stringify(cellText(c) ?? "");
let diffs = 0;
const nRows = Math.max(ws1.rowCount, ws2.rowCount);
for (let r = 1; r <= nRows; r++) {
  for (let c = 1; c <= 15; c++) {
    const v1 = norm(ws1.getRow(r).getCell(c)), v2 = norm(ws2.getRow(r).getCell(c));
    const f1 = ws1.getRow(r).getCell(c).formula || "", f2 = ws2.getRow(r).getCell(c).formula || "";
    if (v1 !== v2 || f1 !== f2) {
      diffs++;
      if (diffs <= 10) console.log(`DIFF row ${r} col ${c}: original ${v1} [${f1}] vs port ${v2} [${f2}]`);
    }
  }
}
console.log(diffs === 0 ? `PASS: original app and React port produce identical cells (${nRows} rows x 15 cols)` : `FAIL: ${diffs} differences`);
process.exit(diffs === 0 ? 0 : 1);
