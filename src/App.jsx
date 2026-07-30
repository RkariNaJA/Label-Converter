import { useEffect, useMemo, useState } from "react";
import SelectView from "./components/SelectView.jsx";
import FormatView from "./components/FormatView.jsx";
import ConvertView from "./components/ConvertView.jsx";
import { readWorkbook, isMasterWorkbook, parseMaster, parseFile, buildWorkbook, outputFileName } from "./excel.js";
import { parsePdf } from "./pdf.js";

export default function App() {
  const [view, setView] = useState("select"); // "select" | "format" | "ean"
  const [inputType, setInputType] = useState("excel"); // "excel" | "pdf"
  const [files, setFiles] = useState([]);     // {name, po, outBase, rows} per uploaded file
  const [master, setMaster] = useState(null); // {name, map: Map(Productname -> Style Name)}
  const [error, setError] = useState("");

  useEffect(() => { window.scrollTo(0, 0); }, [view]);

  function toggleTheme() {
    const cur = document.documentElement.dataset.theme ||
      (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("theme", next);
  }

  async function handleFiles(fileList) {
    setError("");
    const errs = [];
    let nextMaster = master;
    let nextFiles = files;
    for (const file of Array.from(fileList)) {
      try {
        if (inputType === "pdf") {
          if (nextFiles.some(f => f.name === file.name)) {
            errs.push(`${file.name} — เพิ่มไว้แล้ว ข้ามไฟล์ซ้ำ`);
            continue;
          }
          nextFiles = [...nextFiles, await parsePdf(await file.arrayBuffer(), file.name)];
          continue;
        }
        const wb = await readWorkbook(await file.arrayBuffer());
        if (isMasterWorkbook(wb)) {
          nextMaster = parseMaster(wb, file.name);
          continue;
        }
        if (nextFiles.some(f => f.name === file.name)) {
          errs.push(`${file.name} — เพิ่มไว้แล้ว ข้ามไฟล์ซ้ำ`);
          continue;
        }
        nextFiles = [...nextFiles, parseFile(wb, file.name, nextMaster ? nextMaster.map : null)];
      } catch (err) {
        console.error(err);
        errs.push(`${file.name} — ${err.message}`);
      }
    }
    if (nextMaster !== master && nextMaster) {
      nextFiles = nextFiles.map(f => ({
        ...f,
        rows: f.rows.map(r => {
          const style = nextMaster.map.get(r.orli);
          return { ...r, matched: !!style, designation: style || r.designation };
        })
      }));
      setMaster(nextMaster);
    }
    setFiles(nextFiles);
    if (errs.length) setError(errs.join("   |   "));
  }

  function removeFile(i) {
    setFiles(fs => fs.filter((_, idx) => idx !== i));
  }

  // Editable cells address rows by their index in the flattened list (file order)
  function editRow(flatIdx, key, value) {
    setFiles(fs => {
      let i = flatIdx;
      return fs.map(f => {
        if (i < 0 || i >= f.rows.length) { i -= f.rows.length; return f; }
        const rows = f.rows.slice();
        rows[i] = { ...rows[i], [key]: value };
        i = -1;
        return { ...f, rows };
      });
    });
  }

  async function downloadOutput() {
    // one output workbook per uploaded file, named by its own PO
    for (let i = 0; i < files.length; i++) {
      const buf = await buildWorkbook(files[i]);
      const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = outputFileName(files[i]);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      if (i < files.length - 1) await new Promise(res => setTimeout(res, 600));
    }
  }

  const flatRows = useMemo(() => files.flatMap(f => f.rows), [files]);

  return (
    <div className="wrap">
      <header>
        <div className="brand">
          <div className="barcode" aria-hidden="true"></div>
          <h1>Label Converter <span className="thin">{view === "ean" ? "/ Babolat" : "/ Hi-Tech"}</span></h1>
          <div className="tagline">
            {view === "ean"
              ? <>อัปโหลดไฟล์ PO (เช่น <b>0100000_2026-03-06.xlsx</b>) → ได้ไฟล์ <b>EAN for BABOLAT - &lt;PO&gt;_&lt;วันนี้&gt;.xlsx</b> อัตโนมัติ</>
              : <>เลือก Mode File แล้วอัปโหลดไฟล์ PO เพื่อสร้างไฟล์สติกเกอร์บาร์โค้ดอัตโนมัติ</>}
          </div>
        </div>
        <div className="hdr-actions">
          <button className="back" hidden={view !== "ean"} onClick={() => setView("format")}>← เลือกชนิดไฟล์</button>
          <button id="themeBtn" title="สลับโหมดสว่าง/มืด" aria-label="Toggle theme" onClick={toggleTheme}>◐</button>
        </div>
      </header>

      <SelectView show={view === "select"} onSelectCustomer={() => setView("format")} />

      <FormatView
        show={view === "format"}
        onSelect={(type) => { setInputType(type); setFiles([]); setMaster(null); setError(""); setView("ean"); }}
        onBack={() => setView("select")}
      />

      <ConvertView
        show={view === "ean"}
        inputType={inputType}
        files={files}
        flatRows={flatRows}
        master={master}
        error={error}
        onFiles={handleFiles}
        onRemoveFile={removeFile}
        onEditRow={editRow}
        onDownload={downloadOutput}
      />
    </div>
  );
}
