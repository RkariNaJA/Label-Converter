// Pure PDF-to-rows logic for the Babolat ORDER FORM. No pdfjs import here so
// this module runs in Node tests and in the browser unchanged. Produces the
// same row shape as src/excel.js parseFile.
import { fmtDate } from "./excel.js";

export const SIZES = new Set(["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"]);

const nospace = s => String(s).replace(/\s+/g, "");
const hasAlpha = s => /[A-Za-z]/.test(String(s));

// "15/07/26" (dd/mm/yy) -> "15 Jul 2026", via the existing ISO-aware fmtDate.
function pdfDate(text) {
  const m = String(text).match(/(\d{2})\/(\d{2})\/(\d{2})/);
  if (!m) return "";
  const [, d, mo, y] = m;
  return fmtDate(`20${y}-${mo}-${d}`);
}

function makeRow({ ean, size, qty, style, color, date, po }) {
  const sku = ean.length > 7 ? ean.slice(-7, -1) : ean;
  return {
    sku,
    designation: style.desig,
    matched: false,
    orli: style.code,
    color,
    size,
    ean,
    shipDate: pdfDate(date),
    po,
    qty: Number(qty) || qty || "",
    hitechPo: "", bulkQty: "", remark: "", mer: ""
  };
}

// items: [{ str, x, y, w }] from a pdfjs text layer. Returns lines (top->bottom),
// each a list of cell strings (left->right). Thresholds are in PDF points and
// are tuned against the sample in Task 3 (scripts/verify-pdf.mjs).
export function reconstructLines(items) {
  const Y_TOL = 3;       // items within this Δy are the same visual line
  const SPACE_GAP = 1.5; // gap that means "space between words" inside a cell
  // pdfjs emits each word of a column as its own fragment, so a cell is only a
  // real *column* when the gap to the next fragment is wide. In the sample,
  // words inside one column sit ~4 pt apart while distinct columns are ≥9 pt
  // apart (both in the designation block and the numeric data block), so a
  // threshold of 7 groups a column's words together yet still breaks between
  // columns. This is what lets the two DESIGNATION columns (short code vs. full
  // name) come back as separate cells so parseOrderForm can keep only the full
  // name. Negative gaps (overlapping fragments) fall below SPACE_GAP and are
  // simply concatenated. Tuned against the sample; see scripts/verify-pdf.mjs.
  const CELL_GAP = 7;    // gap (pt) that starts a new column/cell

  // Drop whitespace-only fragments: the PDF injects synthetic " " runs whose
  // reported width pollutes the inter-item gaps. Removing them first is what
  // makes the CELL_GAP threshold above reliable (words in a column ~4 pt apart,
  // columns ≥9 pt apart). SPACE_GAP re-inserts spaces between kept words.
  const its = items.filter(it => it.str != null && String(it.str).trim().length);
  const byLine = [];
  for (const it of [...its].sort((a, b) => (b.y - a.y) || (a.x - b.x))) {
    let line = byLine.find(l => Math.abs(l.y - it.y) <= Y_TOL);
    if (!line) { line = { y: it.y, items: [] }; byLine.push(line); }
    line.items.push(it);
  }
  return byLine.map(line => {
    const xs = line.items.sort((a, b) => a.x - b.x);
    const cells = [];
    let cell = "", prevEnd = null;
    for (const it of xs) {
      if (prevEnd != null) {
        const gap = it.x - prevEnd;
        if (gap > CELL_GAP) { if (cell.trim()) cells.push(cell.trim()); cell = ""; }
        else if (gap > SPACE_GAP) cell += " ";
      }
      cell += it.str;
      prevEnd = it.x + (it.w || 0);
    }
    if (cell.trim()) cells.push(cell.trim());
    return cells;
  });
}

export function parseOrderForm(lines, fileName) {
  let po = "";
  let curStyle = null, curColor = "", curDate = "";
  const rows = [];

  for (const cells of lines) {
    const text = cells.join(" ");

    if (!po) {
      const m = text.match(/No\.?\s*:?\s*(\d{6,})/);
      if (m) po = m[1];
    }

    // Data line: contains a 13-digit GENCOD token.
    const eanCell = cells.find(c => /^\d{13}$/.test(nospace(c)));
    if (eanCell) {
      const ean = nospace(eanCell);
      let size = "", qty = "";
      for (const c of cells) {
        const t = nospace(c).toUpperCase();
        if (!size && SIZES.has(t)) size = t;
        if (!qty && /^\d+$/.test(t) && t !== ean) qty = t;
      }
      if (curStyle && size) {
        rows.push(makeRow({ ean, size, qty, style: curStyle, color: curColor, date: curDate, po }));
      }
      continue;
    }

    // Date-only line (dd/mm/yy) — set the current ship date.
    if (/^\d{2}\/\d{2}\/\d{2}$/.test(nospace(text))) {
      curDate = nospace(text);
      continue;
    }

    // Color line: first cell is a 3-4 digit color code followed by a name.
    if (/^\d{3,4}$/.test(nospace(cells[0] || "")) && hasAlpha(text)) {
      curColor = text.replace(/\s+/g, " ").trim();
      continue;
    }

    // Style header: first cell like "0AA00000" plus an alpha description.
    if (cells.length >= 2 && /^\d[A-Z0-9]{5,}$/.test(nospace(cells[0])) && hasAlpha(text)) {
      const code = nospace(cells[0]);
      // The style line has two descriptive columns: a short internal code
      // (e.g. "ST TEE SAMPLE") followed by the full product name
      // ("SAMPLE CREW NECK TEE"). We want only the full name, so take the
      // LAST alpha-bearing column. reconstructLines groups each column's words
      // into one cell, so this is the rightmost descriptive cell (trailing
      // non-text tokens like a "2/5" page marker are dropped by hasAlpha).
      const descs = cells.slice(1).map(c => c.trim()).filter(hasAlpha);
      const desig = (descs.length ? descs[descs.length - 1] : "").replace(/\s+/g, " ").trim();
      curStyle = { code, desig };
      continue;
    }
    // Everything else (MADE-IN / CUSTOMS / TOTAL / page headers) is skipped.
  }

  if (!rows.length) {
    throw new Error('ไม่พบข้อมูลบาร์โค้ดในไฟล์ PDF (ตรวจว่าเป็นไฟล์ ORDER FORM ของ Babolat)');
  }

  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const orderFromFile = (fileName.match(/(\d{4,})/) || [])[1];
  const finalPo = po || orderFromFile || "PO";
  return {
    name: fileName,
    po: finalPo,
    outBase: `${finalPo}_${iso}`,
    rows: rows.map(r => ({ ...r, po: r.po || finalPo }))
  };
}
