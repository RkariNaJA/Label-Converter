# Diagram Flow

How the Label Converter works, from upload to the downloaded sticker workbook. See [DEVELOPER-GUIDE.md](DEVELOPER-GUIDE.md) for the column mapping and details.

## 1. Overview

What runs where: everything happens in the browser; only the PDF worker and the fonts come from the internet.

```text
┌────────────────────────────┐        ┌────────────────────────────────────────┐
│ Your PC (no server)        │───────▶│ Browser: index.html                    │
│ double-click index.html    │ upload │ single-file build (React +             │
│                            │◀───────│ ExcelJS + pdfjs-dist inlined)          │
│ Inputs:                    │download│                                        │
│  PO export .xlsx           │        │ src/App.jsx      state + routing       │
│  Master Style Name .xlsx   │        │ src/excel.js     read / build xlsx     │
│  ORDER FORM .pdf           │        │ src/pdf.js       pdfjs glue            │
└────────────────────────────┘        │ src/pdf-parse.js text -> rows          │
                                      └───────────────────┬────────────────────┘
                                                          │ HTTPS (CDN, needs internet)
                                                          ▼
                                      ┌────────────────────────────────────────┐
                                      │ Outside services                       │
                                      │                                        │
                                      │ cdn.jsdelivr.net                       │
                                      │  pdfjs-dist@<ver>/pdf.worker.min.mjs   │
                                      │  (PDF mode only)                       │
                                      │                                        │
                                      │ fonts.googleapis.com                   │
                                      │  Archivo, IBM Plex                     │
                                      │  (system fonts when offline)           │
                                      └────────────────────────────────────────┘
```

## 2. Page flow

The three views in `src/App.jsx` and what moves you between them.

```text
┌────────────────────────────────┐        ┌────────────────────────────────┐
│ 1. SelectView                  │───────▶│ 2. FormatView                  │
│ view = "select"                │ click  │ view = "format"                │
│                                │        │                                │
│ EAN / Babolat  -> next         │        │ Excel -> inputType = "excel"   │
│ UCC            -> demo message │        │ PDF   -> inputType = "pdf"     │
└────────────────────────────────┘        │ (clears files + master)        │
                                          └───────────────┬────────────────┘
                                                          │ onSelect(type)
                                                          ▼
                                   ┌──────────────────────────────────────────────┐
                                   │ 3. ConvertView                               │
                                   │ view = "ean"                                 │
                                   │                                              │
                                   │ Dropzone       accept .xlsx or .pdf          │
                                   │ masterbar      (Excel mode only)             │
                                   │ file chips     PO + row count, remove        │
                                   │ filters        PO.Number / Size (view)       │
                                   │ PreviewTable   yellow cells editable         │
                                   │ Download       one .xlsx per PO file         │
                                   │                                              │
                                   │ <- back button returns to FormatView         │
                                   └──────────────────────────────────────────────┘
```

## 3. Excel upload

What happens to each `.xlsx` dropped in Excel mode (`App.handleFiles` → `src/excel.js`).

```text
┌──────────────────────────────────────────────┐
│ Dropzone / file input                        │
│ src/components/Dropzone.jsx                  │
│ one or more .xlsx files                      │
└──────────────────────┬───────────────────────┘
                       │ onFiles(fileList)
                       ▼
┌──────────────────────────────────────────────┐
│ App.handleFiles()  (src/App.jsx)             │
│ for each file:                               │
│ 1. readWorkbook(arrayBuffer)  ExcelJS        │
│ 2. isMasterWorkbook? (has sheet              │
│    "DATA PPS status")                        │
└──────────────────────┬───────────────────────┘
                       │
                      ┌┴────────────────────────────────────────────────────────┐
                      │ yes                                                     │ no
                      ▼                                                         ▼
 ┌──────────────────────────────────────────┐            ┌──────────────────────────────────────────────┐
 │ parseMaster()  src/excel.js              │            │ parseFile()  src/excel.js                    │
 │                                          │            │                                              │
 │ find header "Productname" (col W)        │            │ 1. duplicate filename? -> skip + error       │
 │ and "Style Name" (col X)                 │            │ 2. sheet "Export" (else 1st sheet)           │
 │ -> Map(Orli code -> Style Name)          │            │ 3. columns by header name, fallback          │
 │                                          │            │    A, W, Y, Z, AA, AB, AC, AD, AE            │
 │ re-match Designation on files            │            │ 4. row without EAN13 -> skipped              │
 │ already loaded (matched = true/false)    │            │ 5. Designation = master Style Name,          │
 └────────────────────┬─────────────────────┘            │    else Product name after " - "             │
                      │                                  │ -> {name, po, outBase, rows}                 │
                      │                                  └──────────────────────┬───────────────────────┘
                      └────────────────────────────┬────────────────────────────┘
                                                   ▼
                              ┌──────────────────────────────────────────┐
                              │ App state: files[] + master              │
                              │ -> ConvertView preview table             │
                              └──────────────────────────────────────────┘
```

