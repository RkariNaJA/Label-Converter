# Label Converter

**Turns a customer's PO export — Excel *or* PDF — into the EAN barcode sticker workbook, one file per PO.**

<p>
  <img alt="React 18" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black">
  <img alt="Vite 5" src="https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white">
  <img alt="JavaScript ESM + JSX" src="https://img.shields.io/badge/JavaScript-ESM%20%2B%20JSX-F7DF1E?logo=javascript&logoColor=black">
  <img alt="ExcelJS 4.4" src="https://img.shields.io/badge/ExcelJS-4.4-217346">
  <img alt="PDF.js via pdfjs-dist v4" src="https://img.shields.io/badge/PDF.js-pdfjs--dist%20v4-E4405F?logo=mozilla&logoColor=white">
  <img alt="Node.js test scripts" src="https://img.shields.io/badge/Node.js-verify%20scripts-5FA04E?logo=nodedotjs&logoColor=white">
  <img alt="No backend: single HTML file" src="https://img.shields.io/badge/no%20backend-single%20HTML%20file-0A7EA4">
  <img alt="Status: internal deployment" src="https://img.shields.io/badge/status-internal%20deployment-success">
</p>

Used at **Hi-Tech Apparel** to produce the barcode sticker file for a garment order. Drop in the
customer's PO export and get back `EAN for BABOLAT - <PO>_<date>.xlsx`, formatted exactly like the
workbook it replaces. Everything happens in the browser — the order data never leaves the machine.

```
PO export (Excel or ORDER FORM PDF)  →  preview & edit  →  EAN sticker workbook (one per PO)
```

> That output file is the input of **[Carton-Box-Generator](https://github.com/RkariNaJA/Carton-Box-Generator)**,
> which turns it into the carton packing list — the two tools are two steps of the same job.

![Excel PO export converted, with the Master Style Name file matched](docs/images/label-converter-excel.jpg)

<sub>Excel mode with a master workbook loaded — 102 styles read, and the Designation column
(green) matched automatically from the Orli code. The yellow columns are the ones you can edit
before download. Filenames, POs, SKUs, EANs, style and colour codes are blurred.</sub>

---

## The problem it solves

The sticker workbook used to be re-typed from the customer's PO export: 14 columns per row, the
6-digit SKU cut out of each EAN-13 by hand, the style name looked up in a master file, dates
reformatted, and the whole thing styled to match the reference workbook. Slow, and every retype is
a chance to put the wrong barcode on a garment.

This reads the PO file and writes the finished workbook — including the parts that are easy to get
wrong:

- **The SKU stays a live formula** (`=MID(F,LEN(F)-6,6)`), so it can never drift from its EAN-13.
- **The style name is looked up for you** in the *Master Style Name* workbook (Orli code →
  `Style Name`). Matched cells turn green, unmatched ones turn red so nothing ships unnamed.
- **EAN-13s are written as text**, so Excel cannot eat a leading zero or turn them into `3.32E+12`.
- **Rows with no EAN-13 are skipped**, and each PO in the batch gets its own workbook.

---

## Features

- **Two input formats, one output.** Read the **Excel** PO export, or the Babolat **ORDER FORM
  PDF** directly — both produce an identical workbook.
- **Several files at once** — every PO you drop becomes its own downloaded workbook; each file
  shows as a chip with its PO and row count.
- **Editable preview.** The yellow columns (Designation, Hi-Tech PO number, หมายเหตุ, Mer. Hitech)
  can be fixed before download; green = matched from the master, red = needs filling in.
- **Filter the preview** by PO number and size — the downloaded files always contain every row.
- **Formatting reproduced**: fills, borders, column widths, row heights, the merged `L1:M1` cell
  and the Thai instruction notes in row 1.
- **Light/dark theme** following the Windows setting, with a manual toggle.
- **Thai + English UI**, matching how the team already talks about the steps
  (เลือกลูกค้า → เลือกชนิดไฟล์ → อัปโหลด → ตรวจ/แก้ไข → ดาวน์โหลด).

---

## Using it

Open **`index.html`** in a browser — the whole app is that one file.

1. **Pick the customer** — EAN / BABOLAT (UCC is a placeholder until example files exist).
2. **Pick the input format** — Excel or PDF.
3. **Drop the PO file(s)**, plus the *Master Style Name* workbook if you are in Excel mode (it is
   recognised by its `DATA PPS status` sheet, in any upload order).
4. **Check the preview** and fill in the yellow columns.
5. **Download EAN** — one workbook per PO.

![The same conversion, reading the Babolat ORDER FORM PDF instead](docs/images/label-converter-pdf.jpg)

<sub>PDF mode: the Babolat ORDER FORM is read directly and produces the identical workbook. There
is no master lookup here, so the Designation comes straight off the PDF (yellow, editable).</sub>

> `index.html` is build output and is not committed here. From a fresh clone, build it once with
> `npm install && npm run build`.
>
> **PDF mode needs an internet connection** (the PDF.js worker and the web fonts come from a CDN).
> The Excel path is fully offline.

---

## Under the hood

| | |
|---|---|
| **Built with** | React 18 + Vite 5 (single-file build), [ExcelJS](https://github.com/exceljs/exceljs) 4.4 for reading and writing Excel, [PDF.js](https://mozilla.github.io/pdf.js/) (`pdfjs-dist` v4) for the PDF path |
| **Excel logic** | [`src/excel.js`](src/excel.js) — `parseFile` (the `Export` sheet), `parseMaster` (`DATA PPS status` lookup), `buildWorkbook` (the styled output) |
| **PDF logic** | [`src/pdf-parse.js`](src/pdf-parse.js) — pure, browser-free: rebuilds the table from the text's x/y coordinates (group by `y` → split on x-gaps → interpret each line), so it can be unit-tested in Node |
| **Checked by** | `npm run verify` (Excel path, cell by cell against the reference workbook), `npm run verify:pdf` (same, from the PDF), `npm run test:pdf` (parser unit tests), `scripts/parity.mjs` (React port vs the original v1 app) |

```bash
npm install
npm run dev          # live preview on :5175
npm run build        # rebuild the single-file index.html
npm run verify       # Excel path vs the reference output
npm run verify:pdf   # PDF path vs the same reference
npm run test:pdf     # PDF parser unit tests
```

⚠️ The PDF reader is **tuned to the Babolat ORDER FORM**. The text-extraction mechanism is
generic, but the geometry thresholds and line patterns are layout-specific — a different template
may need re-tuning, so always verify the output. Details in the developer guide.

---

## Documentation

**[docs/DEVELOPER-GUIDE.md](docs/DEVELOPER-GUIDE.md)** — the full guide: every output column and
where it comes from, how PDF text becomes table rows (with diagrams), the project layout, the test
scripts, and how to add a new customer.

---

<sub>Internal tool for HI-TECH APPAREL · the example PO files, master workbooks and reference
output (`Original Data/`, `Master Style Name/`, `After Convert Data/`, and any spreadsheet or PDF)
are excluded by `.gitignore` and stay on the local machine.</sub>
