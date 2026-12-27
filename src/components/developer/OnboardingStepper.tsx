"use client";

// ─────────────────────────────────────────────
// OnboardingStepper
//
// Usage:
//   <OnboardingStepper currentStep={2} steps={ONBOARDING_STEPS} />
//
// Steps are 1-indexed: currentStep=1 means first step is active.
// ─────────────────────────────────────────────

export interface StepConfig {
  label: string;
}

export const ONBOARDING_STEPS: StepConfig[] = [
  { label: "Profile" },
  { label: "Resume" },
  { label: "GitHub" },
  { label: "Verify" },
  { label: "Prefs" },
];

interface OnboardingStepperProps {
  currentStep: number;          // 1-indexed
  steps?: StepConfig[];         // defaults to ONBOARDING_STEPS
  showLabels?: boolean;         // default true
}

export default function OnboardingStepper({
  currentStep,
  steps = ONBOARDING_STEPS,
  showLabels = true,
}: OnboardingStepperProps) {
  return (
    <>
      {/* Looks for the onboarding steps. Colours and font come from the Antyl UI
          kit, with fallbacks. Done steps are filled in ink; the current step has
          an ink ring. Class names start with "obs-" so they never clash. */}
      <style>{`
        .obs-wrap, .obs-wrap * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
        .obs-wrap {
          width: 100%;
          display: flex;
          align-items: flex-start;
          justify-content: center;
          gap: 0;
          margin-bottom: 2rem;
        }

        /* ── Each step unit ── */
        .obs-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          position: relative;
          flex: 1;
          min-width: 0;
        }

        /* ── Connector line between circles: a grey track, filled in ink once done ── */
        .obs-item:not(:last-child)::before,
        .obs-item:not(:last-child)::after {
          content: '';
          position: absolute;
          top: 15px;
          left: calc(50% + 22px);
          right: calc(-50% + 22px);
          height: 2px;
          border-radius: 2px;
          z-index: 0;
        }
        .obs-item:not(:last-child)::before { background: var(--gray2, #E8E4DF); }
        .obs-item:not(:last-child)::after {
          background: var(--ink, #1A1A1A);
          transform: scaleX(0);
          transform-origin: left center;
        }
        .obs-item.completed:not(:last-child)::after { transform: scaleX(1); }
        /* The line leading into the current step draws itself in */
        .obs-item.completed:has(+ .current)::after { animation: obsDraw .6s var(--ease, cubic-bezier(.22, 1, .36, 1)) .15s backwards; }

        /* ── Circle ── */
        .obs-circle {
          position: relative;
          z-index: 1;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          font-size: 13.5px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          line-height: 1;
          transition: background .2s ease, box-shadow .2s ease, color .2s ease;
        }
        .obs-circle svg { width: 13px; height: 13px; }

        /* Upcoming */
        .obs-circle.upcoming {
          background: #fff;
          box-shadow: inset 0 0 0 2px var(--gray2, #E8E4DF);
          color: var(--gray4, #6B6560);
        }

        /* Current */
        .obs-circle.current {
          background: #fff;
          box-shadow: inset 0 0 0 2px var(--ink, #1A1A1A), 0 0 0 5px rgba(255,107,77,.16);
          color: var(--ink, #1A1A1A);
          animation: obsPop .45s var(--ease, cubic-bezier(.22, 1, .36, 1)) .3s backwards;
        }

        /* Completed */
        .obs-circle.completed {
          background: var(--ink, #1A1A1A);
          box-shadow: 0 4px 10px -4px rgba(17,17,26,.45);
          color: #fff;
        }

        /* ── Label ── */
        .obs-label {
          margin-top: 8px;
          font-size: 13px;
          font-weight: 600;
          line-height: 1.25;
          letter-spacing: -.005em;
          text-align: center;
          white-space: nowrap;
          transition: color .2s ease;
        }

        .obs-label.upcoming { color: var(--gray4, #6B6560); }
        .obs-label.current  { color: var(--ink, #1A1A1A); font-weight: 700; }
        .obs-label.completed { color: var(--ink, #1A1A1A); }

        @keyframes obsDraw { from { transform: scaleX(0); } }
        @keyframes obsPop { 0% { transform: scale(.7); } 60% { transform: scale(1.08); } 100% { transform: scale(1); } }

        @media (max-width: 380px) {
          .obs-item:not(:last-child)::before,
          .obs-item:not(:last-child)::after { top: 14px; left: calc(50% + 19px); right: calc(-50% + 19px); }
          .obs-circle { width: 30px; height: 30px; font-size: 13px; }
          .obs-label { font-size: 12px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .obs-wrap, .obs-wrap *, .obs-wrap *::after { animation: none !important; transition: none !important; }
        }
      `}</style>

      <nav className="obs-wrap" aria-label="Onboarding progress">
        {steps.map((step, idx) => {
          const stepNumber = idx + 1;
          const state =
            stepNumber < currentStep
              ? "completed"
              : stepNumber === currentStep
              ? "current"
              : "upcoming";

          return (
            <div
              key={step.label}
              className={`obs-item ${state}`}
              aria-current={state === "current" ? "step" : undefined}
            >
              <div className={`obs-circle ${state}`}>
                {state === "completed" ? (
                  // Checkmark
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <polyline
                      points="2,6 5,9 10,3"
                      stroke="white"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  stepNumber
                )}
              </div>

              {showLabels && (
                <span className={`obs-label ${state}`}>{step.label}</span>
              )}
            </div>
          );
        })}
      </nav>
    </>
  );
}