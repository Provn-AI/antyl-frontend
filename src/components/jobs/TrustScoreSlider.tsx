"use client";

interface Props {
  minScore: number;
  maxScore: number;

  onMinChange: (
    value: number
  ) => void;

  onMaxChange: (
    value: number
  ) => void;
}

// Looks for the score range sliders. Colours and font come from the Antyl UI
// kit, with fallbacks. Both tracks show the chosen range (between Minimum and
// Maximum) in coral, with a small notch at every step of 25.
const TRUST_SLIDER_CSS = `
  .jts, .jts * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
  .jts { --t: 26px; display: flex; flex-direction: column; gap: 16px; color: var(--ink, #1A1A1A); }
  .jts-title:empty { display: none; }

  .jts-lbl { display: flex; align-items: center; margin-bottom: 6px; }
  .jts-lbl + .jts-range + .jts-lbl { margin-top: 14px; }
  .jts-lbl span { display: inline-flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 600; color: var(--gray4, #6B6560); }
  .jts-lbl b { display: inline-grid; place-items: center; min-width: 42px; height: 28px; padding: 0 10px; border-radius: 999px;
    background: var(--gray1, #F8F5F0); box-shadow: inset 0 0 0 1px var(--gray2, #E8E4DF);
    font-size: 15px; font-weight: 700; color: var(--ink, #1A1A1A); font-variant-numeric: tabular-nums; animation: jtsBump .28s var(--ease, cubic-bezier(.22, 1, .36, 1)); }

  /* The track is drawn behind the real slider, so the notches sit under the thumb */
  .jts-range { position: relative; height: 32px; }
  .jts-range::before { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 8px; margin-top: -4px; border-radius: 999px; pointer-events: none;
    background:
      radial-gradient(circle, rgba(255,255,255,.9) 1.4px, transparent 2px) calc(11px + (100% - 22px) * 0) 50% / 4px 4px no-repeat,
      radial-gradient(circle, rgba(255,255,255,.9) 1.4px, transparent 2px) calc(11px + (100% - 22px) * .25) 50% / 4px 4px no-repeat,
      radial-gradient(circle, rgba(255,255,255,.9) 1.4px, transparent 2px) calc(11px + (100% - 22px) * .5) 50% / 4px 4px no-repeat,
      radial-gradient(circle, rgba(255,255,255,.9) 1.4px, transparent 2px) calc(11px + (100% - 22px) * .75) 50% / 4px 4px no-repeat,
      radial-gradient(circle, rgba(255,255,255,.9) 1.4px, transparent 2px) calc(11px + (100% - 22px) * 1) 50% / 4px 4px no-repeat,
      linear-gradient(90deg,
        #EDE7E0 0,
        #EDE7E0 calc(var(--t) / 2 * (1 - var(--lo-end)) + (100% - var(--t)) * var(--lo) / 100),
        var(--coral, #FF6B4D) calc(var(--t) / 2 * (1 - var(--lo-end)) + (100% - var(--t)) * var(--lo) / 100),
        var(--coral, #FF6B4D) calc(var(--t) / 2 * (1 + var(--hi-end)) + (100% - var(--t)) * var(--hi) / 100),
        #EDE7E0 calc(var(--t) / 2 * (1 + var(--hi-end)) + (100% - var(--t)) * var(--hi) / 100),
        #EDE7E0 100%); }

  .jts-range input { position: relative; z-index: 1; display: block; width: 100%; height: 32px; margin: 0; padding: 0; background: transparent;
    cursor: pointer; -webkit-appearance: none; appearance: none; -webkit-tap-highlight-color: transparent; touch-action: pan-y; }
  .jts-range input:focus { outline: none; }
  .jts-range input::-webkit-slider-runnable-track { height: 8px; background: transparent; border: 0; }
  .jts-range input::-moz-range-track { height: 8px; background: transparent; border: 0; }
  .jts-range input::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: var(--t); height: var(--t); margin-top: calc((8px - var(--t)) / 2);
    border: 0; border-radius: 50%; background: radial-gradient(circle, var(--coral, #FF6B4D) 0 4px, #fff 4.6px);
    box-shadow: 0 0 0 1px rgba(17,17,26,.08), 0 3px 10px -2px rgba(17,17,26,.3);
    transition: transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1)), box-shadow .2s ease; }
  .jts-range input::-moz-range-thumb { width: var(--t); height: var(--t); border: 0; border-radius: 50%;
    background: radial-gradient(circle, var(--coral, #FF6B4D) 0 4px, #fff 4.6px);
    box-shadow: 0 0 0 1px rgba(17,17,26,.08), 0 3px 10px -2px rgba(17,17,26,.3);
    transition: transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1)), box-shadow .2s ease; }
  .jts-range input:active::-webkit-slider-thumb { transform: scale(1.12); box-shadow: 0 0 0 1px rgba(17,17,26,.08), 0 0 0 8px rgba(255,107,77,.16), 0 4px 12px -2px rgba(17,17,26,.32); }
  .jts-range input:active::-moz-range-thumb { transform: scale(1.12); box-shadow: 0 0 0 1px rgba(17,17,26,.08), 0 0 0 8px rgba(255,107,77,.16), 0 4px 12px -2px rgba(17,17,26,.32); }
  .jts-range input:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--coral, #FF6B4D), 0 3px 10px -2px rgba(17,17,26,.3); }
  .jts-range input:focus-visible::-moz-range-thumb { box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--coral, #FF6B4D), 0 3px 10px -2px rgba(17,17,26,.3); }

  .jts-levels { display: flex; justify-content: space-between; gap: 6px; }
  .jts-levels span { font-size: 13px; font-weight: 600; color: var(--gray4, #6B6560); white-space: nowrap; }

  @keyframes jtsBump { 0% { transform: scale(.86); } 60% { transform: scale(1.06); } 100% { transform: scale(1); } }
  @media (max-width: 380px) {
    .jts-levels span { font-size: 12px; }
  }
  @media (max-width: 340px) {
    .jts-levels { gap: 2px; }
    .jts-levels span { font-size: 11px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .jts, .jts * { animation: none !important; transition: none !important; }
  }
`;

