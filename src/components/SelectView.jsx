import { useEffect, useState } from "react";

export default function SelectView({ show, onSelectCustomer }) {
  const [demoMsg, setDemoMsg] = useState(false);

  useEffect(() => { if (!show) setDemoMsg(false); }, [show]);

  return (
    <div className={"view" + (show ? " show" : "")}>
      <div className="steps" aria-hidden="true">
        <span data-n="01" className="on">เลือกลูกค้า</span>
        <span data-n="02">เลือกชนิดไฟล์</span>
        <span data-n="03">อัปโหลด</span>
        <span data-n="04">ดาวน์โหลด</span>
      </div>
      <div className="cards">
        <button className="card" onClick={onSelectCustomer}>
          <span className="code">EAN-13</span>
          <h2>EAN <span style={{ color: "var(--accent)" }}>/ Babolat</span></h2>
          <p>แปลงไฟล์ PO Export (ชีต <b>Export</b>) เป็นไฟล์สติกเกอร์
            <b> EAN for BABOLAT</b> — Barcode EAN 13 of Gencod</p>
          <span className="cta">เริ่มใช้งาน →</span>
        </button>
        <button className="card demo" onClick={() => setDemoMsg(v => !v)}>
          <span className="badge">DEMO</span>
          <span className="code">UCC</span>
          <h2>UCC</h2>
          <p>สำหรับ Mode UCC — ยังไม่มีไฟล์ตัวอย่าง Input / Output
            จึงยังไม่เปิดใช้งานตัวแปลง</p>
          <span className="cta">ยังไม่เปิดใช้งาน</span>
        </button>
      </div>
      <div className={"demo-msg" + (demoMsg ? " show" : "")}>
        <b>UCC ยังเป็นเดโม่</b> — ยังไม่มีไฟล์ตัวอย่างสำหรับ UCC
        เมื่อได้ไฟล์ตัวอย่าง Input / Output แล้ว จะเพิ่มตัวแปลงให้ใช้งานได้ทันที
      </div>
    </div>
  );
}