## 4. PDF upload

How a Babolat ORDER FORM PDF becomes the same rows as the Excel path.

```text
┌──────────────────────────────────────────────────────┐
│ App.handleFiles()  inputType = "pdf"                 │
│ duplicate filename? -> skip + error                  │
└──────────────────────────┬───────────────────────────┘
                           │ parsePdf(arrayBuffer, name)
                           ▼
┌──────────────────────────────────────────────────────┐
│ parsePdf()  src/pdf.js                               │
│                                                      │
│ pdfjsLib.getDocument() -> each page                  │
│ page.getTextContent()                                │
│ -> items {str, x, y, w}  (worker from jsDelivr)      │
└──────────────────────────┬───────────────────────────┘
                           │ text items per page
                           ▼
┌──────────────────────────────────────────────────────┐
│ reconstructLines()  src/pdf-parse.js                 │
│                                                      │
│ 1. drop whitespace-only items                        │
│ 2. same row if |dy| <= 3 pt   (Y_TOL)                │
│ 3. gap > 7 pt   -> new cell   (CELL_GAP)             │
│    gap > 1.5 pt -> space      (SPACE_GAP)            │
│ -> lines = [[cell, cell, ...], ...]                  │
└──────────────────────────┬───────────────────────────┘
                           │ all lines, all pages
                           ▼
┌──────────────────────────────────────────────────────┐
│ parseOrderForm()  src/pdf-parse.js                   │
│                                                      │
│ 1. "No.: 123456"      -> PO                          │
│ 2. 13-digit cell     -> product row (size, qty)      │
│    + current style / color / date                    │
│ 3. dd/mm/yy          -> current date                 │
│ 4. 3-4 digit + name  -> current color                │
│ 5. 0AA00000 + text   -> current style                │
│    (Designation = rightmost text cell)               │
│ 6. anything else     -> ignored                      │
│ no rows? -> throw (not an ORDER FORM)                │
└──────────────────────────┬───────────────────────────┘
                           │ same row shape as parseFile()
                           ▼
┌──────────────────────────────────────────────────────┐
│ App state: files[]  (matched = false, no master)     │
└──────────────────────────────────────────────────────┘
```

## 5. Download

One styled output workbook per uploaded PO file.

```text
┌──────────────────────────────────────────┐        ┌────────────────────────────────────────────────┐
│ Download button                          │───────▶│ buildWorkbook(file)  src/excel.js              │
│ ConvertView.jsx                          │  file  │                                                │
│                                          │◀───────│ sheet name  <PO>_<today>                       │
│ App.downloadOutput()                     │ buffer │ row 1  Thai notes, merged L1:M1                │
│ for each file in files[]                 │        │ row 2  15 headers, coloured fills              │
└────────────────────┬─────────────────────┘        │ row 3+ data, col A = MID(F,...) formula        │
                     │ Blob + <a download>          └────────────────────────────────────────────────┘
                     │ 600 ms apart
                     ▼
┌──────────────────────────────────────────┐
│ Downloads folder                         │
│ EAN for BABOLAT - <PO>_<today>.xlsx      │
│ (one file per PO)                        │
└──────────────────────────────────────────┘
```

## 6. Build and test

Edit `src/`, build the single-file `index.html`, check against the reference output.

```text
┌──────────────────────────────┐        ┌──────────────────────────────┐        ┌──────────────────────────────┐
│ src/  (edit here)            │───────▶│ dist/index.html              │───────▶│ index.html  (project root)   │
│ npm run dev                  │ build  │ vite build, all inlined      │  copy  │ THE deliverable              │
│ http://localhost:5175        │        │                              │        │                              │
│                              │        │                              │        │ users double-click it        │
│ vite.config.js:              │        │                              │        │                              │
│  react + singlefile          │        │                              │        │                              │
└──────────────┬───────────────┘        └──────────────────────────────┘        └──────────────────────────────┘
               │ tests import src/*.js directly (Node)
               ├─────────────────────────────────┬─────────────────────────────────┐
               │                                 │                                 │
               ▼                                 ▼                                 ▼
┌──────────────────────────────┐  ┌──────────────────────────────┐  ┌──────────────────────────────┐
│ npm run verify               │  │ npm run verify:pdf           │  │ npm run test:pdf             │
│ scripts/verify.mjs           │  │ scripts/verify-pdf.mjs       │  │ scripts/pdf-parse.test.mjs   │
│                              │  │                              │  │                              │
│ Original Data/Excel + Master │  │ Original Data/PDF/*.pdf      │  │ parseOrderForm unit tests    │
│ -> compare every cell to     │  │ -> compare every cell to     │  │ (node --test)                │
│ After Convert Data/*.xlsx    │  │ the same reference .xlsx     │  │ + parity.mjs vs Version/     │
└──────────────────────────────┘  └──────────────────────────────┘  └──────────────────────────────┘
```
