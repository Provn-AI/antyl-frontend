"use client";

import { useState } from "react";

// ─────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────

export interface WorkEntry {
  id: string;
  company: string;
  title: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  autoFilled: boolean;
}

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  field: string;
  graduationYear: string;
  autoFilled: boolean;
}

export interface ParsedResumeData {
  yearsExperience: number;
  skills: string[];
  workHistory: WorkEntry[];
  education: EducationEntry[];
}

interface ResumeReviewProps {
  parsed: ParsedResumeData;
  onConfirm: (data: ParsedResumeData) => void;
}

// ─────────────────────────────────────────────
// COMPONENT
// ─────────────────────────────────────────────

export default function ResumeReview({ parsed, onConfirm }: ResumeReviewProps) {
  const [data, setData] = useState<ParsedResumeData>(parsed);

  const updateWork = (id: string, field: keyof WorkEntry, value: string | boolean) => {
    setData((prev) => ({
      ...prev,
      workHistory: prev.workHistory.map((w) =>
        w.id === id ? { ...w, [field]: value, autoFilled: false } : w
      ),
    }));
  };

  const removeWork = (id: string) => {
    setData((prev) => ({
      ...prev,
      workHistory: prev.workHistory.filter((w) => w.id !== id),
    }));
  };

  const addWork = () => {
    setData((prev) => ({
      ...prev,
      workHistory: [
        ...prev.workHistory,
        {
          id: Date.now().toString(),
          company: "",
          title: "",
          startDate: "",
          endDate: "",
          isCurrent: false,
          autoFilled: false,
        },
      ],
    }));
  };

  const updateEdu = (id: string, field: keyof EducationEntry, value: string) => {
    setData((prev) => ({
      ...prev,
      education: prev.education.map((e) =>
        e.id === id ? { ...e, [field]: value, autoFilled: false } : e
      ),
    }));
  };

  const removeEdu = (id: string) => {
    setData((prev) => ({
      ...prev,
      education: prev.education.filter((e) => e.id !== id),
    }));
  };

  const addEdu = () => {
    setData((prev) => ({
      ...prev,
      education: [
        ...prev.education,
        {
          id: Date.now().toString(),
          institution: "",
          degree: "",
          field: "",
          graduationYear: "",
          autoFilled: false,
        },
      ],
    }));
  };

  const removeSkill = (skill: string) => {
    setData((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s !== skill),
    }));
  };

  return (
    <>
      {/* Looks for the resume review. Colours and font come from the Antyl UI kit,
          with fallbacks. Class names start with "rvw-" so they never clash. */}
      <style>{`
        .rvw-wrap, .rvw-wrap * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
        .rvw-wrap {
          max-width: 680px;
          margin: 0 auto;
          padding: 0 0 48px;
          color: var(--ink, #1A1A1A);
        }

        .rvw-section { margin-bottom: 30px; animation: rvwUp .4s var(--ease, cubic-bezier(.22, 1, .36, 1)) backwards; }
        .rvw-section:nth-child(2) { animation-delay: .05s; }
        .rvw-section:nth-child(3) { animation-delay: .1s; }
        .rvw-section:nth-child(4) { animation-delay: .15s; }

        .rvw-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
        .rvw-title { font-size: 18px; font-weight: 700; letter-spacing: -.015em; color: var(--ink, #1A1A1A); }

        .rvw-badge {
          display: inline-flex; align-items: center; height: 26px; padding: 0 11px; border-radius: 999px;
          background: #FFF1EC; box-shadow: inset 0 0 0 1px #F8D3C4;
          font-size: 12.5px; font-weight: 700; color: #B8401C; white-space: nowrap;
        }

        .rvw-card {
          position: relative; margin-bottom: 12px; padding: 18px; border-radius: 20px;
          background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
          transition: box-shadow .2s ease;
        }
        .rvw-card:focus-within { box-shadow: inset 0 0 0 1.5px #E2D9CF, 0 14px 30px -20px rgba(17,17,26,.4); }
        /* Filled in from the resume: a soft coral tint so it can be checked at a glance */
        .rvw-card.auto-filled { background: #FFFAF7; box-shadow: inset 0 0 0 1.5px #F8D3C4; }

        .rvw-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 12px; }
        .rvw-row.single { grid-template-columns: minmax(0, 1fr); }

        .rvw-field { min-width: 0; }
        .rvw-field label {
          display: block; margin-bottom: 6px;
          font-size: 13px; font-weight: 600; color: var(--gray4, #6B6560);
        }
        .rvw-field input, .rvw-years {
          display: block; width: 100%; min-width: 0; height: 50px; margin: 0; padding: 0 14px; border: 0; border-radius: 14px;
          background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
          font-size: 16px; font-weight: 500; color: var(--ink, #1A1A1A); outline: none;
          -webkit-appearance: none; appearance: none; transition: box-shadow .18s ease;
        }
        .rvw-field input::placeholder { color: #9A928A; opacity: 1; }
        .rvw-field input:focus, .rvw-years:focus { box-shadow: inset 0 0 0 2px var(--coral, #FF6B4D), 0 0 0 4px rgba(255,107,77,.14); }
        .rvw-field input[type="month"] { line-height: 50px; }
        .rvw-field input[type="month"]::-webkit-date-and-time-value { text-align: left; }
        .rvw-field input[type="number"], .rvw-years { -moz-appearance: textfield; }
        .rvw-field input[type="number"]::-webkit-inner-spin-button, .rvw-years::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }

        .rvw-remove {
          position: absolute; top: 14px; right: 14px; width: 32px; height: 32px; border: none; border-radius: 50%;
          display: grid; place-items: center; cursor: pointer; background: var(--gray1, #F8F5F0);
          color: var(--gray4, #6B6560); font-size: 18px; line-height: 1;
          transition: background .18s ease, color .18s ease;
        }
        .rvw-remove:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 2px; }

        .rvw-add {
          width: 100%; height: 52px; border: 1.5px dashed #F2C4B2; border-radius: 16px; background: #FFF8F4;
          font-size: 15.5px; font-weight: 700; color: #B8401C; cursor: pointer;
          transition: background .18s ease, border-color .18s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1));
        }
        .rvw-add:active { transform: scale(.985); }

        .rvw-skills { display: flex; flex-wrap: wrap; gap: 8px; }
        .rvw-chip {
          display: inline-flex; align-items: center; gap: 4px; min-height: 34px; padding: 0 6px 0 14px; border-radius: 999px;
          background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
          font-size: 14px; font-weight: 600; color: var(--ink, #1A1A1A);
          animation: rvwPop .3s var(--ease, cubic-bezier(.22, 1, .36, 1)) backwards;
        }
        .rvw-chip button {
          display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: none; border-radius: 50%;
          background: transparent; color: var(--gray4, #6B6560); font-size: 16px; line-height: 1; cursor: pointer;
          transition: background .18s ease, color .18s ease;
        }

        .rvw-current { display: inline-flex; align-items: center; gap: 10px; margin-top: 2px; font-size: 15px; font-weight: 500; color: var(--ink, #1A1A1A); cursor: pointer; }
        .rvw-current input { width: 20px; height: 20px; margin: 0; cursor: pointer; accent-color: var(--ink, #1A1A1A); }

        .rvw-confirm {
          width: 100%; height: 56px; margin-top: 8px; border: none; border-radius: 999px; cursor: pointer;
          background: var(--coral, #FF6B4D); color: #fff; font-size: 16.5px; font-weight: 700; letter-spacing: -.01em;
          box-shadow: 0 10px 22px -10px rgba(229,84,47,.8);
          transition: background .2s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1));
        }
        .rvw-confirm:active { transform: scale(.98); }
        .rvw-add:focus-visible, .rvw-confirm:focus-visible, .rvw-chip button:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 3px; }

        .rvw-years { width: 96px; text-align: center; font-size: 18px; font-weight: 700; }
        .rvw-years-row { display: flex; align-items: center; gap: 12px; }
        .rvw-years-unit { font-size: 16px; color: var(--gray4, #6B6560); }

        @keyframes rvwUp { from { opacity: 0; transform: translateY(8px); } }
        @keyframes rvwPop { from { opacity: 0; transform: scale(.92); } }

        @media (hover: hover) {
          .rvw-remove:hover { background: #F1ECE6; color: var(--ink, #1A1A1A); }
          .rvw-add:hover { background: #FFF1EA; border-color: #EBA88E; }
          .rvw-chip button:hover { background: var(--gray1, #F8F5F0); color: var(--ink, #1A1A1A); }
          .rvw-confirm:hover { background: var(--coral-d, #E5542F); }
        }
        @media (max-width: 520px) {
          .rvw-row { grid-template-columns: minmax(0, 1fr); }
          .rvw-card { padding: 16px 14px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .rvw-wrap, .rvw-wrap * { animation: none !important; transition: none !important; }
        }
      `}</style>

      <div className="rvw-wrap">

        {/* Years of experience */}
        <div className="rvw-section">
          <div className="rvw-head">
            <span className="rvw-title">Years of experience</span>
            <span className="rvw-badge">Auto-filled</span>
          </div>
          <div className="rvw-years-row">
            <input
              type="number"
              className="rvw-years"
              value={data.yearsExperience}
              min={0}
              max={50}
              onChange={(e) =>
                setData((prev) => ({
                  ...prev,
                  yearsExperience: parseInt(e.target.value) || 0,
                }))
              }
            />
            <span className="rvw-years-unit">years</span>
          </div>
        </div>

        {/* Skills */}
        <div className="rvw-section">
          <div className="rvw-head">
            <span className="rvw-title">Skills detected</span>
            <span className="rvw-badge">Auto-filled</span>
          </div>
          <div className="rvw-skills">
            {data.skills.map((skill) => (
              <span key={skill} className="rvw-chip">
                {skill}
                <button onClick={() => removeSkill(skill)}>×</button>
              </span>
            ))}
          </div>
        </div>

        {/* Work history */}
        <div className="rvw-section">
          <div className="rvw-head">
            <span className="rvw-title">Work experience</span>
          </div>
          {data.workHistory.map((w) => (
            <div key={w.id} className={`rvw-card${w.autoFilled ? " auto-filled" : ""}`}>
              {w.autoFilled && (
                <span className="rvw-badge" style={{ position: "absolute", top: 16, left: 20 }}>
                  Auto-filled
                </span>
              )}
              <button className="rvw-remove" onClick={() => removeWork(w.id)}>×</button>
              <div style={{ marginTop: w.autoFilled ? 32 : 0 }}>
                <div className="rvw-row">
                  <div className="rvw-field">
                    <label>Company</label>
                    <input value={w.company} onChange={(e) => updateWork(w.id, "company", e.target.value)} placeholder="Company name" />
                  </div>
                  <div className="rvw-field">
                    <label>Job title</label>
                    <input value={w.title} onChange={(e) => updateWork(w.id, "title", e.target.value)} placeholder="Your role" />
                  </div>
                </div>
                <div className="rvw-row">
                  <div className="rvw-field">
                    <label>Start date</label>
                    <input type="month" value={w.startDate} onChange={(e) => updateWork(w.id, "startDate", e.target.value)} />
                  </div>
                  {!w.isCurrent && (
                    <div className="rvw-field">
                      <label>End date</label>
                      <input type="month" value={w.endDate} onChange={(e) => updateWork(w.id, "endDate", e.target.value)} />
                    </div>
                  )}
                </div>
                <label className="rvw-current">
                  <input type="checkbox" checked={w.isCurrent} onChange={(e) => updateWork(w.id, "isCurrent", e.target.checked)} />
                  I currently work here
                </label>
              </div>
            </div>
          ))}
          <button className="rvw-add" onClick={addWork}>+ Add experience</button>
        </div>

        {/* Education */}
        <div className="rvw-section">
          <div className="rvw-head">
            <span className="rvw-title">Education</span>
          </div>
          {data.education.map((e) => (
            <div key={e.id} className={`rvw-card${e.autoFilled ? " auto-filled" : ""}`}>
              {e.autoFilled && (
                <span className="rvw-badge" style={{ position: "absolute", top: 16, left: 20 }}>
                  Auto-filled
                </span>
              )}
              <button className="rvw-remove" onClick={() => removeEdu(e.id)}>×</button>
              <div style={{ marginTop: e.autoFilled ? 32 : 0 }}>
                <div className="rvw-row single">
                  <div className="rvw-field">
                    <label>Institution</label>
                    <input value={e.institution} onChange={(ev) => updateEdu(e.id, "institution", ev.target.value)} placeholder="University or college" />
                  </div>
                </div>
                <div className="rvw-row">
                  <div className="rvw-field">
                    <label>Degree</label>
                    <input value={e.degree} onChange={(ev) => updateEdu(e.id, "degree", ev.target.value)} placeholder="B.Tech, MBA..." />
                  </div>
                  <div className="rvw-field">
                    <label>Field of study</label>
                    <input value={e.field} onChange={(ev) => updateEdu(e.id, "field", ev.target.value)} placeholder="Computer Science..." />
                  </div>
                </div>
                <div className="rvw-row single">
                  <div className="rvw-field">
                    <label>Graduation year</label>
                    <input type="number" value={e.graduationYear} onChange={(ev) => updateEdu(e.id, "graduationYear", ev.target.value)} placeholder="2022" min={1980} max={2030} />
                  </div>
                </div>
              </div>
            </div>
          ))}
          <button className="rvw-add" onClick={addEdu}>+ Add education</button>
        </div>

        <button className="rvw-confirm" onClick={() => onConfirm(data)}>
          Confirm and continue →
        </button>
      </div>
    </>
  );
}
