// Pure Excel logic — no DOM. Ported 1-to-1 from the original js/app.js
// so the same code runs in the browser (React app) and in Node (scripts/verify.mjs).
import ExcelJS from "exceljs";

export const HEADERS = [
  "1. SKU number", "2. Designation", "3. Orli code", "4. Color and color code",
  "5. Size", "6. Barcode EAN 13 of Gencod", "7. Made in Thailand", "8. Shipping date",
  "9. PO.number", "10. Under Babolat Specifications", "Quantity",
  "PO. Number", "bulk qty(PCS)", "หมายเหตุ", "Mer. Hitech"
];

// Note row (row 1) texts copied from the reference workbook
export const NOTES = [
  "สูตร 6 ตัว จาก EAN \n=MID(F3,LEN(F3)-6,6)",
  "จับคู่จาก Master Style Name (ชีต DATA PPS status) — Orli code ตรงกับ Productname → ใช้ Style Name",
  "สูตร PO ='[name file.xlsx]Export'!Z2",
  "สูตร ='[name file.xlsx]Export'!AB2&\" \"&TRIM(LEFT('[name file.xlsx]Export'!AA2,FIND(\"(\", '[name file.xlsx]Export'!AA2)-1))",
  "สูตร =TRIM(LEFT('[name file.xlsx]Export'!AC2,FIND(\"(\", '[name file.xlsx]Export'!AC2)-1))",
  "สูตร ='[name file.xlsx]Export'!AD2",
  "ไม่ต้องเปลี่ยน ",
  "สูตร =TEXT('[name file.xlsx]Export'!W2,\"dd mmm yyyy\")",
  "สูตร ='[name file.xlsx]Export'!A2",
  "ไม่ต้องเปลี่ยน ",
  "", "For Hi-Tech Apparel to fill in.", "", "", ""
];

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const COL_WIDTHS = [11.89, 28.55, 16.33, 22.89, 12.44, 28.55, 19.66, 16.11, 14.0, 31.66, 15.89, 21.11, 23.66, 11.0, 23.66];

export function cellText(cell) {
  const v = cell && cell.value;
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v;
  if (typeof v === "object") {
    if (v.richText) return v.richText.map(t => t.text).join("");
    if (v.result !== undefined) return v.result;
    if (v.text !== undefined) return v.text;
  }
  return v;
}

