export default function FormatView({ show, onSelect, onBack }) {
  return (
    <div className={"view" + (show ? " show" : "")}>
      <div className="steps" aria-hidden="true">
        <span data-n="01">เลือกลูกค้า</span>
        <span data-n="02" className="on">เลือกชนิดไฟล์</span>
        <span data-n="03">อัปโหลด</span>
        <span data-n="04">ดาวน์โหลด</span>
      </div>
      <div className="cards">
        <button className="card" onClick={() => onSelect("excel")}>
          <span className="code">XLSX</span>
          <h2>Excel <span style={{ color: "var(--accent)" }}>/ PO Export</span></h2>
          <p>อัปโหลดไฟล์ PO Export (ชีต <b>Export</b>) — รองรับ Master Style Name และหลายไฟล์พร้อมกัน</p>
          <span className="cta">เลือก Excel →</span>
        </button>
        <button className="card" onClick={() => onSelect("pdf")}>
          <span className="code">PDF</span>
          <h2>PDF <span style={{ color: "var(--accent)" }}>/ ORDER FORM</span></h2>
          <p>อัปโหลดไฟล์ ORDER FORM ของ Babolat (เช่น <b>0100000.pdf</b>) — อ่านข้อมูลอัตโนมัติ ได้ผลลัพธ์แบบเดียวกับ Excel</p>
          <span className="cta">เลือก PDF →</span>
        </button>
      </div>
      <div style={{ marginTop: "1rem" }}>
        <button className="back" onClick={onBack}>← เลือก Vendor</button>
      </div>
    </div>
  );
}
