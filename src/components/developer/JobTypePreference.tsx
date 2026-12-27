"use client";

// ─────────────────────────────────────────────
// FE-014 · JobTypePreference
//
// Usage:
//   <JobTypePreference
//     value={profile.jobTypes}
//     onChange={(types) => updateProfile({ jobTypes: types })}
//   />
// ─────────────────────────────────────────────

export type JobType = "full_time" | "contract" | "remote" | "hybrid";

interface Option {
  value: JobType;
  label: string;
  sublabel: string;
  icon: React.ReactNode;
}

const OPTIONS: Option[] = [
  {
    value: "full_time",
    label: "Full time",
    sublabel: "Permanent employee role",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="7" width="20" height="14" rx="2"/>
        <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>
        <line x1="12" y1="12" x2="12" y2="16"/>
        <line x1="10" y1="14" x2="14" y2="14"/>
      </svg>
    ),
  },
  {
    value: "contract",
    label: "Contract",
    sublabel: "Fixed-term or freelance",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
        <polyline points="14 2 14 8 20 8"/>
        <line x1="16" y1="13" x2="8" y2="13"/>
        <line x1="16" y1="17" x2="8" y2="17"/>
        <polyline points="10 9 9 9 8 9"/>
      </svg>
    ),
  },
  {
    value: "remote",
    label: "Remote",
    sublabel: "Fully remote, anywhere",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10"/>
        <line x1="2" y1="12" x2="22" y2="12"/>
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
      </svg>
    ),
  },
  {
    value: "hybrid",
    label: "Hybrid",
    sublabel: "Mix of office and remote",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
        <polyline points="9 22 9 12 15 12 15 22"/>
      </svg>
    ),
  },
];

interface JobTypePreferenceProps {
  value?: JobType[];
  onChange?: (value: JobType[]) => void;
}

