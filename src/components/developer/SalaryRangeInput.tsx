"use client";

import { useState } from "react";

// ─────────────────────────────────────────────
// FE-015 · SalaryRangeInput
//
// Usage:
//   <SalaryRangeInput
//     value={profile.salary}
//     onChange={(range) => updateProfile({ salary: range })}
//   />
//
// `value` shape: { min: number; max: number; currency: "INR" | "USD" }
// ─────────────────────────────────────────────

export type Currency = "INR" | "USD";

export interface SalaryRange {
  min: number | "";
  max: number | "";
  currency: Currency;
}

interface SalaryRangeInputProps {
  value?: SalaryRange;
  onChange?: (range: SalaryRange) => void;
}

const CURRENCY_CONFIG: Record<Currency, {
  symbol: string;
  placeholder: { min: string; max: string };
  suffix: string;
}> = {
  INR: {
    symbol: "₹",
    placeholder: { min: "e.g. 10,00,000", max: "e.g. 25,00,000" },
    suffix: "/ year",
  },
  USD: {
    symbol: "$",
    placeholder: { min: "e.g. 80,000", max: "e.g. 150,000" },
    suffix: "/ year",
  },
};

// Format number with commas (Indian or International)
function formatValue(val: number | "", currency: Currency): string {
  if (val === "" || val === 0) return "";
  if (currency === "INR") {
    return val.toLocaleString("en-IN");
  }
  return val.toLocaleString("en-US");
}

// Strip non-numeric characters
function parseRaw(raw: string): number | "" {
  const stripped = raw.replace(/[^0-9]/g, "");
  if (stripped === "") return "";
  const n = parseInt(stripped, 10);
  return isNaN(n) ? "" : n;
}

