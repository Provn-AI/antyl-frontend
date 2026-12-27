"use client";

import { useRef, useState } from "react";
import { UploadCloud, FileText, X, AlertCircle } from "lucide-react";

interface ResumeUploadProps {
  onFileSelect: (file: File | null) => void;
}

const MAX_FILE_SIZE = 0.2 * 1024 * 1024; // 200kb
const VALID_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

// Looks for the resume drop zone. Colours and font come from the Antyl UI kit,
// with fallbacks. Class names start with "rsu-" so they never clash.
const RESUME_UPLOAD_CSS = `
  .rsu, .rsu * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
  .rsu { color: var(--ink, #1A1A1A); }
  :where(.rsu) :where(p) { margin: 0; }
  .rsu-input { display: none; }

  .rsu-drop {
    display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
    padding: 44px 24px; border-radius: 24px; border: 2px dashed #DED6CC; background: #FFFCF9; cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition: border-color .2s ease, background .2s ease, transform .2s var(--ease, cubic-bezier(.22, 1, .36, 1));
    animation: rsuIn .4s var(--ease, cubic-bezier(.22, 1, .36, 1)) backwards;
  }
  /* While a file is dragged over it: coral and slightly lifted */
  .rsu-drop.dragging { border-color: var(--coral, #FF6B4D); background: #FFF4EE; transform: scale(1.01); }
  .rsu-drop.dragging .rsu-cloud { transform: translateY(-4px); }

  .rsu-cloud {
    display: grid; place-items: center; width: 60px; height: 60px; margin-bottom: 16px; border-radius: 20px;
    background: #fff; color: var(--coral, #FF6B4D);
    box-shadow: 0 0 0 1px rgba(17,17,26,.05), 0 10px 22px -12px rgba(17,17,26,.35);
    transition: transform .25s var(--ease, cubic-bezier(.22, 1, .36, 1));
  }
  .rsu-cloud svg { width: 26px; height: 26px; }

  .rsu-title { font-size: 17px; font-weight: 700; letter-spacing: -.01em; color: var(--ink, #1A1A1A); }
  .rsu-hint { margin: 4px 0 20px; font-size: 14.5px; color: var(--gray4, #6B6560); }

  .rsu-choose {
    height: 46px; padding: 0 24px; border: none; border-radius: 999px; cursor: pointer;
    background: var(--coral, #FF6B4D); color: #fff; font-size: 15.5px; font-weight: 700;
    box-shadow: 0 10px 22px -10px rgba(229,84,47,.8);
    transition: background .2s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1));
  }
  .rsu-choose:active { transform: scale(.97); }
  .rsu-choose:focus-visible, .rsu-remove:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 3px; }

  /* Chosen file */
  .rsu-file {
    display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 14px 14px 16px; border-radius: 20px;
    background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF), 0 10px 24px -18px rgba(17,17,26,.4);
    animation: rsuIn .35s var(--ease, cubic-bezier(.22, 1, .36, 1));
  }
  .rsu-file-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
  .rsu-doc { display: grid; place-items: center; flex-shrink: 0; width: 44px; height: 44px; border-radius: 14px; background: #FFF1EC; color: var(--coral, #FF6B4D); }
  .rsu-doc svg { width: 20px; height: 20px; }
  .rsu-file-text { min-width: 0; }
  .rsu-name { font-size: 16px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rsu-size { margin-top: 2px; font-size: 14px; color: var(--gray4, #6B6560); font-variant-numeric: tabular-nums; }
  .rsu-remove {
    display: grid; place-items: center; flex-shrink: 0; width: 36px; height: 36px; border: none; border-radius: 50%; cursor: pointer;
    background: var(--gray1, #F8F5F0); color: var(--gray4, #6B6560); transition: background .18s ease, color .18s ease;
  }
  .rsu-remove svg { width: 16px; height: 16px; }

  .rsu-error {
    display: flex; align-items: center; gap: 8px; margin-top: 12px; padding: 10px 14px; border-radius: 14px;
    background: #FCEDEA; color: #C2412D; font-size: 14px; font-weight: 600; line-height: 1.4;
    animation: rsuIn .3s var(--ease, cubic-bezier(.22, 1, .36, 1));
  }
  .rsu-error svg { width: 17px; height: 17px; flex-shrink: 0; }

  @keyframes rsuIn { from { opacity: 0; transform: translateY(6px); } }

  @media (hover: hover) {
    .rsu-drop:not(.dragging):hover { border-color: #CFC5B9; background: #FFF8F2; }
    .rsu-choose:hover { background: var(--coral-d, #E5542F); }
    .rsu-remove:hover { background: #F1ECE6; color: var(--ink, #1A1A1A); }
  }
  @media (max-width: 400px) {
    .rsu-drop { padding: 36px 18px; }
    .rsu-title { font-size: 16px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .rsu, .rsu * { animation: none !important; transition: none !important; }
  }
`;

export default function ResumeUpload({ onFileSelect }: ResumeUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const validateFile = (selectedFile: File) => {
    if (!VALID_TYPES.includes(selectedFile.type)) {
      setError("Only PDF and DOCX files are allowed.");
      return false;
    }
    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("File size must be under 200kb.");
      return false;
    }
    setError("");
    return true;
  };

  const acceptFile = (selectedFile: File | undefined) => {
    if (!selectedFile) return;
    if (!validateFile(selectedFile)) return;

    setFile(selectedFile);
    onFileSelect(selectedFile);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    acceptFile(e.target.files?.[0]);
    e.target.value = ""; // allow re-selecting the same file later
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    acceptFile(e.dataTransfer.files?.[0]);
  };

  const handleRemove = () => {
    setFile(null);
    setError("");
    onFileSelect(null);
  };

  return (
    <div className="rsu">
      <style>{RESUME_UPLOAD_CSS}</style>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx"
        className="rsu-input"
        onChange={handleFileChange}
      />

      {!file ? (
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rsu-drop${isDragging ? " dragging" : ""}`}
        >
          <div className="rsu-cloud">
            <UploadCloud strokeWidth={2.1} />
          </div>

          <p className="rsu-title">
            Drag and drop your resume here
          </p>
          <p className="rsu-hint">
            PDF or DOCX • Max 200kb
          </p>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
            className="rsu-choose"
          >
            Choose File
          </button>
        </div>
      ) : (
        <div className="rsu-file">
          <div className="rsu-file-left">
            <div className="rsu-doc">
              <FileText strokeWidth={2.1} />
            </div>
            <div className="rsu-file-text">
              <p className="rsu-name">
                {file.name}
              </p>
              <p className="rsu-size">
                {(file.size / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRemove}
            aria-label="Remove file"
            className="rsu-remove"
          >
            <X strokeWidth={2.4} />
          </button>
        </div>
      )}

      {error && (
        <div className="rsu-error">
          <AlertCircle strokeWidth={2.2} />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
