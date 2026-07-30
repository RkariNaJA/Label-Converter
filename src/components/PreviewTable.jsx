import { HEADERS } from "../excel.js";

// column index -> editable row field (same map as the original renderPreview)
const MANUAL = { 1: "designation", 11: "hitechPo", 12: "bulkQty", 13: "remark", 14: "mer" };

export default function PreviewTable({ shown, master, onEditRow }) {
  return (
    <table id="preview">
      <thead>
        <tr>
          {HEADERS.map((h, i) => (
            <th key={h} className={i === 13 ? "remark" : i in MANUAL ? "manual" : ""}>
              {i === 1 ? <div className="col-resize" title="ลากขอบเพื่อปรับความกว้างคอลัมน์">{h}</div> : h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {shown.map(({ r, idx }) => {
          const vals = [r.sku, null, r.orli, r.color, r.size, r.ean, "Made in Thailand",
            r.shipDate, r.po, "Under Babolat Specifications", r.qty, null, null, null, null];
          return (
            <tr key={idx}>
              {vals.map((v, i) => {
                if (i in MANUAL) {
                  let cls = "", tip;
                  if (i === 1 && r.matched) {
                    cls = " matched";
                    tip = "จับคู่จาก Master Style Name แล้ว — แก้ไขได้ถ้าต้องการ";
                  } else if (i === 1 && master && !r.matched) {
                    cls = " nomatch";
                    tip = "ไม่พบ Orli code นี้ใน Master Style Name — กรอกเอง";
                  }
                  return (
                    <td key={i} className={"editable" + cls} title={tip}>
                      <input
                        value={r[MANUAL[i]]}
                        onChange={e => onEditRow(idx, MANUAL[i], e.target.value)}
                      />
                    </td>
                  );
                }
                return <td key={i} className={i === 10 ? "num" : ""}>{String(v ?? "")}</td>;
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
