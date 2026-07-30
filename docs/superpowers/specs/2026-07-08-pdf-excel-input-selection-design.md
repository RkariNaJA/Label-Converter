# Design: PDF or Excel input → same output

**Date:** 2026-07-08
**Project:** Label Converter — Hi-Tech Apparel (Make Excel to Excel)

## Goal

Let the user choose the input format — **PDF** or **Excel** — on a dedicated
selection page *before* uploading any file. Both formats produce the **exact
same output** as the current Excel-to-Excel converter (`EAN for BABOLAT -
<PO>_<today>.xlsx`).

Today the app only accepts the customer PO Excel export (the `Export` sheet).
This adds a second accepted input: the Babolat **ORDER FORM** PDF (example:
`Original Data/PDF/0100000.pdf`), which contains all the same source data.

## Feasibility (confirmed)

Comparing the sample PDF against the reference output
(`After Convert Data/EAN for BABOLAT - 0100000_2026-03-06.xlsx`), every output
column can be sourced from the PDF:

| Output column | PDF source |
| --- | --- |
| 1. SKU number | derived from EAN13 (same formula as Excel mode) |
| 2. Designation | STYLE description (e.g. `SAMPLE CREW NECK TEE`) |
| 3. Orli code | STYLE code (e.g. `0AA00000`) |
| 4. Color and color code | COLOR line (e.g. `2000 Sample/Sample`) |
| 5. Size | GENCOD data row (S / M / L / XL / XXL) |
| 6. Barcode EAN 13 of Gencod | GENCOD (13-digit number) |
| 7. Made in Thailand | constant |
| 8. Shipping date | TIME (`15/07/26`) → `15 Jul 2026` |
| 9. PO.number | Order No (`0100000`) |
| 10. Under Babolat Specifications | constant |
| Quantity | QTIES (e.g. `100`) |
| PO. Number / bulk qty / หมายเหตุ / Mer. Hitech | manual (unchanged) |

## Flow & architecture

A new format-selection step is inserted between customer selection and upload.
Both parsers produce an **identical row shape**, so everything downstream is
reused unchanged:

```
เลือกลูกค้า (EAN/Babolat)  →  เลือกชนิดไฟล์ [EXCEL | PDF]  →  อัปโหลด → ตรวจ/แก้ไข → ดาวน์โหลด
   SelectView                    FormatView (NEW)              ConvertView (reused, view="ean")
```

### Components

- **`src/App.jsx`** — add `inputType` state (`"excel" | "pdf"`) and a new
  `"format"` value in the existing `view` state machine. The convert view keeps
  its current `"ean"` value, so the flow becomes `select` → `format` → `ean`.
  `handleFiles` branches on `inputType`:
  - Excel → existing `readWorkbook` / `isMasterWorkbook` / `parseFile`.
  - PDF → new `parsePdf`.
  Both return `{ name, po, outBase, rows }`.
- **`src/components/FormatView.jsx`** (new) — two cards (Excel / PDF) styled like
  the existing customer cards; back button returns to customer select. Selecting
  a card sets `inputType` and advances to the convert view.
- **Reused unchanged:** `ConvertView`, `PreviewTable`, `Dropzone`,
  `buildWorkbook`, `outputFileName`. Output workbooks are byte-for-byte the same
  regardless of input format.

### PDF-mode differences in `ConvertView`

- The **Master Style Name** bar is hidden when `inputType === "pdf"`.
- `Dropzone` accepts `.pdf` in PDF mode (`.xlsx` in Excel mode).
- Multiple PDFs are supported, matching Excel mode: one output workbook per PDF,
  named by that PDF's PO.

## PDF parsing — new `src/pdf.js`

Uses `pdfjs-dist` (bundled via Vite single-file build, same as ExcelJS) to
extract text items, reconstruct lines by y-position, then run a small
**stateful line parser** over the Babolat order form. Current style / color /
ship-date / PO carry forward until a new one appears.

| PDF line | Rule | Fills |
| --- | --- | --- |
| `Order No. 0100000` (or `No 0100000`) | capture digits | PO (col 9) |
| `0AA00000 … SAMPLE CREW NECK TEE` | first token = code; trailing description = designation | Orli code (3), Designation (2) |
| `MADE-IN … CUSTOMS:…` | skip | — |
| `2000 Sample/Sample` | kept whole | Color (4) |
| `15/07/26` | reformat via existing `fmtDate` | Ship date (8) → `15 Jul 2026` |
| `1000000000017 100 1.00 S …` | EAN(13d), qty, size | EAN13 (6), SKU (1), Size (5), Qty (11) |
| `ORD TOTAL: … TOTAL: …` | skip | — |

The row object built by `parsePdf` matches `parseFile`'s output exactly:
`{ sku, designation, matched:false, orli, color, size, ean, shipDate, po, qty,
hitechPo:"", bulkQty:"", remark:"", mer:"" }`. `matched` is always `false`
(no master lookup), so all Designation cells start plain and editable.
`outBase` / `outputFileName` use the same `<PO>_<today>` construction.

Constants (Made in Thailand, Under Babolat Specifications) and the manual
columns are produced by the shared `buildWorkbook`, unchanged.

## Error handling

- No GENCOD/EAN rows extracted → friendly Thai error in the same style as the
  Excel path (e.g. "ไม่พบข้อมูลบาร์โค้ดในไฟล์ PDF").
- Malformed / unrecognized lines are skipped rather than aborting.

## Testing

- **`scripts/verify-pdf.mjs`** (new) — mirrors `verify.mjs`: parse
  `Original Data/PDF/0100000.pdf`, build the workbook, compare cell-by-cell
  against `After Convert Data/EAN for BABOLAT - 0100000_2026-03-06.xlsx`. Because
  we have both the PDF and its expected output, this is a real ground-truth test.
  `pdfjs-dist` legacy build runs in Node.
- Add an npm script `verify:pdf` alongside the existing `verify`.

## Known assumption / risk

The parser targets **this Babolat ORDER FORM layout** (the single sample
provided). A structurally different PDF may require parser adjustments. The
verify script guards against regressions on the known layout.

## Build / offline note

`pdfjs-dist` is bundled into the single-file `index.html` by
`vite-plugin-singlefile`, the same way ExcelJS already is. The PDF worker is run
on the main thread (no separate worker file), which keeps the single-file build
self-contained. This increases `index.html` size.

## Out of scope

- UCC customer (still demo-only).
- Master Style Name lookup in PDF mode.
- PDF layouts other than the Babolat ORDER FORM.