export default function SalaryRangeInput({
  value = { min: "", max: "", currency: "INR" },
  onChange,
}: SalaryRangeInputProps) {
  const [focused, setFocused] = useState<"min" | "max" | null>(null);

  const { min, max, currency } = value;
  const cfg = CURRENCY_CONFIG[currency];

  const update = (patch: Partial<SalaryRange>) => {
    onChange?.({ ...value, ...patch });
  };

  // Validation
  const minNum = typeof min === "number" ? min : null;
  const maxNum = typeof max === "number" ? max : null;
  const rangeError =
    minNum !== null && maxNum !== null && minNum >= maxNum
      ? "Min must be less than max"
      : null;

  const displayMin =
    focused === "min"
      ? min === "" ? "" : String(min)
      : formatValue(min, currency);

  const displayMax =
    focused === "max"
      ? max === "" ? "" : String(max)
      : formatValue(max, currency);

  return (
    <>
      {/* Looks for the salary range. Colours and font come from the Antyl UI kit,
          with fallbacks. Class names start with "srg-" so they never clash. */}
      <style>{`
        .srg-wrap, .srg-wrap * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
        :where(.srg-wrap) :where(p) { margin: 0; }
        .srg-wrap { display: flex; flex-direction: column; gap: 12px; width: 100%; color: var(--ink, #1A1A1A); }

        /* ── Currency toggle: the chosen one is filled in ink ── */
        .srg-toggle {
          display: inline-flex; align-items: center; gap: 2px; width: fit-content; padding: 4px;
          border-radius: 999px; background: var(--gray1, #F8F5F0); box-shadow: inset 0 0 0 1px var(--gray2, #E8E4DF);
        }
        .srg-cur {
          height: 36px; padding: 0 18px; border: none; border-radius: 999px; cursor: pointer;
          background: transparent; color: var(--gray4, #6B6560); font-size: 14.5px; font-weight: 700;
          -webkit-tap-highlight-color: transparent;
          transition: background .2s ease, color .2s ease, box-shadow .2s ease;
        }
        .srg-cur.active { background: var(--ink, #1A1A1A); color: #fff; box-shadow: 0 4px 10px -4px rgba(17,17,26,.45); }
        .srg-cur:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 2px; }

        /* ── Range row ── */
        .srg-row { display: flex; align-items: center; gap: 10px; }
        .srg-field { position: relative; flex: 1; min-width: 0; }
        .srg-symbol {
          position: absolute; left: 15px; top: 50%; transform: translateY(-50%); pointer-events: none;
          font-size: 16px; font-weight: 700; color: var(--gray4, #6B6560); transition: color .18s ease;
        }
        .srg-field.focused .srg-symbol { color: var(--coral, #FF6B4D); }

        .srg-input {
          display: block; width: 100%; min-width: 0; height: 52px; margin: 0; padding: 0 12px 0 32px; border: 0; border-radius: 14px;
          background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
          font-size: 16px; font-weight: 600; color: var(--ink, #1A1A1A); font-variant-numeric: tabular-nums;
          outline: none; -webkit-appearance: none; appearance: none; transition: box-shadow .18s ease;
        }
        .srg-input::placeholder { color: #9A928A; font-weight: 500; font-size: 15px; opacity: 1; }
        .srg-input:focus { box-shadow: inset 0 0 0 2px var(--coral, #FF6B4D), 0 0 0 4px rgba(255,107,77,.14); }
        .srg-input.error { box-shadow: inset 0 0 0 2px #C2412D; }
        .srg-input.error:focus { box-shadow: inset 0 0 0 2px #C2412D, 0 0 0 4px rgba(194,65,45,.12); }

        .srg-dash { flex-shrink: 0; font-size: 18px; color: var(--gray3, #B0A89E); }

        .srg-suffix { margin-top: -4px; font-size: 14px; color: var(--gray4, #6B6560); }

        .srg-error {
          width: fit-content; padding: 8px 12px; border-radius: 12px; background: #FCEDEA; color: #C2412D;
          font-size: 14px; font-weight: 600; animation: srgIn .25s ease;
        }

        .srg-preview {
          width: fit-content; max-width: 100%; padding: 9px 14px; border-radius: 14px; background: #FFF6EE;
          box-shadow: inset 0 0 0 1px #FBE3D6; font-size: 14.5px; font-weight: 500; color: var(--gray4, #6B6560);
          animation: srgIn .3s var(--ease, cubic-bezier(.22, 1, .36, 1));
        }
        .srg-preview span { color: var(--ink, #1A1A1A); font-weight: 700; font-variant-numeric: tabular-nums; }

        @keyframes srgIn { from { opacity: 0; transform: translateY(4px); } }
        @media (hover: hover) { .srg-cur:not(.active):hover { color: var(--ink, #1A1A1A); } }
        /* Phones: tighter boxes so the numbers and hints fit */
        @media (max-width: 440px) {
          .srg-row { gap: 6px; }
          .srg-input { padding: 0 6px 0 27px; font-size: 15px; letter-spacing: -.01em; }
          .srg-symbol { left: 11px; font-size: 15px; }
          .srg-input::placeholder { font-size: 13px; letter-spacing: -.02em; }
          .srg-dash { font-size: 16px; }
        }
        /* Smallest phones: min above max, full width */
        @media (max-width: 360px) {
          .srg-row { flex-direction: column; align-items: stretch; gap: 8px; }
          .srg-dash { display: none; }
          .srg-input { padding: 0 12px 0 30px; font-size: 16px; }
          .srg-symbol { left: 14px; font-size: 16px; }
          .srg-input::placeholder { font-size: 15px; letter-spacing: 0; }
        }
        @media (prefers-reduced-motion: reduce) { .srg-wrap, .srg-wrap * { animation: none !important; transition: none !important; } }
      `}</style>

      <div className="srg-wrap">
        {/* Currency toggle */}
        <div className="srg-toggle">
          {(["INR", "USD"] as Currency[]).map((c) => (
            <button
              key={c}
              type="button"
              className={`srg-cur${currency === c ? " active" : ""}`}
              onClick={() => update({ currency: c, min: "", max: "" })}
            >
              {c === "INR" ? "₹ INR" : "$ USD"}
            </button>
          ))}
        </div>

        {/* Min / Max inputs */}
        <div className="srg-row">
          <div className={`srg-field${focused === "min" ? " focused" : ""}`}>
            <span className="srg-symbol">{cfg.symbol}</span>
            <input
              className={`srg-input${rangeError && min !== "" ? " error" : ""}`}
              type="text"
              inputMode="numeric"
              placeholder={cfg.placeholder.min}
              value={displayMin}
              onFocus={() => setFocused("min")}
              onBlur={() => setFocused(null)}
              onChange={(e) => update({ min: parseRaw(e.target.value) })}
            />
          </div>

          <span className="srg-dash">-</span>

          <div className={`srg-field${focused === "max" ? " focused" : ""}`}>
            <span className="srg-symbol">{cfg.symbol}</span>
            <input
              className={`srg-input${rangeError && max !== "" ? " error" : ""}`}
              type="text"
              inputMode="numeric"
              placeholder={cfg.placeholder.max}
              value={displayMax}
              onFocus={() => setFocused("max")}
              onBlur={() => setFocused(null)}
              onChange={(e) => update({ max: parseRaw(e.target.value) })}
            />
          </div>
        </div>

        <p className="srg-suffix">{cfg.suffix}</p>

        {rangeError && <p className="srg-error">{rangeError}</p>}

        {/* Formatted preview */}
        {min !== "" && max !== "" && !rangeError && (
          <p className="srg-preview">
            Range:{" "}
            <span>
              {cfg.symbol}{formatValue(min, currency)} – {cfg.symbol}{formatValue(max, currency)}
            </span>
          </p>
        )}
      </div>
    </>
  );
}
