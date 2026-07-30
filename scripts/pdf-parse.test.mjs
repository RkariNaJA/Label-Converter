import { test } from "node:test";
import assert from "node:assert/strict";
import { parseOrderForm } from "../src/pdf-parse.js";

// Lines as reconstructLines would produce them (cells left-to-right).
// NOTE: all values below are synthetic placeholders, not real order data.
const LINES = [
  ["ORDER FORM - No 0100000 / 1", "Page:", "1"],
  ["0AA00000", "ST TEE SAMPLE", "SAMPLE CREW NECK TEE", "2/5"],
  ["MADE-IN: THA THAILAND", "CUSTOMS:0000000000"],
  ["1000", "Sample/Sample"],
  ["15/07/26"],
  ["1000000000017", "100", "1.00", "S", "100.00"],
  ["1000000000024", "200", "1.00", "M", "200.00"],
  ["4156", "Sample Blue"],
  ["15/07/26"],
  ["1000000000031", "100", "1.00", "S", "100.00"],
  ["ORD TOTAL:", "400", "TOTAL:", "400.00"],
];

test("parses PO number", () => {
  const out = parseOrderForm(LINES, "0100000.pdf");
  assert.equal(out.po, "0100000");
});

test("first row maps every auto column", () => {
  const { rows } = parseOrderForm(LINES, "0100000.pdf");
  const r = rows[0];
  assert.equal(r.ean, "1000000000017");
  assert.equal(r.sku, "000001");
  assert.equal(r.orli, "0AA00000");
  // Designation keeps only the LAST descriptive column (the full product name),
  // dropping the short internal code column that precedes it.
  assert.equal(r.designation, "SAMPLE CREW NECK TEE");
  assert.equal(r.color, "1000 Sample/Sample");
  assert.equal(r.size, "S");
  assert.equal(r.qty, 100);
  assert.equal(r.shipDate, "15 Jul 2026");
  assert.equal(r.po, "0100000");
  assert.equal(r.matched, false);
});

test("carries style forward, switches color", () => {
  const { rows } = parseOrderForm(LINES, "0100000.pdf");
  assert.equal(rows.length, 3);
  assert.equal(rows[2].color, "4156 Sample Blue");
  assert.equal(rows[2].orli, "0AA00000");
  assert.equal(rows[2].ean, "1000000000031");
});

test("skips TOTAL line (no phantom row)", () => {
  const { rows } = parseOrderForm(LINES, "0100000.pdf");
  assert.ok(rows.every(r => r.ean.length === 13));
});

test("outBase uses PO and today", () => {
  const { outBase } = parseOrderForm(LINES, "0100000.pdf");
  assert.match(outBase, /^0100000_\d{4}-\d{2}-\d{2}$/);
});

test("spaced date item (real-PDF form) still parses to shipDate", () => {
  const spaced = [
    ["0AA00000", "ST TEE SAMPLE", "SAMPLE CREW NECK TEE"],
    ["1000", "Sample/Sample"],
    ["1 5 / 0 7 / 2 6"],
    ["1000000000017", "100", "1.00", "S", "100.00"],
  ];
  const { rows } = parseOrderForm(spaced, "0100000.pdf");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].shipDate, "15 Jul 2026");
});
