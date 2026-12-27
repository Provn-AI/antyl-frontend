"use client";

// ─────────────────────────────────────────────
// FE-013 · AvailabilitySelector
//
// Usage:
//   <AvailabilitySelector
//     value={profile.availability}
//     onChange={(val) => updateProfile({ availability: val })}
//   />
// ─────────────────────────────────────────────

export type AvailabilityStatus =
  | "actively_looking"
  | "open_to_opportunities"
  | "not_looking";

interface Option {
  value: AvailabilityStatus;
  label: string;
  sublabel: string;
  dot: string;  // CSS color
}

const OPTIONS: Option[] = [
  {
    value: "actively_looking",
    label: "Actively looking",
    sublabel: "Ready for interviews now",
    dot: "#10B981",
  },
  {
    value: "open_to_opportunities",
    label: "Open to opportunities",
    sublabel: "Not urgent, but interested",
    dot: "#FFB347",
  },
  {
    value: "not_looking",
    label: "Not looking",
    sublabel: "Hidden from recruiters",
    dot: "#B0A89E",
  },
];

interface AvailabilitySelectorProps {
  value?: AvailabilityStatus | null;
  onChange?: (value: AvailabilityStatus) => void;
}

export default function AvailabilitySelector({
  value,
  onChange,
}: AvailabilitySelectorProps) {
  return (
    <>
      {/* Looks for the availability options. Colours and font come from the
          Antyl UI kit, with fallbacks. The chosen option is outlined in ink. */}
      <style>{`
        .avs-group, .avs-group * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
        .avs-group { display: flex; flex-direction: column; gap: 10px; width: 100%; }

        .avs-option {
          position: relative; display: flex; align-items: center; gap: 14px;
          min-height: 68px; padding: 12px 16px 12px 12px;
          border-radius: 18px; background: #fff;
          box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
          cursor: pointer; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent;
          transition: box-shadow .2s ease, background .2s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1));
          animation: avsUp .4s var(--ease, cubic-bezier(.22, 1, .36, 1)) backwards;
        }
        .avs-option:nth-child(2) { animation-delay: .05s; }
        .avs-option:nth-child(3) { animation-delay: .1s; }
        .avs-option:active { transform: scale(.985); }
        .avs-option:focus { outline: none; }
        .avs-option:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 3px; }
        .avs-option.selected {
          background: #fff;
          box-shadow: inset 0 0 0 2px var(--ink, #1A1A1A), 0 10px 24px -16px rgba(17,17,26,.45);
        }

        /* ── Status dot, on a soft tile tinted in the same colour ── */
        .avs-tile {
          position: relative; display: grid; place-items: center; flex: none;
          width: 40px; height: 40px; border-radius: 12px; isolation: isolate;
        }
        .avs-tile::before { content: ''; position: absolute; inset: 0; z-index: -1; border-radius: inherit; background: currentColor; opacity: .16; }
        .avs-dot { position: relative; width: 10px; height: 10px; border-radius: 50%; }
        .avs-option.selected .avs-dot::after {
          content: ''; position: absolute; inset: 0; border-radius: 50%; background: currentColor;
          animation: avsPulse 2s ease-out infinite;
        }

        /* ── Text ── */
        .avs-text { flex: 1; min-width: 0; }
        .avs-label { font-size: 16px; font-weight: 700; line-height: 1.3; letter-spacing: -.01em; color: var(--ink, #1A1A1A); }
        .avs-sublabel { margin-top: 2px; font-size: 14px; font-weight: 500; line-height: 1.35; color: var(--gray4, #6B6560); }

        /* ── Radio indicator ── */
        .avs-radio {
          display: grid; place-items: center; flex: none; width: 24px; height: 24px; border-radius: 50%;
          box-shadow: inset 0 0 0 2px var(--gray2, #E8E4DF); background: #fff;
          transition: background .2s ease, box-shadow .2s ease;
        }
        .avs-option.selected .avs-radio { background: var(--ink, #1A1A1A); box-shadow: none; }
        .avs-radio-inner {
          width: 8px; height: 8px; border-radius: 50%; background: #fff;
          opacity: 0; transform: scale(.4);
          transition: opacity .15s ease, transform .25s cubic-bezier(.34, 1.56, .64, 1);
        }
        .avs-option.selected .avs-radio-inner { opacity: 1; transform: scale(1); }

        @keyframes avsUp { from { opacity: 0; transform: translateY(6px); } }
        @keyframes avsPulse { 0% { transform: scale(1); opacity: .55; } 100% { transform: scale(2.8); opacity: 0; } }

        @media (hover: hover) {
          .avs-option:not(.selected):hover { background: var(--cream, #FFF6EE); box-shadow: inset 0 0 0 1.5px #E2D9CF; }
        }
        @media (max-width: 360px) {
          .avs-option { gap: 12px; padding: 12px 14px 12px 10px; }
          .avs-tile { width: 36px; height: 36px; border-radius: 11px; }
          .avs-label { font-size: 15px; }
          .avs-sublabel { font-size: 13.5px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .avs-group, .avs-group * { animation: none !important; transition: none !important; }
        }
      `}</style>

      <div className="avs-group" role="radiogroup" aria-label="Availability status">
        {OPTIONS.map((opt) => {
          const isSelected = value === opt.value;
          return (
            <div
              key={opt.value}
              className={`avs-option${isSelected ? " selected" : ""}`}
              role="radio"
              aria-checked={isSelected}
              tabIndex={0}
              onClick={() => onChange?.(opt.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onChange?.(opt.value);
                }
              }}
            >
              <span className="avs-tile" style={{ color: opt.dot }}>
                <span
                  className="avs-dot"
                  style={{ background: opt.dot, color: opt.dot }}
                />
              </span>
              <div className="avs-text">
                <div className="avs-label">{opt.label}</div>
                <div className="avs-sublabel">{opt.sublabel}</div>
              </div>
              <div className="avs-radio">
                <div className="avs-radio-inner" />
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
