"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Sparkles, X } from "lucide-react";

export interface TourStep {
  id: string;
  target: string; // CSS selector, e.g. '[data-tour="nav-feed"]'
  title: string;
  content: string;
}

interface OnboardingTourProps {
  steps: TourStep[];
  storageKey: string;
  active: boolean;
  onFinish: () => void;
  onStepChange?: (step: TourStep) => void;
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PADDING = 8;
const CARD_WIDTH = 320;
const CARD_HEIGHT_ESTIMATE = 230;
const GAP = 16;
// How much clearance a target needs from the viewport edges to count as
// "already visible" on desktop — leaves room for the tooltip card itself, so
// we don't scroll a target that's technically on-screen but has no room to
// show its card without immediately needing to scroll again.
const VIEWPORT_MARGIN = 100;
// Smooth-scroll settle time before we trust getBoundingClientRect() again
// (desktop only; mobile uses an instant scroll).
const SCROLL_SETTLE_MS = 450;
// If a target isn't in the DOM yet (e.g. the mobile menu is still opening),
// wait this long once and look again before giving up on the step.
const TARGET_RETRY_MS = 250;

// Looks for the spotlight and the step card. Colours and font come from the
// Antyl UI kit, with fallbacks.
const TOUR_CSS = `
  .obt, .obt * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
  .obt button { font-family: inherit; }
  .obt { position: fixed; inset: 0; z-index: 200; animation: obtFade .3s ease; }

  /* Dimmed page with a cutout over the target, plus a soft pulsing ring */
  .obt-hole { position: absolute; border-radius: 18px; pointer-events: none; box-shadow: 0 0 0 9999px rgba(17,17,26,.62);
    transition: top .35s cubic-bezier(.22, 1, .36, 1), left .35s cubic-bezier(.22, 1, .36, 1), width .35s cubic-bezier(.22, 1, .36, 1), height .35s cubic-bezier(.22, 1, .36, 1); }
  .obt-hole::after { content: ''; position: absolute; inset: -4px; border-radius: 22px; box-shadow: 0 0 0 2px rgba(255,255,255,.95), 0 0 0 6px rgba(255,107,77,.45);
    animation: obtPulse 2s ease-out infinite; }

  /* Step card */
  .obt-card { position: absolute; padding: 20px 20px 18px; border-radius: 22px; background: #fff; color: var(--ink, #1A1A1A);
    box-shadow: 0 2px 6px rgba(17,17,26,.1), 0 30px 60px -22px rgba(17,17,26,.55);
    transition: top .35s cubic-bezier(.22, 1, .36, 1), left .35s cubic-bezier(.22, 1, .36, 1); }
  .obt-in { animation: obtCard .4s cubic-bezier(.34, 1.3, .64, 1); }
  .obt-top { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 12px; }
  .obt-ico { display: grid; place-items: center; flex: none; width: 38px; height: 38px; border-radius: 13px; background: linear-gradient(135deg, #FF6B4D, #FFB347); color: #fff;
    box-shadow: 0 8px 16px -8px rgba(255,107,77,.8); }
  .obt-ico svg { width: 18px; height: 18px; animation: obtTwinkle 2.6s ease-in-out infinite; }
  .obt-x { display: grid; place-items: center; width: 32px; height: 32px; border: 0; border-radius: 50%; background: var(--gray1, #F8F5F0); color: var(--gray4, #6B6560); cursor: pointer;
    transition: background .2s, color .2s, transform .2s; }
  .obt-x:hover { background: var(--gray2, #E8E4DF); color: var(--ink, #1A1A1A); transform: rotate(90deg); }
  .obt-x svg { width: 15px; height: 15px; }
  .obt-card h3 { font-size: 17px; font-weight: 700; letter-spacing: -.015em; line-height: 1.25; }
  .obt-card p { margin: 6px 0 18px; font-size: 15px; line-height: 1.5; color: var(--gray4, #6B6560); overflow-wrap: anywhere; }

  .obt-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .obt-dots { display: flex; flex-wrap: wrap; gap: 5px; min-width: 0; }
  .obt-dot { width: 7px; height: 7px; border-radius: 99px; background: var(--gray2, #E8E4DF); transition: width .35s cubic-bezier(.22, 1, .36, 1), background .3s; }
  .obt-dot.done { background: #FFC9B8; }
  .obt-dot.on { width: 20px; background: var(--coral, #FF6B4D); }
  .obt-acts { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
  .obt-back { display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: 50%; background: var(--gray1, #F8F5F0); color: var(--ink, #1A1A1A); cursor: pointer;
    transition: background .2s, transform .15s; }
  .obt-back:hover { background: var(--gray2, #E8E4DF); }
  .obt-back svg { width: 17px; height: 17px; }
  .obt-next { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 0 18px; border: 0; border-radius: 99px; background: var(--coral, #FF6B4D); color: #fff;
    font-size: 15px; font-weight: 600; cursor: pointer; box-shadow: 0 10px 20px -10px rgba(255,107,77,.9); transition: background .2s, gap .25s cubic-bezier(.22, 1, .36, 1), transform .15s; }
  .obt-next:hover { background: var(--ink, #1A1A1A); box-shadow: none; gap: 9px; }
  .obt-next svg { width: 16px; height: 16px; }
  .obt-back:active, .obt-next:active { transform: scale(.95); }
  .obt-x:focus-visible, .obt-back:focus-visible, .obt-next:focus-visible { outline: none; box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--ink, #1A1A1A); }

  @keyframes obtFade { from { opacity: 0; } }
  @keyframes obtCard { from { opacity: 0; transform: translateY(8px) scale(.96); } }
  @keyframes obtPulse { 0% { opacity: 1; transform: scale(1); } 70%, 100% { opacity: 0; transform: scale(1.06); } }
  @keyframes obtTwinkle { 0%, 100% { transform: scale(1) rotate(0deg); } 50% { transform: scale(1.15) rotate(12deg); } }
  @media (prefers-reduced-motion: reduce) { .obt, .obt *, .obt-hole::after { animation: none !important; transition: none !important; } }
`;

function isMobileWidth() {
  return typeof window !== "undefined" && window.innerWidth < 768;
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

function measureTarget(selector: string): Rect | null {
  const el = document.querySelector(selector) as HTMLElement | null;
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return {
    top: r.top - PADDING,
    left: r.left - PADDING,
    width: r.width + PADDING * 2,
    height: r.height + PADDING * 2,
  };
}

function isInViewport(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  return (
    r.top >= VIEWPORT_MARGIN && r.bottom <= window.innerHeight - VIEWPORT_MARGIN
  );
}

export default function OnboardingTour({ steps, storageKey, active, onFinish, onStepChange }: OnboardingTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  // Tracks which step index `rect` was measured for, so we can tell a
  // fresh measurement apart from a stale one left over from the last step
  // — without needing a separate "ready" flag that has to be reset.
  const [readyIndex, setReadyIndex] = useState<number | null>(null);

  // Reset to step 0 whenever the tour transitions from inactive → active.
  // Render-time state adjustment (not an effect) — React's recommended
  // pattern for resetting state in response to a prop change, since it
  // happens in the same render pass instead of triggering an extra one.
  // See: https://react.dev/learn/you-might-not-need-an-effect
  const [prevActive, setPrevActive] = useState(active);
  if (active !== prevActive) {
    setPrevActive(active);
    if (active) setStepIndex(0);
  }

  const step = steps[stepIndex];

  const finish = useCallback(() => {
    localStorage.setItem(storageKey, "1");
    onFinish();
  }, [storageKey, onFinish]);

  // Let the parent know which step is showing (the navbar uses this to open
  // the mobile menu only for the sidebar steps).
  useEffect(() => {
    if (active && step) onStepChange?.(step);
  }, [active, step, onStepChange]);

  // Measure target position after mount / step change (small delay lets
  // the page settle first). If the target isn't currently in view, scroll
  // it into view first and wait for that scroll to settle before trusting
  // getBoundingClientRect() — measuring mid-scroll (or pre-scroll) produces
  // an off-screen rect, which renders as a full black backdrop with no
  // visible cutout. Every setState call here happens inside an async
  // callback (the initial setTimeout, or the nested timeouts) — never
  // synchronously in the effect body itself.
  useEffect(() => {
    if (!active) return;

    let cancelled = false;
    let scrollTimeoutId: ReturnType<typeof setTimeout> | null = null;

    const t = setTimeout(async () => {
      if (cancelled) return;

      let el = document.querySelector(step.target) as HTMLElement | null;

      if (!el) {
        // The sidebar / mobile menu may still be mounting — retry once.
        await new Promise((resolve) => setTimeout(resolve, TARGET_RETRY_MS));
        if (cancelled) return;
        el = document.querySelector(step.target) as HTMLElement | null;
      }

      if (!el) {
        // Target isn't on the page for this user (e.g. admin-only tab) —
        // skip to the next step instead of showing an empty spotlight.
        if (stepIndex >= steps.length - 1) {
          finish();
        } else {
          setStepIndex((i) => i + 1);
        }
        return;
      }

      const finalize = () => {
        if (cancelled) return;
        const measured = measureTarget(step.target);
        if (!measured) {
          finish();
          return;
        }
        setRect(measured);
        setReadyIndex(stepIndex);
      };

      if (isMobileWidth()) {
        // On phones the targets live in a sticky header and a scrollable
        // dropdown menu. "nearest" only scrolls when the target is actually
        // clipped (by the menu's own overflow or the page), and an instant
        // scroll means we can measure right away without a settle delay.
        el.scrollIntoView({ behavior: "auto", block: "nearest" });
        scrollTimeoutId = setTimeout(finalize, 50);
        return;
      }

      if (isInViewport(el)) {
        finalize();
      } else {
        el.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
          block: "center",
        });
        scrollTimeoutId = setTimeout(finalize, SCROLL_SETTLE_MS);
      }
    }, 50);

    return () => {
      cancelled = true;
      clearTimeout(t);
      if (scrollTimeoutId) clearTimeout(scrollTimeoutId);
    };
  }, [active, stepIndex, step, steps.length, finish]);

