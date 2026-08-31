# Label Converter — Developer Guide

> The technical guide: the full column mapping, how the PDF is turned back into a table, the
> project layout and the test scripts. For a short overview of what the project is, see the
> **[README](../README.md)**.

_The Code Splite the each data cells by it gaps_

A single-file website that converts a customer PO Excel export into a barcode
sticker Excel file. Runs entirely in the browser — no install, no server, and
the Excel data never leaves your machine.

**How to run:** double-click `index.html` (internet connection required — the
PDF worker and fonts load from a CDN; see Technical notes below).

## How to use

> **📌 In short:** pick a customer → choose Excel or PDF → upload PO file(s) →
> review/edit the yellow columns → download one sticker workbook per PO.

1. **เลือกลูกค้า** — pick a customer on the first page:
   - **EAN / BABOLAT** — active.
   - **UCC** — demo only; no example input/output files yet, so the converter
     is not implemented. When example files are available it can be added.
2. **เลือกชนิดไฟล์** — after choosing the customer, a new page asks you to
   pick the input format: **Excel** (PO Export workbook) or **PDF** (Babolat
   ORDER FORM). Both produce the exact same output workbook — see "PDF
   input" below.
3. **อัปโหลด** — drag & drop (or click to select) one or **more** PO files,
   e.g. `0100000_2026-03-06.xlsx` (Excel) or `0100000.pdf` (PDF). For Excel,
   data is read from the sheet named **Export**. Files added later are
   appended; each file appears as a chip with its PO and row count (click ✕
   to remove it). Duplicate filenames are skipped.
   **Master Style Name** (Excel mode only) — drop the master workbook (e.g.
   `Master Style Name/HIT BABOLAT Orders_All orders__2026.xlsx`) into the
   same upload zone; it is auto-detected by its `DATA PPS status` sheet
   (status bar under the drop zone turns green). Upload order doesn't
   matter, and re-uploading a newer master replaces the old one. The master
   bar isn't shown in PDF mode — see "PDF input" below.
4. **ตรวจ / แก้ไข** — review the preview table. Use the **PO.Number** and
   **Size** dropdowns above the table to filter the view (filters affect the
   preview only — downloaded files always contain every row). Yellow columns
   are editable before download:
   - **2. Designation** — matched from the Master Style Name file: the row's
     Orli code is looked up against `Productname` (col W) in sheet
     `DATA PPS status`, and the matching `Style Name` (col X) is prefilled.
     Matched cells are green (still editable if you want to override). If the
     code isn't in the master the cell turns red and must be filled by hand.
     Without a master uploaded, it falls back to the product name from the
     PO file. (PDF mode: not applicable — see "PDF input" below.)
   - **PO. Number** (Hi-Tech), **หมายเหตุ**, **Mer. Hitech** — fill in manually
     if known.
5. **ดาวน์โหลด** — click **Download EAN** to get
   `EAN for BABOLAT - <PO>_<today>.xlsx` (e.g.
   `EAN for BABOLAT - 0100000_2026-07-06.xlsx`). The sheet inside is named
   `<PO>_<today>` and matches the formatting of the reference file.
   With multiple files loaded, one output workbook is downloaded **per PO
   file** (the browser may ask permission to download multiple files —
   allow it).

### PDF input

> **📌 In short:** upload the Babolat ORDER FORM PDF instead of Excel and get the
> identical output — but there's no Master matching, so the Designation comes
> straight from the PDF.

Choosing **PDF** on the format page lets you upload the Babolat **ORDER
FORM** PDF directly (e.g. `Original Data/PDF/0100000.pdf`) instead of the
Excel PO export — the output workbook is **exactly the same** as the Excel
path. A few differences from Excel mode:

- **Master Style Name is Excel-only.** PDF mode reads the Designation
  straight off the PDF (no Orli-code lookup), so the Master bar isn't shown
  and the Designation column is never auto-matched (`matched` is always
  false — fill it in manually if it needs to differ).
- **Designation = the full-name column only.** The ORDER FORM's style line
  has two descriptive columns — a short internal code (e.g. `ST TEE SAMPLE`)
  followed by the full product name (e.g. `SAMPLE CREW NECK TEE`). PDF mode
  keeps **only the full name** (the second/rightmost column) and drops the
  short code. See the extraction section below for how the two columns are
  told apart.
- **Multiple PDFs are supported**, same as Excel: drop several ORDER FORM
  PDFs and one output workbook is downloaded per PO.