export function fmtDate(v) { // -> "15 Jul 2026"
  let d;
  if (v instanceof Date) {
    return `${String(v.getUTCDate()).padStart(2,"0")} ${MONTHS[v.getUTCMonth()]} ${v.getUTCFullYear()}`;
  }
  const s = String(v).trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]} ${MONTHS[+m[2]-1]} ${m[1]}`;
  d = new Date(s);
  if (!isNaN(d)) return `${String(d.getDate()).padStart(2,"0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  return s;
}

function beforeParen(s) { // "Sample/Sample (2000)" -> "Sample/Sample"
  s = String(s);
  const i = s.indexOf("(");
  return (i > 0 ? s.slice(0, i) : s).trim();
}

function colLetterToNum(letters) {
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

export async function readWorkbook(arrayBuffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(arrayBuffer);
  return wb;
}

export function isMasterWorkbook(wb) {
  return !!wb.getWorksheet("DATA PPS status");
}

// Master Style Name: sheet "DATA PPS status" — match Productname (col W) -> Style Name (col X)
export function parseMaster(wb, name) {
  const ws = wb.getWorksheet("DATA PPS status");
  let headerRow = 3, wCol = 23, xCol = 24;
  outer:
  for (let r = 1; r <= Math.min(10, ws.rowCount); r++) {
    const row = ws.getRow(r);
    for (let c = 1; c <= row.cellCount; c++) {
      if (String(cellText(row.getCell(c))).trim().toLowerCase() === "productname") {
        headerRow = r; wCol = c;
        for (let c2 = 1; c2 <= row.cellCount; c2++) {
          if (String(cellText(row.getCell(c2))).trim().toLowerCase() === "style name") { xCol = c2; break; }
        }
        break outer;
      }
    }
  }
  const map = new Map();
  for (let r = headerRow + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const code = String(cellText(row.getCell(wCol))).trim();
    const style = String(cellText(row.getCell(xCol))).trim();
    if (code && style && !map.has(code)) map.set(code, style);
  }
  if (!map.size) throw new Error('ไม่พบข้อมูล Productname / Style Name ในชีต "DATA PPS status"');
  return { name, map };
}

export function parseFile(wb, fileName, masterMap) {
  const ws = wb.getWorksheet("Export") || wb.worksheets[0];
  if (!ws) throw new Error("ไม่พบชีตข้อมูลในไฟล์");

  // Map columns by header names in row 1 (fallback to known letters)
  const want = {
    "order name": "A", "milestone crd": "W", "product name": "Y",
    "product reference": "Z", "variant name": "AA", "variant reference": "AB",
    "size label": "AC", "ean13": "AD", "quantity": "AE"
  };
  const col = {};
  ws.getRow(1).eachCell((cell, n) => {
    const h = String(cellText(cell)).trim().toLowerCase();
    if (h in want) col[h] = n;
  });
  for (const k in want) if (!col[k]) col[k] = colLetterToNum(want[k]);
  if (!cellText(ws.getRow(2).getCell(col["ean13"]))) {
    throw new Error('ไม่พบข้อมูล — เช็คว่าไฟล์มีชีต "Export" และมีคอลัมน์ EAN13');
  }

  const rows = [];
  let po = "";
  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const get = k => cellText(row.getCell(col[k]));
    const ean = String(get("ean13")).trim();
    if (!ean) continue;
    po = po || String(get("order name")).trim();
    const prodName = String(get("product name"));
    const dashIdx = prodName.indexOf(" - ");
    const orli = String(get("product reference")).trim();
    const style = masterMap ? masterMap.get(orli) : undefined;
    rows.push({
      sku: ean.length > 7 ? ean.slice(-7, -1) : ean,
      designation: style || (dashIdx >= 0 ? prodName.slice(dashIdx + 3) : prodName).trim(),
      matched: !!style,
      orli,
      color: `${String(get("variant reference")).trim()} ${beforeParen(get("variant name"))}`,
      size: beforeParen(get("size label")),
      ean,
      shipDate: fmtDate(get("milestone crd")),
      po: String(get("order name")).trim(),
      qty: Number(get("quantity")) || get("quantity"),
      hitechPo: "", bulkQty: "", remark: "", mer: ""
    });
  }
  if (!rows.length) throw new Error("ไม่พบแถวข้อมูลที่มี EAN13 ในไฟล์นี้");

  // Output name: same construct as the example, date = today
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;
  const orderFromFile = (fileName.match(/^(\d+)_/) || [])[1];
  return { name: fileName, po: po || orderFromFile || "PO", outBase: `${po || orderFromFile || "PO"}_${iso}`, rows };
}

export const outputFileName = f => `EAN for BABOLAT - ${f.outBase}.xlsx`;

// Builds the output workbook and returns the .xlsx file contents as a buffer.
export async function buildWorkbook({ rows, outBase }) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(outBase.slice(0, 31));
  ws.columns = COL_WIDTHS.map(w => ({ width: w }));

  const thin = { style: "thin" };
  const allBorders = { top: thin, left: thin, right: thin, bottom: thin };
  const fill = argb => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

  // Row 1 — instruction notes (light blue, wrapped) like the reference file
  const r1 = ws.getRow(1);
  r1.height = 91.2;
  NOTES.forEach((t, i) => {
    if (!t) return;
    const c = r1.getCell(i + 1);
    c.value = t;
    c.alignment = { wrapText: true, vertical: "top" };
    c.fill = fill(i === 11 ? "FFFFFF00" : "FFD9E1F2");
    if (i === 11) {
      c.font = { size: 12, bold: true };
      c.alignment = { horizontal: "center", vertical: "middle" };
      c.border = allBorders;
    }
  });
  ws.mergeCells("L1:M1");

  // Row 2 — headers
  const r2 = ws.getRow(2);
  r2.height = 31.2;
  HEADERS.forEach((h, i) => {
    const c = r2.getCell(i + 1);
    c.value = h;
    c.font = { size: 12, bold: true };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    c.border = allBorders;
    c.fill = fill(i === 13 ? "FFFF0000" : (i === 11 || i === 12) ? "FFFFFF00" : i === 14 ? "FFED7D31" : "FFFCE4D6");
  });

  // Data rows
  rows.forEach((r, idx) => {
    const rowNum = idx + 3;
    const row = ws.getRow(rowNum);
    row.height = 15.6;
    const bulk = String(r.bulkQty).trim();
    const vals = [
      { formula: `MID(F${rowNum},LEN(F${rowNum})-6,6)`, result: r.sku },
      r.designation, r.orli, r.color, r.size, r.ean, "Made in Thailand",
      r.shipDate, r.po, "Under Babolat Specifications", r.qty, r.hitechPo,
      bulk !== "" && !isNaN(+bulk) ? +bulk : bulk, r.remark, r.mer
    ];
    vals.forEach((v, i) => {
      const c = row.getCell(i + 1);
      c.value = (v === "" ? null : v);
      c.border = allBorders;
      if (i < 10) c.fill = fill(i === 6 ? "FFFFF2CC" : "FFFFFFFF");
      if ([1, 4, 6, 10].includes(i)) c.alignment = { horizontal: "center", vertical: "middle", wrapText: i !== 4 };
      else c.alignment = { vertical: "middle" };
      if (i === 5 || i === 11) c.numFmt = "@";
    });
  });

  return wb.xlsx.writeBuffer();
}
