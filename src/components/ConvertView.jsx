import { useMemo, useRef, useState } from "react";
import Dropzone from "./Dropzone.jsx";
import PreviewTable from "./PreviewTable.jsx";
import { outputFileName } from "../excel.js";

const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"];

export default function ConvertView({
  show, inputType, files, flatRows, master, error,
  onFiles, onRemoveFile, onEditRow, onDownload
}) {
  const isPdf = inputType === "pdf";
  const [fltPo, setFltPo] = useState("");
  const [fltSize, setFltSize] = useState("");

  const pos = useMemo(() => [...new Set(flatRows.map(r => r.po))], [flatRows]);
  const sizes = useMemo(() => [...new Set(flatRows.map(r => r.size))].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(String(a).toUpperCase());
    const ib = SIZE_ORDER.indexOf(String(b).toUpperCase());
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== ib) return ia === -1 ? 1 : -1;
    return String(a).localeCompare(b);
  }), [flatRows]);

  // A filter value that no longer exists (file removed) falls back to "all"
  const po = pos.includes(fltPo) ? fltPo : "";
  const size = sizes.includes(fltSize) ? fltSize : "";

  const shown = useMemo(() => flatRows
    .map((r, idx) => ({ r, idx }))
    .filter(x => (!po || x.r.po === po) && (!size || x.r.size === size)),
    [flatRows, po, size]);

  return (
    <div className={"view" + (show ? " show" : "")}>
      <div className="steps" aria-hidden="true">
        <span data-n="01">เลือกลูกค้า</span>
        <span data-n="02" className="on">อัปโหลด</span>
        <span data-n="03" className="on">ตรวจ / แก้ไข</span>
        <span data-n="04" className="on">ดาวน์โหลด</span>
      </div>

      <Dropzone
        onFiles={onFiles}
        accept={isPdf ? ".pdf" : ".xlsx"}
        label={isPdf ? "PDF→EAN" : "XLSX→EAN"}
        big={isPdf
          ? "ลากไฟล์ PDF (ORDER FORM) มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์ (เลือกได้หลายไฟล์)"
          : "ลากไฟล์ Excel มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์ (เลือกได้หลายไฟล์)"}
        hint={isPdf
          ? <>รองรับ .pdf — อ่านข้อมูลจากฟอร์ม ORDER FORM ของ Babolat โดยอัตโนมัติ</>
          : <>รองรับ .xlsx — ไฟล์ PO อ่านจากชีต <code>Export</code> · ไฟล์ Master Style Name (มีชีต <code>DATA PPS status</code>) วางที่ช่องนี้ได้เหมือนกัน ระบบแยกให้เอง</>}
      />

      {!isPdf && (
        <div className={"masterbar" + (master ? " loaded" : "")}>
          <b>Master Style Name:</b>&nbsp;
          <span id="masterStatus">{master
            ? `${master.name} — โหลดแล้ว ${master.map.size} styles · Designation จับคู่จาก Orli code อัตโนมัติ`
            : 'ยังไม่ได้อัปโหลด — วางไฟล์ HIT BABOLAT Orders (ชีต "DATA PPS status") เพื่อเติม Designation อัตโนมัติ'}</span>
        </div>
      )}

      <div className="error" style={error ? { display: "block" } : undefined}>{error}</div>

      <div className={"panel" + (files.length ? " show" : "")}>
        <div className="filechips">
          {files.map((f, i) => (
            <span className="fchip" key={f.name}>
              {f.name} · <b>{f.po}</b> · {f.rows.length} แถว
              <button className="rm" title="ลบไฟล์นี้" onClick={() => onRemoveFile(i)}>✕</button>
            </span>
          ))}
        </div>
        <div className="specbar">
          <div className="spec"><div className="tag">ไฟล์ต้นทาง · Source</div>
            <div className="val">{files.length === 1 ? files[0].name : files.length ? `${files.length} ไฟล์` : "—"}</div></div>
          <div className="spec"><div className="tag">PO Number</div>
            <div className="val">{files.length ? [...new Set(files.map(f => f.po))].join(" · ") : "—"}</div></div>
          <div className="spec"><div className="tag">จำนวนแถว · Rows</div>
            <div className="val">{files.length ? flatRows.length : "—"}</div></div>
          <div className="spec"><div className="tag">ไฟล์ผลลัพธ์ · Output</div>
            <div className="val accent">{files.length === 1 ? outputFileName(files[0]) : files.length ? `${files.length} ไฟล์ — แยกตาม PO` : "—"}</div></div>
          <button className="download" onClick={onDownload}>
            {files.length > 1 ? `⬇ Download (${files.length} ไฟล์)` : "⬇ Download"}
          </button>
        </div>
        <div className="note">
          <span className="chip">คอลัมน์สีเหลือง</span> แก้ไขได้ก่อนดาวน์โหลด —{" "}
          <b>2. Designation</b> จับคู่จาก Master Style Name อัตโนมัติ (ช่องเขียว = จับคู่แล้ว แก้ไขได้ · ช่องแดง = ไม่พบใน Master ต้องกรอกเอง)(ถ้าเลือก FIle DPF อันนี้จะไม่มีผล) ·{" "}
          <b>PO. Number (Hi-Tech)</b>, <b>bulk qty(PCS)</b> (จำนวนดูจาก PO ไฮเทค), <b>หมายเหตุ</b> และ <b>Mer. Hitech</b> สามารถกรอกเพิ่มได้ถ้ามีข้อมูล
        </div>
        <div className="filterbar">
          <label>PO.Number
            <select value={po} onChange={e => setFltPo(e.target.value)}>
              <option value="">ทั้งหมด · All</option>
              {pos.map(p => <option key={p}>{p}</option>)}
            </select>
          </label>
          <label>Size
            <select value={size} onChange={e => setFltSize(e.target.value)}>
              <option value="">ทั้งหมด · All</option>
              {sizes.map(s => <option key={s}>{s}</option>)}
            </select>
          </label>
          <span className="fcount">{`แสดง ${shown.length} / ${flatRows.length} แถว`}</span>
          <span className="fnote">ฟิลเตอร์ใช้ดูข้อมูลเท่านั้น — ไฟล์ที่ดาวน์โหลดมีครบทุกแถว</span>
        </div>
        <div className="table-wrap">
          <PreviewTable shown={shown} master={master} onEditRow={onEditRow} />
        </div>
        <footer>
          <span>Hi-Tech Apparel · Internal Tool</span>
          <span>{isPdf ? "PDF: ORDER FORM → EAN Sticker" : "Sheet: Export → EAN Sticker"}</span>
        </footer>
      </div>
    </div>
  );
}