  // Re-measure on resize while a step is already showing. The setState
  // call lives inside the event-listener callback (the "subscribe to an
  // external system, setState in its callback" pattern the rule wants),
  // not in the effect body.
  useEffect(() => {
    if (!active) return;

    function handleResize() {
      const measured = measureTarget(step.target);
      if (measured) setRect(measured);
    }

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [active, step]);

  const ready = readyIndex === stepIndex;

  if (!active || !step || !ready || !rect) return null;

  const next = () => {
    if (stepIndex === steps.length - 1) {
      finish();
    } else {
      setStepIndex((i) => i + 1);
    }
  };

  const back = () => setStepIndex((i) => Math.max(0, i - 1));

  // Shrink the card on very narrow phones so it never overflows the screen.
  const cardWidth = Math.min(CARD_WIDTH, window.innerWidth - 24);

  let cardTop = rect.top + rect.height + GAP;
  if (cardTop + CARD_HEIGHT_ESTIMATE > window.innerHeight - 12) {
    cardTop = Math.max(rect.top - CARD_HEIGHT_ESTIMATE - GAP, 12);
  }
  const cardLeft = Math.min(Math.max(rect.left, 12), window.innerWidth - cardWidth - 12);

  return (
    <div className="obt" role="dialog" aria-modal="true" aria-labelledby="obt-title">
      <style>{TOUR_CSS}</style>
      {/* Dimmed backdrop with a cutout over the target */}
      <div
        className="obt-hole"
        style={{
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
        }}
      />

      {/* Tooltip card */}
      <div
        className="obt-card"
        style={{ top: cardTop, left: cardLeft, width: cardWidth }}
      >
        <div className="obt-in" key={step.id}>
          <div className="obt-top">
            <div className="obt-ico" aria-hidden="true">
              <Sparkles />
            </div>
            <button
              type="button"
              onClick={finish}
              className="obt-x"
              aria-label="Close tour"
            >
              <X />
            </button>
          </div>

          <h3 id="obt-title">{step.title}</h3>
          <p>{step.content}</p>

          <div className="obt-foot">
            <div className="obt-dots" aria-hidden="true">
              {steps.map((s, i) => (
                <span
                  key={s.id}
                  className={`obt-dot${i === stepIndex ? " on" : i < stepIndex ? " done" : ""}`}
                />
              ))}
            </div>
            <div className="obt-acts">
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={back}
                  className="obt-back"
                  aria-label="Back"
                >
                  <ArrowLeft />
                </button>
              )}
              <button
                type="button"
                onClick={next}
                className="obt-next"
              >
                {stepIndex === steps.length - 1 ? "Done" : "Next"}
                {stepIndex < steps.length - 1 && <ArrowRight />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}