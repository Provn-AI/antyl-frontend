"use client";

import { GraduationCap, Trash2 } from "lucide-react";

export interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  graduationYear: string;
}

interface EducationFieldsProps {
  value?: EducationItem[];
  onChange?: (items: EducationItem[]) => void;
}

export default function EducationFields({
  value = [],
  onChange,
}: EducationFieldsProps) {
  const updateItem = (
    id: string,
    field: keyof EducationItem,
    newValue: string
  ) => {
    onChange?.(
      value.map((item) =>
        item.id === id
          ? { ...item, [field]: newValue }
          : item
      )
    );
  };

  const addEducation = () => {
    onChange?.([
      ...value,
      {
        id: crypto.randomUUID(),
        degree: "",
        institution: "",
        graduationYear: "",
      },
    ]);
  };

  const removeEducation = (id: string) => {
    onChange?.(
      value.filter((item) => item.id !== id)
    );
  };

  return (
    <>
      {/* Looks for the education list. Colours and font come from the Antyl UI
          kit, with fallbacks. Class names start with "edf-" so they can never
          clash with styles on other pages. */}
      <style>{`
        .edf-wrapper, .edf-wrapper * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
        .edf-wrapper {
          display: flex;
          flex-direction: column;
          gap: 14px;
          width: 100%;
          color: var(--ink, #1A1A1A);
        }

        .edf-card {
          padding: 16px 18px 18px;
          border-radius: 20px;
          background: #fff;
          box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
          transition: box-shadow .2s ease;
          animation: edfIn .38s var(--ease, cubic-bezier(.22, 1, .36, 1)) backwards;
        }
        .edf-card:focus-within {
          box-shadow: inset 0 0 0 1.5px #E2D9CF, 0 14px 30px -20px rgba(17,17,26,.4);
        }

        .edf-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-bottom: 14px;
        }

        .edf-title {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
          font-size: 16px;
          font-weight: 700;
          letter-spacing: -.01em;
          color: var(--ink, #1A1A1A);
        }

        .edf-icon {
          display: grid;
          place-items: center;
          flex: none;
          width: 38px;
          height: 38px;
          border-radius: 12px;
          background: #FFF1EC;
          color: var(--coral, #FF6B4D);
        }
        .edf-icon svg { width: 19px; height: 19px; }
        .edf-title-txt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

        /* Degree on its own row; institution and year side by side on wide screens */
        .edf-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 168px;
          gap: 10px;
        }
        .edf-grid .edf-field:first-child { grid-column: 1 / -1; }

        .edf-field {
          display: block;
          width: 100%;
          min-width: 0;
          height: 52px;
          margin: 0;
          padding: 0 16px;
          border: 0;
          border-radius: 14px;
          background: #fff;
          box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
          font-size: 16px;
          font-weight: 500;
          color: var(--ink, #1A1A1A);
          outline: none;
          -webkit-appearance: none;
          appearance: none;
          transition: box-shadow .18s ease, background .18s ease;
        }
        .edf-field::placeholder { color: #9A928A; opacity: 1; }
        .edf-field:focus {
          box-shadow: inset 0 0 0 2px var(--coral, #FF6B4D), 0 0 0 4px rgba(255,107,77,.14);
        }
        /* No up/down arrows on the year box */
        .edf-field[type="number"] { -moz-appearance: textfield; }
        .edf-field[type="number"]::-webkit-inner-spin-button,
        .edf-field[type="number"]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }

        .edf-remove {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          flex: none;
          height: 36px;
          padding: 0 12px;
          border: 0;
          border-radius: 999px;
          background: transparent;
          color: var(--gray4, #6B6560);
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background .18s ease, color .18s ease;
        }
        .edf-remove svg { width: 15px; height: 15px; }
        .edf-remove:active { background: var(--gray1, #F8F5F0); }
        .edf-remove:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 2px; }

        .edf-add {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 54px;
          border: 1.5px dashed #F2C4B2;
          border-radius: 18px;
          background: #FFF8F4;
          color: #B8401C;
          font-size: 16px;
          font-weight: 700;
          letter-spacing: -.01em;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background .18s ease, border-color .18s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1));
        }
        .edf-add:active { transform: scale(.985); }
        .edf-add:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 3px; }

        @keyframes edfIn { from { opacity: 0; transform: translateY(8px); } }

        @media (hover: hover) {
          .edf-card:not(:focus-within):hover { box-shadow: inset 0 0 0 1.5px #E2D9CF; }
          .edf-remove:hover { background: var(--gray1, #F8F5F0); color: var(--ink, #1A1A1A); }
          .edf-add:hover { background: #FFF1EA; border-color: #EBA88E; }
        }
        @media (max-width: 520px) {
          .edf-grid { grid-template-columns: minmax(0, 1fr); }
          .edf-card { padding: 14px 14px 16px; }
        }
        /* Small phones: Remove shows just the bin icon (the word stays for screen readers) */
        @media (max-width: 400px) {
          .edf-title { gap: 10px; }
          .edf-icon { width: 34px; height: 34px; border-radius: 11px; }
          .edf-remove { width: 36px; padding: 0; justify-content: center; background: var(--gray1, #F8F5F0); }
          .edf-remove svg { width: 16px; height: 16px; }
          .edf-remove-txt { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
        }
        @media (prefers-reduced-motion: reduce) {
          .edf-wrapper, .edf-wrapper * { animation: none !important; transition: none !important; }
        }
      `}</style>

      <div className="edf-wrapper">
        {value.map((item, index) => (
          <div
            key={item.id}
            className="edf-card"
          >
            <div className="edf-header">
              <div className="edf-title">
                <div className="edf-icon">
                  <GraduationCap strokeWidth={2.2} />
                </div>
                <span className="edf-title-txt">Education #{index + 1}</span>
              </div>

              <button
                type="button"
                className="edf-remove"
                onClick={() =>
                  removeEducation(item.id)
                }
              >
                <Trash2 strokeWidth={2.2} />
                <span className="edf-remove-txt">Remove</span>
              </button>
            </div>

            <div className="edf-grid">
              <input
                className="edf-field"
                placeholder="Degree (B.Tech, B.Sc, MBA)"
                value={item.degree}
                onChange={(e) =>
                  updateItem(
                    item.id,
                    "degree",
                    e.target.value
                  )
                }
              />

              <input
                className="edf-field"
                placeholder="Institution"
                value={item.institution}
                onChange={(e) =>
                  updateItem(
                    item.id,
                    "institution",
                    e.target.value
                  )
                }
              />

              <input
                className="edf-field"
                type="number"
                placeholder="Graduation Year"
                value={item.graduationYear}
                onChange={(e) =>
                  updateItem(
                    item.id,
                    "graduationYear",
                    e.target.value
                  )
                }
              />
            </div>
          </div>
        ))}

        <button
          type="button"
          className="edf-add"
          onClick={addEducation}
        >
          + Add Education
        </button>
      </div>
    </>
  );
}
