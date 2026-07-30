import { useRef, useState } from "react";

export default function Dropzone({ onFiles, accept = ".xlsx", label = "XLSX→EAN",
  big = "ลากไฟล์ Excel มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์ (เลือกได้หลายไฟล์)",
  hint }) {
  const inputRef = useRef(null);
  const [dragover, setDragover] = useState(false);

  return (
    <>
      <div
        id="dropzone"
        className={dragover ? "dragover" : ""}
        onClick={() => inputRef.current.click()}
        onDragOver={e => { e.preventDefault(); setDragover(true); }}
        onDragLeave={() => setDragover(false)}
        onDrop={e => {
          e.preventDefault();
          setDragover(false);
          if (e.dataTransfer.files.length) onFiles(e.dataTransfer.files);
        }}
      >
        <span className="glyph">{label}</span>
        <p className="big">{big}</p>
        <p className="small">{hint}</p>
      </div>
      <input
        type="file"
        id="fileInput"
        accept={accept}
        multiple
        ref={inputRef}
        onChange={e => {
          if (e.target.files.length) onFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </>
  );
}