export default function JobTypePreference({
  value = [],
  onChange,
}: JobTypePreferenceProps) {
  const toggle = (type: JobType) => {
    if (value.includes(type)) {
      onChange?.(value.filter((t) => t !== type));
    } else {
      onChange?.([...value, type]);
    }
  };

  return (
    <>
      {/* Looks for the job type options. Colours and font come from the Antyl UI
          kit, with fallbacks. Class names start with "jtp-" so they can never
          clash with styles on other pages. */}
      <style>{`
        .jtp-grid, .jtp-grid *, .jtp-footer { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
        .jtp-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          width: 100%;
        }

        .jtp-option {
          position: relative;
          display: flex;
          flex-direction: column;
          gap: 12px;
          min-width: 0;
          padding: 14px 14px 16px;
          border-radius: 18px;
          background: #fff;
          box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
          cursor: pointer;
          user-select: none;
          -webkit-user-select: none;
          -webkit-tap-highlight-color: transparent;
          transition: box-shadow .2s ease, background .2s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1));
          animation: jtpUp .4s var(--ease, cubic-bezier(.22, 1, .36, 1)) backwards;
        }
        .jtp-option:nth-child(2) { animation-delay: .04s; }
        .jtp-option:nth-child(3) { animation-delay: .08s; }
        .jtp-option:nth-child(4) { animation-delay: .12s; }
        .jtp-option:active { transform: scale(.98); }
        .jtp-option:focus { outline: none; }
        .jtp-option:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 3px; }
        /* Chosen options are outlined in ink, like every selected state in Antyl */
        .jtp-option.selected {
          box-shadow: inset 0 0 0 2px var(--ink, #1A1A1A), 0 10px 24px -16px rgba(17,17,26,.45);
        }

        /* ── Top row: icon + checkbox ── */
        .jtp-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }

        .jtp-icon-wrap {
          display: grid;
          place-items: center;
          flex: none;
          width: 40px;
          height: 40px;
          border-radius: 12px;
          background: var(--gray1, #F8F5F0);
          color: var(--gray4, #6B6560);
          transition: background .2s ease, color .2s ease;
        }
        .jtp-icon-wrap svg { width: 19px; height: 19px; }
        .jtp-option.selected .jtp-icon-wrap {
          background: #FFF1EC;
          color: var(--coral, #FF6B4D);
        }

        /* ── Checkbox ── */
        .jtp-check {
          display: grid;
          place-items: center;
          flex: none;
          width: 24px;
          height: 24px;
          border-radius: 8px;
          background: #fff;
          box-shadow: inset 0 0 0 2px var(--gray2, #E8E4DF);
          transition: background .2s ease, box-shadow .2s ease;
        }
        .jtp-option.selected .jtp-check {
          background: var(--ink, #1A1A1A);
          box-shadow: none;
        }
        .jtp-check svg { width: 12px; height: 12px; opacity: 0; transform: scale(.4); transition: opacity .15s ease, transform .25s cubic-bezier(.34, 1.56, .64, 1); }
        .jtp-option.selected .jtp-check svg { opacity: 1; transform: scale(1); }

        /* ── Labels ── */
        .jtp-label {
          font-size: 16px;
          font-weight: 700;
          line-height: 1.3;
          letter-spacing: -.01em;
          color: var(--ink, #1A1A1A);
        }
        .jtp-sublabel {
          margin-top: 2px;
          font-size: 14px;
          font-weight: 500;
          line-height: 1.35;
          color: var(--gray4, #6B6560);
        }

        /* ── Footer ── */
        .jtp-footer {
          margin: 12px 0 0;
          font-size: 14px;
          font-weight: 500;
          color: var(--gray4, #6B6560);
          animation: jtpFade .3s ease;
        }
        .jtp-footer span { color: var(--ink, #1A1A1A); font-weight: 700; font-variant-numeric: tabular-nums; }

        @keyframes jtpUp { from { opacity: 0; transform: translateY(6px); } }
        @keyframes jtpFade { from { opacity: 0; } }

        @media (hover: hover) {
          .jtp-option:not(.selected):hover { background: var(--cream, #FFF6EE); box-shadow: inset 0 0 0 1.5px #E2D9CF; }
        }
        /* Small phones: one option per row, laid out side to side */
        @media (max-width: 380px) {
          .jtp-grid { grid-template-columns: minmax(0, 1fr); }
          .jtp-option { display: grid; grid-template-columns: 40px minmax(0, 1fr) 24px; align-items: center; column-gap: 12px; padding: 12px 14px 12px 12px; }
          .jtp-top { display: contents; }
          .jtp-icon-wrap { grid-column: 1; grid-row: 1; }
          .jtp-check { grid-column: 3; grid-row: 1; }
          .jtp-option > div:last-child { grid-column: 2; grid-row: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .jtp-grid, .jtp-grid *, .jtp-footer { animation: none !important; transition: none !important; }
        }
      `}</style>

      <div className="jtp-grid" role="group" aria-label="Job type preferences">
        {OPTIONS.map((opt) => {
          const isSelected = value.includes(opt.value);
          return (
            <div
              key={opt.value}
              className={`jtp-option${isSelected ? " selected" : ""}`}
              role="checkbox"
              aria-checked={isSelected}
              tabIndex={0}
              onClick={() => toggle(opt.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  toggle(opt.value);
                }
              }}
            >
              <div className="jtp-top">
                <div className="jtp-icon-wrap">{opt.icon}</div>
                <div className="jtp-check">
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                    <polyline points="1.5,5 4,7.5 8.5,2.5" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
              </div>
              <div>
                <div className="jtp-label">{opt.label}</div>
                <div className="jtp-sublabel">{opt.sublabel}</div>
              </div>
            </div>
          );
        })}
      </div>

      {value.length > 0 && (
        <p className="jtp-footer">
          <span>{value.length}</span> type{value.length > 1 ? "s" : ""} selected
        </p>
      )}
    </>
  );
}