export default function TrustScoreSlider({
  minScore,
  maxScore,
  onMinChange,
  onMaxChange,
}: Props) {
  // Where the coral band starts and ends on both tracks (looks only).
  // At 0 or 100 the band runs right to the end of the track.
  const lo = Math.min(minScore, maxScore);
  const hi = Math.max(minScore, maxScore);
  const band = {
    "--lo": lo,
    "--hi": hi,
    "--lo-end": lo <= 0 ? 1 : 0,
    "--hi-end": hi >= 100 ? 1 : 0,
  } as React.CSSProperties;

  return (
    <div className="jts">
      <style>{TRUST_SLIDER_CSS}</style>

      <div className="jts-title">
      </div>

      <div>

        <div className="jts-lbl">
          <span>
            Minimum: <b key={minScore}>{minScore}</b>
          </span>
        </div>

        <div className="jts-range" style={band}>
          <input
            type="range"
            min={0}
            max={100}
            step={25}
            value={minScore}
            aria-label="Minimum"
            onChange={(e) =>
              onMinChange(
                Number(
                  e.target.value
                )
              )
            }
          />
        </div>

        <div className="jts-lbl">
          <span>Maximum: <b key={maxScore}>{maxScore}</b></span>
        </div>

        <div className="jts-range" style={band}>
          <input
            type="range"
            min={0}
            max={100}
            step={25}
            value={maxScore}
            aria-label="Maximum"
            onChange={(e) =>
              onMaxChange(
                Number(
                  e.target.value
                )
              )
            }
          />
        </div>

      </div>

      <div className="jts-levels">

        <span>
          Beginner
        </span>

        <span>
          Intermediate
        </span>

        <span>
          Advanced
        </span>

        <span>
          Expert
        </span>

      </div>

    </div>
  );
}
