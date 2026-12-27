"use client";

import { useEffect, useRef, useState } from "react";

interface ResumeParsingLoaderProps {
  onComplete: () => void;
  estimatedSeconds?: number;
}

const STEPS = [
  "Reading your resume...",
  "Extracting work experience...",
  "Identifying education details...",
  "Detecting skills and tech stack...",
  "Almost done...",
];

export default function ResumeParsingLoader({
  onComplete,
  estimatedSeconds = 15,
}: ResumeParsingLoaderProps) {
  const [progress, setProgress] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);

  // Always call the latest onComplete, without restarting the timers when the
  // parent passes a new function on each render.
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  // Makes sure onComplete runs only once.
  const completedRef = useRef(false);

  useEffect(() => {
    const interval = setInterval(() => {
      // Only works out the new number here; finishing is handled below.
      setProgress((prev) =>
        prev >= 100 ? 100 : Math.min(100, prev + 100 / (estimatedSeconds * 10))
      );
    }, 100);

    const stepInterval = setInterval(() => {
      setStepIndex((prev) =>
        prev < STEPS.length - 1 ? prev + 1 : prev
      );
    }, (estimatedSeconds * 1000) / STEPS.length);

    return () => {
      clearInterval(interval);
      clearInterval(stepInterval);
    };
  }, [estimatedSeconds]);

  // When the bar reaches 100%, tell the parent once.
  useEffect(() => {
    if (progress >= 100 && !completedRef.current) {
      completedRef.current = true;
      onCompleteRef.current();
    }
  }, [progress]);

  return (
    <>
      {/* Looks for the resume loader. Colours and font come from the Antyl UI kit,
          with fallbacks. Class names start with "rsl-" so they never clash. */}
      <style>{`
        .rsl-wrap, .rsl-wrap * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
        /* Clears browser default spacing without overriding the spacing set below */
        :where(.rsl-wrap) :where(p, h2) { margin: 0; }

        .rsl-wrap {
          position: fixed;
          inset: 0;
          z-index: 999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px 16px;
          overflow-y: auto;
          background:
            radial-gradient(60% 50% at 50% 0%, rgba(255,179,71,.18), transparent 70%),
            var(--page, #FFF8ED);
          color: var(--ink, #1A1A1A);
          animation: rslFade .3s ease;
        }

        .rsl-card {
          width: 100%;
          max-width: 440px;
          padding: 44px 36px 32px;
          border-radius: 28px;
          background: #fff;
          box-shadow: var(--sh-2, 0 2px 6px rgba(17,17,26,.08), 0 28px 56px -22px rgba(17,17,26,.38));
          text-align: center;
          animation: rslUp .45s var(--ease, cubic-bezier(.22, 1, .36, 1)) backwards;
        }

        /* Document icon with a soft "scanning" line sweeping over it */
        .rsl-icon {
          position: relative;
          display: grid;
          place-items: center;
          width: 72px;
          height: 72px;
          margin: 0 auto 22px;
          overflow: hidden;
          border-radius: 22px;
          background: #FFF1EC;
          box-shadow: inset 0 0 0 1px #FBDCCF;
        }
        .rsl-icon svg { position: relative; z-index: 1; width: 30px; height: 30px; }
        .rsl-scan {
          position: absolute;
          left: 12px;
          right: 12px;
          top: 0;
          height: 2px;
          border-radius: 2px;
          background: var(--coral, #FF6B4D);
          box-shadow: 0 0 12px 3px rgba(255,107,77,.45);
          animation: rslScan 1.8s ease-in-out infinite;
        }

        .rsl-title {
          font-size: 24px;
          font-weight: 700;
          line-height: 1.2;
          letter-spacing: -.025em;
          color: var(--ink, #1A1A1A);
          margin-bottom: 8px;
        }

        .rsl-step {
          min-height: 24px;
          margin-bottom: 26px;
          font-size: 16px;
          line-height: 1.5;
          color: var(--gray4, #6B6560);
        }
        .rsl-step span { display: inline-block; animation: rslStep .4s var(--ease, cubic-bezier(.22, 1, .36, 1)); }

        .rsl-track {
          position: relative;
          height: 10px;
          margin-bottom: 12px;
          overflow: hidden;
          border-radius: 999px;
          background: #F1ECE6;
        }

        .rsl-fill {
          position: relative;
          height: 100%;
          overflow: hidden;
          border-radius: 999px;
          background: linear-gradient(90deg, #FF6B4D, #FF8A4D);
          transition: width .1s linear;
        }
        /* A light sheen moving across the bar so it always feels alive */
        .rsl-fill::after {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,.45), transparent);
          transform: translateX(-100%);
          animation: rslSheen 1.6s ease-in-out infinite;
        }

        .rsl-pct {
          font-size: 15px;
          font-weight: 700;
          color: var(--ink, #1A1A1A);
          font-variant-numeric: tabular-nums;
        }

        .rsl-note {
          margin-top: 22px;
          padding-top: 18px;
          border-top: 1px solid #F1ECE6;
          font-size: 14px;
          color: var(--gray4, #6B6560);
        }

        @keyframes rslFade { from { opacity: 0; } }
        @keyframes rslUp { from { opacity: 0; transform: translateY(12px) scale(.98); } }
        @keyframes rslStep { from { opacity: 0; transform: translateY(6px); } }
        @keyframes rslScan { 0% { transform: translateY(14px); opacity: 0; } 15% { opacity: 1; } 85% { opacity: 1; } 100% { transform: translateY(56px); opacity: 0; } }
        @keyframes rslSheen { to { transform: translateX(100%); } }

        @media (max-width: 400px) {
          .rsl-card { padding: 36px 22px 26px; border-radius: 24px; }
          .rsl-title { font-size: 22px; }
          .rsl-icon { width: 64px; height: 64px; border-radius: 20px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .rsl-wrap, .rsl-wrap *, .rsl-wrap *::after { animation: none !important; transition: none !important; }
          .rsl-scan { display: none; }
        }
      `}</style>

      <div className="rsl-wrap">
        <div className="rsl-card">
          <div className="rsl-icon">
            <span className="rsl-scan" aria-hidden="true" />
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none"
              stroke="#FF6B4D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
              <polyline points="10 9 9 9 8 9"/>
            </svg>
          </div>

          <h2 className="rsl-title">Analysing your resume</h2>
          <p className="rsl-step" role="status" aria-live="polite"><span key={stepIndex}>{STEPS[stepIndex]}</span></p>

          <div
            className="rsl-track"
            role="progressbar"
            aria-label="Resume analysis progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(Math.round(progress), 100)}
          >
            <div
              className="rsl-fill"
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>
          <p className="rsl-pct">{Math.min(Math.round(progress), 100)}%</p>

          <p className="rsl-note">
            Usually takes about {estimatedSeconds} seconds
          </p>
        </div>
      </div>
    </>
  );
}