- Everything else — preview, editing, filtering, download — works the same
  as Excel mode.

## Conversion logic (EAN / BABOLAT)

> **📌 In short:** each `Export`-sheet row that has an EAN13 becomes one sticker
> row, with every output column mapped from the PO file (and the Designation
> from the Master file).

Each data row of the input `Export` sheet becomes one sticker row.
Input columns are matched by header name (falling back to fixed positions),
so minor column reordering in future exports is tolerated.

| Output column                    | Source / rule                                                                                                                                                                      |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. SKU number                    | digits 7–12 of the EAN13 — written as a live formula `=MID(F,LEN(F)-6,6)`                                                                                                          |
| 2. Designation                   | Orli code matched against `Productname` (col W) in the master's `DATA PPS status` sheet → `Style Name` (col X), prefilled and editable; fallback: `Product name` (Y) after `" - "` |
| 3. Orli code                     | `Product reference` (Z)                                                                                                                                                            |
| 4. Color and color code          | `Variant reference` (AB) + space + `Variant name` (AA) without the `(code)` part                                                                                                   |
| 5. Size                          | `Size label` (AC) without the `(number)` part                                                                                                                                      |
| 6. Barcode EAN 13 of Gencod      | `EAN13` (AD), stored as text                                                                                                                                                       |
| 7. Made in Thailand              | constant text                                                                                                                                                                      |
| 8. Shipping date                 | `Milestone CRD` (W) reformatted to `dd mmm yyyy`, e.g. `15 Jul 2026`                                                                                                               |
| 9. PO.number                     | `Order name` (A)                                                                                                                                                                   |
| 10. Under Babolat Specifications | constant text                                                                                                                                                                      |
| Quantity                         | `Quantity` (AE)                                                                                                                                                                    |
| PO. Number                       | manual (Hi-Tech's own PO number)                                                                                                                                                   |
| bulk qty(PCS)                    | manual (จำนวนดูจาก PO ไฮเทค) — written as a number when numeric                                                                                                                    |
| หมายเหตุ / Mer. Hitech           | manual                                                                                                                                                                             |

Rows without an EAN13 value are skipped. Row 1 of the output contains the
same Thai instruction notes as the reference file, and the header/data styling
(fills, borders, column widths, row heights, merged `L1:M1`) reproduces the
reference workbook.

## How to Extract PDF using pdfjs-dist

> **📌 In short:** pdfjs reads positioned text from the PDF, we rebuild the table
> from the text's x/y coordinates, then read that table into the same rows as
> the Excel path.

PDF extraction uses [`pdfjs-dist`](https://github.com/mozilla/pdf.js) — the npm
build of Mozilla's PDF.js engine (the same one built into Firefox). The work is
split across two modules so the parsing logic can also run in Node tests without
a browser:

- `src/pdf.js` — browser glue that imports `pdfjs-dist` and pulls raw text out
  of the PDF.
- `src/pdf-parse.js` — pure, pdfjs-free logic that turns that text back into
  table rows.

The pipeline has three stages:

### 1. Get positioned text items (`src/pdf.js`)

> **📌 In short:** ask pdfjs for every text fragment plus its x/y position and width (Scattered text with Positions).

```js
const doc = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) })
  .promise;
const page = await doc.getPage(p);
const tc = await page.getTextContent();
```

`page.getTextContent()` does **not** return neat rows — it returns a flat list
of text fragments, each with its position on the page. For every item we keep
four fields:

- `str` — the text
- `x` = `transform[4]`, `y` = `transform[5]` — coordinates in PDF points
- `w` = the fragment's width

PDF.js has no concept of table rows or columns; it only says _"this text is at
this x,y."_ Rebuilding the table is our job (stage 2). The worker that does the
heavy lifting is version-pinned to a jsDelivr CDN build so worker and API always
match (this is why PDF mode needs an internet connection — see Technical notes).

### 2. Rebuild lines and cells from coordinates (`reconstructLines()` in `src/pdf-parse.js`)

> **📌 In short:** group the fragments back into rows (by `y`) and columns (by the
> horizontal gap between them).

- **Drop whitespace fragments first:** the PDF injects synthetic `" "` runs
  whose reported width would pollute the gap measurements, so blank fragments
  are filtered out before anything else.
- **Rows:** fragments whose `y` differs by ≤ 3 points (`Y_TOL`) are treated as
  the same visual line.
- **Cells / columns:** walking left→right, the horizontal `gap` between one
  item's end and the next item's start decides the boundary — a gap wider than
  `CELL_GAP` starts a new cell (column), a small gap becomes a space inside the
  cell (`SPACE_GAP`), and touching fragments join into one word.

#### What does "row" mean here?

A PDF doesn't store lines or tables — it stores each piece of text with an **x**
(distance from the left) and a **y** (height up the page), like sticky notes
pinned to a wall. A "row" is simply **all the text that sits at the same height**
(the same `y`) — i.e. one visual line on the page.

So pdfjs first hands us a scattered pile:

```
"0AA00000"       x=45   y=700
"ST"             x=106  y=700
"TEE"            x=118  y=700
"SAMPLE"         x=168  y=700   ...
"1000000000017"  x=324  y=680
"S"              x=411  y=680
"100"            x=440  y=680   ...
```

Grouping by `y` snaps them back into rows (and then the x-gaps split each row
into columns):

```
        x=45        x=106  x=118   x=168  ...      ← x = left-to-right
        │           │      │       │
y=700 ──┤ 0AA00000   ST     TEE     SAMPLE  CREW ..  ← ROW 1 (a style line)
        │
y=680 ──┤ 1000000000017   S     100    1.00  ..    ← ROW 2 (a barcode line)
        │
y=660 ──┤ 1000000000024   M    200    1.00  ..    ← ROW 3 (next barcode line)
```

Each horizontal band at one `y` level is one row. The `Y_TOL = 3` value just
allows a tiny 3-point wobble, since text on a line is rarely aligned to the
exact same `y`. (Think of dumping every word of this page onto separate fridge
magnets, then first sorting them into horizontal lines by height, then reading
each line left to right.)

#### Then what? Splitting a row into cells

A row is still just words sitting side by side. To turn it into table **cells**,
we walk the row left → right and watch the **gap** between one word's end and
the next word's start:

```
Row:   0AA00000      ST  TEE  SAMPLE        SAMPLE  CREW  NECK  TEE
gap:            ──31──►  4    4         ──13──►   4    4    4   4
                 BIG    small small       BIG    small  ...
```

- **Small gap (~4 pt)** → same cell → glue the words with a space.
- **Big gap (> 7 pt = `CELL_GAP`)** → start a new cell (a new column).

So the row collapses into clean cells, and doing this for every row finally
gives a real **table** — rows of cells, just like a spreadsheet:

```
[ "0AA00000" ] [ "ST TEE SAMPLE" ] [ "SAMPLE CREW NECK TEE" ]
```

`CELL_GAP` is **7 points**: in the sample, words inside a single column sit
~4 pt apart while distinct columns are ≥9 pt apart (true for both the
designation block and the numeric data block), so 7 groups a column's words
together yet still breaks between columns. This is what lets the two
DESIGNATION columns come back as separate cells (see stage 3). These thresholds
are tuned against the sample PDF and checked by `scripts/verify-pdf.mjs`.

### 3. Interpret the reconstructed lines (`parseOrderForm()` in `src/pdf-parse.js`)

> **📌 In short:** classify each rebuilt line (PO, barcode, date, color, style
> header) and emit one product row per barcode.

With lines of cells in hand, each line is classified by pattern-matching while
keeping stateful context (current style / color / ship date):

- **PO number** — `No.: 123456`
- **Data line** — a cell that is exactly 13 digits (the GENCOD/EAN13 barcode)
  emits a product row, pulling size (from the `SIZES` set) and quantity out of
  the other cells.
- **Date line** — `dd/mm/yy`, remembered as the current ship date and later
  reformatted to `15 Jul 2026`.
- **Color line** — a 3–4 digit code followed by a name.
- **Style header** — a code like `0AA00000` followed by **two** descriptive
  columns: a short internal code (`ST TEE SAMPLE`) and the full product name
  (`SAMPLE CREW NECK TEE`). Because stage 2 returns those as separate cells,
  the Designation keeps only the **last (rightmost) descriptive cell** — the
  full name — and drops the short code.
- Everything else (MADE-IN, CUSTOMS, TOTAL, page headers) is ignored.

**The key trick:** the PO, style, color and date each appear **once** as a
header line and apply to all the barcode lines _below_ them. So the parser
"remembers" the current style / color / date as it scrolls down the page and
stamps those onto every barcode row it meets:

```
0AA00000  SAMPLE CREW NECK TEE   ← remember style
2000  Sample/Sample                   ← remember color
15/07/26                            ← remember date
1000000000017  S  100               ← product row  → gets style+color+date above
1000000000024  M  200               ← product row  → gets the SAME style+color+date
4156  Sample Blue                   ← color changes → remember new color
1000000000031  S  100               ← product row  → new color, same style+date
```

Each barcode row is built by `makeRow()`, producing the **same row shape** as
the Excel path (`parseFile` in `src/excel.js`), so downstream preview, editing,
and workbook-building are identical for both inputs. If no barcode rows are
found, a Thai error is thrown asking the user to confirm it's a Babolat ORDER
FORM PDF.

#### The whole journey, end to end (Summarize Big Picture)

```
scattered text + positions  →  group by y  →  split by x-gaps  →  interpret each row
   (pdfjs, stage 1)             (rows)         (cells → table)      (rows → products)
```

In one sentence: **positioned text → rows → cells → meaning → product rows.**

> **Note:** this only works on **text-based PDFs**. A scanned/image-only PDF
> returns no text from `getTextContent()` and would require OCR instead.

---

### ⚠️ Disclaimer — this is tuned for the Babolat ORDER FORM only

> **📌 In short:** this only works reliably on the Babolat ORDER FORM — a
> different PDF layout will likely need the thresholds and patterns re-tuned, so
> always verify the output.

The `pdfjs-dist` extraction mechanism (getting text + coordinates) is generic,
but the **interpretation rules are Babolat-specific**. A different PDF template
will **not** reliably "just work" — expect to re-tune the code. Two layers are
involved:

- **Geometry thresholds** in `reconstructLines()` (`Y_TOL = 3`,
  `SPACE_GAP = 1.5`, `CELL_GAP = 7`) are calibrated against the sample PDF. A
  different generator, font size, or column spacing can cause cells to merge or
  split incorrectly — including mixing up the two designation columns.
- **Line-recognition rules** in `parseOrderForm()` are hard-coded to this
  layout: PO as `No.: <digits>`, a **13-digit** EAN13 barcode per data row,
  dates as `dd/mm/yy`, sizes from a fixed list (`XXS … 5XL`), and specific
  style/color code patterns.

A new template will likely fail or produce wrong/empty rows if barcodes(GENCOD) aren't
13 digits, dates or sizes use a different format, or the spacing differs enough
to mis-split columns. When no 13-digit barcode line is found the parser throws a
Thai error (`src/pdf-parse.js`) rather than emitting a bad file — so a
completely different template fails loudly, but a _similar-but-not-identical_
one may pass silently with incorrect data. **Always verify the output** for any
PDF that isn't the standard Babolat ORDER FORM.

---

## Project structure

> **📌 In short:** `index.html` is the shipped app; edit the source in `src/`,
> test with `scripts/`, then rebuild.

```
Make Excel to Excel/
├── index.html                 # THE deliverable — self-contained single-file build of the
│                              #   app (React + ExcelJS + CSS all inlined). This is the file
│                              #   users double-click; it is overwritten by `npm run build`.
│
├── src/                       # React source code (edit here, then rebuild)
│   ├── index.html             # Vite entry page (bare shell that loads main.jsx)
│   ├── main.jsx               # React bootstrap — mounts <App/> into the page
│   ├── App.jsx                # top-level component: customer/format selection state, theme
│   │                          #   (light/dark) toggle, routing between views
│   ├── excel.js               # all Excel logic, UI-free: readWorkbook, parseFile
│   │                          #   (reads the Export sheet), parseMaster (DATA PPS status
│   │                          #   lookup), buildWorkbook (writes the styled EAN output).
│   │                          #   Sheets are picked by exact name: a sheet named
│   │                          #   "DATA PPS status" marks a file as the master;
│   │                          #   PO files use the "Export" sheet (fallback: 1st sheet)
│   ├── pdf-parse.js           # pure PDF-to-rows logic (Node-safe, no pdfjs import): [*Hard-Code For Babolat*]
│   │                          #   reconstructLines (pdfjs text geometry → lines) and
│   │                          #   parseOrderForm (lines → the same row shape as parseFile)
│   ├── pdf.js                 # browser glue — loads pdfjs-dist, points its worker at a
│   │                          #   jsDelivr CDN build matched to the bundled version, and
│   │                          #   delegates to pdf-parse.js
│   ├── style.css              # styles (Swiss theme, light/dark variables)
│   └── components/
│       ├── SelectView.jsx     # first page — customer cards (EAN/BABOLAT active, UCC demo)
│       ├── FormatView.jsx     # second page — choose Excel or PDF as the input format
│       ├── ConvertView.jsx    # converter page — upload state, file chips, master status
│       │                      #   (Excel mode only), filters, and the Download EAN button
│       ├── Dropzone.jsx       # drag & drop / click-to-select upload zone (mode-aware:
│       │                      #   accepts .xlsx or .pdf depending on the chosen format)
│       └── PreviewTable.jsx   # preview table with editable yellow columns
│
├── scripts/                   # Node test scripts (run from this folder)
│   ├── verify.mjs             # `npm run verify` — converts the Excel example input and
│   │                          #   compares it cell-by-cell against the reference output file
│   ├── verify-pdf.mjs         # `npm run verify:pdf` — same idea for the PDF path: extracts
│   │                          #   text from the ORDER FORM PDF with pdfjs, parses it, and
│   │                          #   compares the built workbook to the same reference output
│   ├── pdf-parse.test.mjs     # `npm run test:pdf` — unit tests for parseOrderForm against
│   │                          #   literal line data (node --test)
│   └── parity.mjs             # runs the original Version/app.js in a VM and checks the
│                              #   React port produces an identical workbook
│
├── Original Data/             # example customer input files
│   ├── Excel/                 #   Excel PO export
│   │   └── 0100000_2026-03-06.xlsx
│   └── PDF/                   #   Babolat ORDER FORM PDF (same PO, alternate input format)
│       └── 0100000.pdf
├── After Convert Data/        # expected output — the shared reference used by verify.mjs
│                              #   and verify-pdf.mjs (Excel and PDF inputs must match it)
│   └── EAN for BABOLAT - 0100000_2026-03-06.xlsx
├── Master Style Name/         # master workbook(s) with the DATA PPS status sheet
│   ├── HIT BABOLAT Orders_All orders__2026.xlsx        #   (Excel mode only — see PDF input)
│   └── _Status Babolet Bulk order.xlsx
│
├── Version/                   # v1 — the original vanilla-JS single-page app, kept as the
│   ├── index.html             #   reference implementation for parity.mjs
│   ├── app.js                 #   (all logic: parsing, matching, preview, download)
│   └── style.css
│
├── dist/                      # Vite build output; build copies dist/index.html to the root : for run it as Production
│   └── index.html
│
├── vite.config.js             # Vite config: src root, React plugin, vite-plugin-singlefile
├── package.json               # scripts: dev (vite, port 5175), build, verify, verify:pdf, test:pdf
├── package-lock.json          # locked dependency versions
├── README.md                  # GitHub landing page: what the tool does, for anyone
└── docs/DEVELOPER-GUIDE.md    # this file
```

**Development workflow:** edit files in `src/`, preview with `npm run dev`
(http://localhost:5175), check with `npm run verify` (Excel path) and
`npm run verify:pdf` (PDF path), run `npm run test:pdf` for the PDF parser's
unit tests, then `npm run build` to regenerate the root `index.html`.

## Adding a new customer (e.g. UCC)

> **📌 In short:** drop in example input/output files, derive the column mapping,
> then wire up the customer's card.

1. Put an example input file and the expected output file in the two data
   folders.
2. Derive the column mapping the same way as the table above.
3. In `index.html`: add a converter view (or reuse the existing one with a
   customer-specific mapping), and point the UCC card's click handler at it
   instead of the demo message.

## Technical notes

> **📌 In short:** everything runs client-side — Excel works fully offline, but
> PDF mode and the web fonts need the internet for their CDN files.

- Excel read/write: [ExcelJS](https://github.com/exceljs/exceljs) 4.4.0,
  **bundled** into `index.html` by the Vite single-file build (no CDN, no
  network needed for the Excel path itself). PDF read: `pdfjs-dist` v4 is
  also bundled, but its worker script is loaded from a **jsDelivr CDN**,
  version-matched to the bundled `pdfjs-dist` so the worker and API always
  agree — so PDF mode still needs an internet connection. Fonts: Archivo,
  IBM Plex Sans Thai, IBM Plex Mono via Google Fonts (also CDN-loaded). If
  offline, the page falls back to system fonts and PDF conversion will not
  work until the worker loads; Excel conversion is unaffected.
- Everything runs client-side; uploaded files are processed in memory only.
- Light/dark theme follows the Windows setting, with a manual ◐ toggle
  (remembered in the browser's localStorage).
