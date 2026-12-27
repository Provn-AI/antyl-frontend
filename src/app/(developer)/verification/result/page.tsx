"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Trophy, Clock, Lightbulb, ChevronRight, TrendingUp } from "lucide-react";

import {
  getVerificationScore,
  getVerificationCooldown,
} from "@/services/verification.service";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Suggestion {
  title: string;
  description: string;
  before: string;
  after: string;
  dimension: string;
}

interface ScoreData {
  overall_score: number;
  tier: string;
  percentile?: number | null; // % of other verified developers you scored higher than
  ahead_of?: number | null;   // actual number of developers you are ahead of
  pool_size?: number | null;  // verified developers compared against
  dimensions: {
    technical_depth: number;
    code_quality: number;
    project_complexity: number;
    communication: number;
  };
  improvement_suggestions: (Suggestion | string)[];
}

// ── Config ────────────────────────────────────────────────────────────────────

const TIER_CONFIG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  Elite:  { label: "Elite",  color: "vc-tc-elite",  bg: "vc-tb-elite",  border: "vc-tr-elite"  },
  Senior: { label: "Senior", color: "vc-tc-senior", bg: "vc-tb-senior", border: "vc-tr-senior" },
  Mid:    { label: "Mid",    color: "vc-tc-mid",    bg: "vc-tb-mid",    border: "vc-tr-mid"    },
  Junior: { label: "Junior", color: "vc-tc-junior", bg: "vc-tb-junior", border: "vc-tr-junior" },
};

const DIMENSIONS = [
  { key: "technical_depth",    label: "Technical Depth"    },
  { key: "code_quality",       label: "Code Quality"       },
  { key: "project_complexity", label: "Project Complexity" },
  { key: "communication",      label: "Communication"      },
] as const;

// ── Helpers ───────────────────────────────────────────────────────────────────

// Use monospace only when the text looks like code; habits/practices are prose.
function looksLikeCode(text: string) {
  return text.includes("\n") || text.includes("`") || /[{};]|=>|\(\)/.test(text);
}

// Builds the percentile callout from real counts returned by the backend.
// Returns null when the backend didn't send stats (no score, or pool too small).
function getPercentileCopy(score: ScoreData) {
  const { percentile, ahead_of, pool_size } = score;

  if (
    percentile == null ||
    ahead_of == null ||
    pool_size == null ||
    Number.isNaN(percentile)
  ) {
    return null;
  }

  const topPercent = Math.max(1, Math.ceil(100 - percentile));
  const people = ahead_of === 1 ? "developer" : "developers";

  if (topPercent <= 50) {
    return {
      headline: `You're in the top ${topPercent}% of developers`,
      sub: `Ahead of ${ahead_of} of ${pool_size} verified developers on Antyl`,
    };
  }

  if (ahead_of < 1) return null;

  return {
    headline: `You're ahead of ${ahead_of} ${people}`,
    sub: `Out of ${pool_size} verified developers on Antyl`,
  };
}

// ── Page styles (shared kit + this page) ──────────────────────────────────────

const PAGE_CSS = `
        @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,700;12..96,800&display=swap');

        /* ================= ANTYL UI KIT v2 (OpenRewards app style) — the same block in every page ================= */
        :root {
          --coral: #FF6B4D;
          --coral-d: #E5542F;
          --amber: #FFB347;
          --lemon: #FFD84D;
          --pink: #FF7A8A;
          --cream: #FFF6EE;
          --beige: #FDE9D2;
          --page: #FFF8ED;
          --ink: #1A1A1A;
          --white: #FFFFFF;
          --gray1: #F8F5F0;
          --gray2: #E8E4DF;
          --gray3: #B0A89E;
          --gray4: #6B6560;
          --grad: linear-gradient(135deg, #FF6B4D, #FFB347, #FFD84D);
          --grad-90: linear-gradient(90deg, #FF6B4D, #FFB347);
          --font: 'Bricolage Grotesque', system-ui, -apple-system, sans-serif;
          --disp: var(--font);
          --sh-0: 0 1px 2px rgba(17, 17, 26, .06), 0 0 0 1px rgba(17, 17, 26, .05);
          --sh-1: 0 1px 3px rgba(17, 17, 26, .06), 0 12px 26px -14px rgba(17, 17, 26, .3);
          --sh-2: 0 2px 6px rgba(17, 17, 26, .08), 0 28px 56px -22px rgba(17, 17, 26, .38);
          --ease: cubic-bezier(.22, 1, .36, 1);
          --r-card: 24px;
        }

        * { box-sizing: border-box; margin: 0; padding: 0; }
        html { scroll-behavior: smooth; -webkit-text-size-adjust: 100%; scroll-padding-top: 84px; }
        body { font-family: var(--font); font-size: 17px; line-height: 1.55; background: var(--page); color: var(--ink); -webkit-font-smoothing: antialiased; overflow-x: hidden; }
        img, svg { max-width: 100%; }
        button { font: inherit; color: inherit; }
        a:focus-visible, button:focus-visible { outline: 2px solid var(--coral); outline-offset: 3px; border-radius: 12px; }
        @media (prefers-reduced-motion: reduce) {
          html { scroll-behavior: auto; }
          *, *::before, *::after { animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important; }
        }

        .an-wrap { width: 100%; max-width: 1180px; margin: 0 auto; padding: 0 28px; }

        /* App body: a white sheet with rounded top corners, sliding over the hero */
        .an-body { position: relative; z-index: 2; background: #fff; border-radius: 36px 36px 0 0; margin-top: -36px; padding-top: 12px; }
        .an-sec { padding: 40px 0; }

        /* Section header (OpenRewards: title + grey subtitle) */
        .an-sh { margin-bottom: 20px; max-width: 720px; }
        .an-sh-tag { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--coral-d); margin-bottom: 6px; }
        .an-sh h2 { font-family: var(--font); font-size: 28px; font-weight: 700; letter-spacing: -.02em; line-height: 1.2; }
        .an-sh h2 em { font-style: normal; color: var(--coral); }
        .an-sh p { font-size: 16.5px; color: var(--gray4); margin-top: 6px; line-height: 1.5; }

        .an-card { background: #fff; border-radius: var(--r-card); box-shadow: var(--sh-1); }

        .an-btn { display: inline-flex; align-items: center; justify-content: center; gap: 9px; height: 52px; padding: 0 26px; border-radius: 999px; border: 0; cursor: pointer;
          font-family: var(--font); font-size: 16px; font-weight: 700; letter-spacing: -.01em; line-height: 1; text-decoration: none; white-space: nowrap;
          transition: transform .18s var(--ease), box-shadow .2s, background .2s; }
        .an-btn:active { transform: scale(.97); }
        .an-btn-primary { background: var(--coral); color: #fff; box-shadow: 0 10px 22px -10px rgba(229,84,47,.8); }
        .an-btn-primary:hover { background: var(--coral-d); }
        .an-btn-outline { background: #fff; color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--gray2); }
        .an-btn-outline:hover { box-shadow: inset 0 0 0 1.5px var(--ink); }
        .an-btn-white { background: #fff; color: var(--ink); box-shadow: 0 8px 20px -10px rgba(0,0,0,.35); }
        .an-btn-sm { height: 42px; padding: 0 18px; font-size: 14.5px; }

        .an-chip { display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2); font-size: 15px; font-weight: 600; white-space: nowrap; flex-shrink: 0; }
        .an-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
        .an-pill { display: inline-flex; align-items: center; height: 26px; padding: 0 10px; border-radius: 8px; font-size: 13px; font-weight: 700; white-space: nowrap; flex-shrink: 0; }
        .an-tier { display: inline-flex; align-items: center; height: 26px; padding: 0 10px; border-radius: 8px; background: var(--grad-90); color: var(--ink); font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }

        /* Horizontal rail (swipe on phones) */
        .an-rail { display: flex; gap: 14px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; margin: 0 -28px; padding: 4px 28px 18px; }
        .an-rail::-webkit-scrollbar { display: none; }
        .an-rail > * { scroll-snap-align: start; flex-shrink: 0; }

        .an-reveal { opacity: 0; transform: translateY(18px); transition: opacity .55s var(--ease), transform .55s var(--ease); }
        .an-reveal.is-in { opacity: 1; transform: none; }

        /* App bar */
        .an-bar { position: fixed; top: 0; left: 0; right: 0; z-index: 100; height: 68px; display: flex; align-items: center; transition: background .25s, box-shadow .25s; }
        .an-bar.is-scrolled { background: rgba(255, 255, 255, .9); backdrop-filter: saturate(1.6) blur(18px); -webkit-backdrop-filter: saturate(1.6) blur(18px); box-shadow: 0 1px 0 rgba(17,17,26,.07); }
        .an-bar-in { display: flex; align-items: center; gap: 12px; }
        .an-logo { display: flex; align-items: center; flex-shrink: 0; }
        .an-bar-links { display: flex; align-items: center; gap: 4px; margin-left: 20px; }
        .an-bar-link { height: 38px; display: inline-flex; align-items: center; padding: 0 14px; border-radius: 999px; font-size: 15px; font-weight: 600; color: var(--ink); text-decoration: none; opacity: .78; transition: background .2s, opacity .2s; }
        .an-bar-link:hover { opacity: 1; background: rgba(17,17,26,.06); }
        .an-bar-act { display: flex; align-items: center; gap: 8px; margin-left: auto; }
        .an-bar-login { height: 42px; display: inline-flex; align-items: center; padding: 0 16px; border-radius: 999px; font-size: 15px; font-weight: 700; color: var(--ink); text-decoration: none; }
        .an-bar-login:hover { background: rgba(17,17,26,.06); }
        .an-burger { display: none; width: 42px; height: 42px; border-radius: 50%; border: 0; background: #fff; box-shadow: var(--sh-0); align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
        .an-burger span, .an-burger span::before, .an-burger span::after { display: block; width: 17px; height: 2px; border-radius: 2px; background: var(--ink); transition: transform .25s var(--ease), background .2s; }
        .an-burger span { position: relative; }
        .an-burger span::before, .an-burger span::after { content: ''; position: absolute; left: 0; }
        .an-burger span::before { top: -6px; }
        .an-burger span::after { top: 6px; }
        .an-burger.open span { background: transparent; }
        .an-burger.open span::before { transform: translateY(6px) rotate(45deg); }
        .an-burger.open span::after { transform: translateY(-6px) rotate(-45deg); }
        .an-menu { position: fixed; top: 76px; left: 12px; right: 12px; z-index: 99; background: #fff; border-radius: 24px; box-shadow: var(--sh-2); padding: 8px;
          transform: translateY(-8px) scale(.98); transform-origin: top center; opacity: 0; pointer-events: none; transition: transform .25s var(--ease), opacity .2s; }
        .an-menu.open { transform: none; opacity: 1; pointer-events: auto; }
        .an-menu-link { display: flex; align-items: center; justify-content: space-between; min-height: 54px; padding: 0 14px; border-radius: 14px; font-size: 17px; font-weight: 600; color: var(--ink); text-decoration: none; }
        .an-menu-link + .an-menu-link { box-shadow: 0 -1px 0 var(--gray1); }
        .an-menu-link svg { color: var(--gray3); }
        .an-menu-act { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 8px 2px 2px; }
        .an-menu-act .an-btn { width: 100%; }

        /* Footer */
        .an-foot { padding: 24px 0 40px; }
        .an-foot-grid { display: grid; grid-template-columns: 1.6fr repeat(4, minmax(0, 1fr)); gap: 32px; padding-top: 36px; border-top: 1px solid var(--gray2); }
        .an-foot-desc { font-size: 15.5px; color: var(--gray4); line-height: 1.6; max-width: 320px; margin-top: 14px; }
        .an-foot-title { font-size: 13px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--gray4); margin-bottom: 14px; }
        .an-foot-links { display: flex; flex-direction: column; gap: 10px; }
        .an-foot-link { font-size: 15.5px; font-weight: 500; color: var(--ink); text-decoration: none; width: fit-content; }
        a.an-foot-link:hover { color: var(--coral-d); }
        .an-foot-bottom { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 36px; padding-top: 22px; border-top: 1px solid var(--gray2); font-size: 14px; color: var(--gray4); }
        .an-foot-bottom nav { display: flex; gap: 20px; }
        .an-foot-bottom a { color: var(--gray4); text-decoration: none; }
        .an-foot-bottom a:hover { color: var(--ink); }

        @media (max-width: 900px) {
          .an-bar-links { display: none; }
          .an-burger { display: inline-flex; }
          .an-foot-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .an-foot-grid > :first-child { grid-column: 1 / -1; }
        }
        @media (max-width: 640px) {
          body { font-size: 16px; }
          .an-wrap { padding: 0 18px; }
          .an-rail { margin: 0 -18px; padding: 4px 18px 16px; gap: 12px; }
          .an-body { border-radius: 28px 28px 0 0; margin-top: -28px; padding-top: 6px; }
          .an-sec { padding: 28px 0; }
          .an-sh { margin-bottom: 16px; }
          .an-sh-tag { font-size: 12px; }
          .an-sh h2 { font-size: 22px; }
          .an-sh p { font-size: 15.5px; }
          .an-bar { height: 62px; }
          .an-menu { top: 68px; }
          .an-bar-login { display: none; }
          .an-btn { height: 50px; }
          .an-foot { padding: 16px 0 32px; }
          .an-foot-bottom { flex-direction: column; align-items: flex-start; }
        }
        /* ================= END ANTYL UI KIT ================= */

        /* ================= THIS PAGE: verification complete ================= */
        .vc { min-height: 100vh; min-height: 100dvh; width: 100%; padding: 48px 18px 72px; background: var(--gray1); }
        .vc-col { width: 100%; max-width: 640px; margin: 0 auto; }
        .vc-center { display: flex; align-items: center; justify-content: center; padding: 24px; }
        .vc-wait { display: flex; flex-direction: column; align-items: center; gap: 14px; }
        .vc-spin { width: 32px; height: 32px; border-radius: 50%; border: 3px solid var(--gray2); border-top-color: var(--ink); animation: vcSpin .7s linear infinite; }
        @keyframes vcSpin { to { transform: rotate(360deg); } }
        .vc-wait p { font-size: 15.5px; font-weight: 600; color: var(--gray4); }
        .vc-none { padding: 24px 28px; font-size: 16px; font-weight: 600; color: var(--gray4); }

        .vc-logo { display: inline-block; margin-bottom: 28px; font-size: 26px; font-weight: 800; letter-spacing: -.03em; line-height: 1.1;
          background: var(--grad-90); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }

        /* Score hero */
        .vc-hero { position: relative; overflow: hidden; margin-bottom: 14px; padding: 34px 24px 28px; text-align: center; }
        .vc-hero::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 190px; pointer-events: none;
          background: radial-gradient(120% 100% at 50% 0%, #FFEADC 0%, rgba(255,234,220,.45) 45%, rgba(255,255,255,0) 100%); }
        .vc-hero > * { position: relative; }
        .vc-done { display: inline-flex; align-items: center; gap: 7px; height: 32px; margin-bottom: 22px; padding: 0 14px; border-radius: 999px; background: #E7F8F0; color: #047857;
          font-size: 12.5px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; animation: vcPop .45s .1s cubic-bezier(.34, 1.56, .64, 1) backwards; }
        .vc-done svg { flex-shrink: 0; }

        .vc-ring { position: relative; width: 160px; height: 160px; margin: 0 auto; }
        .vc-ring-svg { width: 100%; height: 100%; display: block; transform: rotate(-90deg); }
        .vc-ring-track { fill: none; stroke: #F3ECE4; }
        .vc-ring-bar { animation: vcRing 1.4s .2s var(--ease) backwards; }
        @keyframes vcRing { from { stroke-dashoffset: var(--vc-circ); } }
        .vc-ring-num { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
        .vc-ring-num b { font-size: 48px; font-weight: 800; letter-spacing: -.045em; line-height: 1; font-variant-numeric: tabular-nums; animation: vcUp .6s .4s var(--ease) backwards; }
        .vc-ring-num span { margin-top: 4px; font-size: 14px; font-weight: 600; color: var(--gray4); }

        .vc-tier-row { margin-top: 20px; }
        .vc-tier { display: inline-flex; align-items: center; height: 38px; padding: 0 16px; border-radius: 999px; font-size: 15px; font-weight: 700; letter-spacing: -.01em;
          animation: vcPop .5s .9s cubic-bezier(.34, 1.56, .64, 1) backwards; }
        .vc-tb-elite { background: #F1ECFE; } .vc-tc-elite { color: #6D28D9; } .vc-tr-elite { box-shadow: inset 0 0 0 1px rgba(109,40,217,.14); }
        .vc-tb-senior { background: #FFF0E6; } .vc-tc-senior { color: #B8461F; } .vc-tr-senior { box-shadow: inset 0 0 0 1px rgba(184,70,31,.14); }
        .vc-tb-mid { background: #FFF1DC; } .vc-tc-mid { color: #B45309; } .vc-tr-mid { box-shadow: inset 0 0 0 1px rgba(180,83,9,.14); }
        .vc-tb-junior { background: #EAF2FF; } .vc-tc-junior { color: #2563EB; } .vc-tr-junior { box-shadow: inset 0 0 0 1px rgba(37,99,235,.14); }

        .vc-pct { max-width: 400px; margin: 20px auto 0; padding: 14px 16px; border-radius: 18px; background: #E7F8F0; animation: vcUp .55s 1.1s var(--ease) backwards; }
        .vc-pct-top { display: flex; align-items: center; justify-content: center; gap: 8px; }
        .vc-pct-top svg { flex-shrink: 0; color: #047857; }
        .vc-pct-top p { font-size: 16px; font-weight: 700; color: #047857; line-height: 1.35; }
        .vc-pct-sub { margin-top: 3px; font-size: 14px; color: #2F7D60; line-height: 1.4; }
        .vc-live { margin-top: 16px; font-size: 14.5px; font-weight: 500; color: var(--gray4); }

        /* Cards */
        .vc-card { padding: 24px; margin-bottom: 14px; }
        .vc-eyebrow { font-size: 13px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--gray4); }
        .vc-card > .vc-eyebrow { margin-bottom: 18px; }
        .vc-card-head { display: flex; align-items: center; gap: 10px; margin-bottom: 18px; }
        .vc-card-ico { width: 36px; height: 36px; border-radius: 12px; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--ink); }

        /* Breakdown */
        .vc-dims { display: flex; flex-direction: column; gap: 20px; }
        .vc-dim-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 9px; }
        .vc-dim-label { font-size: 16px; font-weight: 600; }
        .vc-dim-val { font-size: 16px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .vc-v-hi { color: #059669; }
        .vc-v-mid { color: var(--coral-d); }
        .vc-v-low { color: #B45309; }
        .vc-v-bad { color: #C2412D; }
        .vc-track { width: 100%; height: 10px; border-radius: 999px; background: var(--gray1); overflow: hidden; }
        .vc-fill { height: 100%; border-radius: 999px; transition: width .7s var(--ease); animation: vcGrow .9s var(--ease) backwards; }
        @keyframes vcGrow { from { width: 0; } }
        .vc-dims > :nth-child(1) .vc-fill { animation-delay: .5s; }
        .vc-dims > :nth-child(2) .vc-fill { animation-delay: .6s; }
        .vc-dims > :nth-child(3) .vc-fill { animation-delay: .7s; }
        .vc-dims > :nth-child(4) .vc-fill { animation-delay: .8s; }

        /* Suggestions */
        .vc-sugs { display: flex; flex-direction: column; gap: 12px; }
        .vc-num { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; margin-top: 1px; background: var(--ink); color: #fff;
          font-size: 13px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .vc-plain { display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px; border-radius: 18px; background: var(--gray1); }
        .vc-plain p { font-size: 15.5px; color: var(--ink); line-height: 1.55; }
        .vc-sug { border-radius: 20px; overflow: hidden; box-shadow: inset 0 0 0 1.5px var(--gray2); }
        .vc-sug-head { display: flex; align-items: flex-start; gap: 12px; padding: 18px 18px 14px; }
        .vc-sug-t { font-size: 16px; font-weight: 700; line-height: 1.35; }
        .vc-sug-d { margin-top: 3px; font-size: 14.5px; color: var(--gray4); line-height: 1.5; }
        .vc-seg { display: flex; gap: 3px; margin: 0 18px; padding: 4px; border-radius: 14px; background: var(--gray1); }
        .vc-seg button { flex: 1; height: 38px; border: 0; border-radius: 11px; background: none; font-family: var(--font); font-size: 14.5px; font-weight: 700; color: var(--gray4);
          cursor: pointer; transition: background .2s, color .2s, box-shadow .2s; }
        .vc-seg button:hover { color: var(--ink); }
        .vc-seg button.on { background: #fff; box-shadow: var(--sh-0); }
        .vc-seg button.on.bad { color: #C2412D; }
        .vc-seg button.on.good { color: #047857; }
        .vc-code { margin: 12px 18px 18px; padding: 14px 16px; border-radius: 14px; font-size: 15px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
        .vc-code.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13.5px; line-height: 1.65; }
        .vc-code.bad { background: #FCEDEA; color: #9F2F1F; }
        .vc-code.good { background: #E7F8F0; color: #065F46; }

        /* Cooldown */
        .vc-cool { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 22px 24px; margin-bottom: 20px; }
        .vc-cool-left { display: flex; align-items: center; gap: 14px; min-width: 0; }
        .vc-cool-ico { width: 48px; height: 48px; border-radius: 15px; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--ink); }
        .vc-cool-t { font-size: 17px; font-weight: 700; }
        .vc-cool-s { margin-top: 2px; font-size: 15px; color: var(--gray4); }
        .vc-cool-s span { font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; }
        .vc-locked { flex-shrink: 0; display: inline-flex; align-items: center; height: 30px; padding: 0 12px; border-radius: 999px; background: var(--gray1);
          font-size: 13.5px; font-weight: 700; color: var(--gray4); }

        .vc-cta { width: 100%; height: 56px; font-size: 17px; }
        .vc-cta svg { flex-shrink: 0; transition: transform .2s var(--ease); }
        .vc-cta:hover svg { transform: translateX(3px); }

        /* Motion */
        @keyframes vcUp { from { opacity: 0; transform: translateY(10px); } }
        @keyframes vcPop { from { opacity: 0; transform: scale(.7); } }
        @keyframes vcIn { from { opacity: 0; transform: translateY(16px); } }
        .vc-col > * { animation: vcIn .5s var(--ease) backwards; }
        .vc-col > :nth-child(2) { animation-delay: .05s; }
        .vc-col > :nth-child(3) { animation-delay: .14s; }
        .vc-col > :nth-child(4) { animation-delay: .22s; }
        .vc-col > :nth-child(5) { animation-delay: .3s; }
        .vc-col > :nth-child(n+6) { animation-delay: .36s; }

        @media (max-width: 640px) {
          .vc { padding: calc(28px + env(safe-area-inset-top)) 16px calc(40px + env(safe-area-inset-bottom)); }
          .vc-logo { margin-bottom: 22px; font-size: 24px; }
          .vc-hero { padding: 28px 16px 24px; border-radius: 22px; }
          .vc-ring { width: 144px; height: 144px; }
          .vc-ring-num b { font-size: 42px; }
          .vc-card { padding: 18px 16px; border-radius: 20px; }
          .vc-dim-label, .vc-dim-val { font-size: 15.5px; }
          .vc-sug { border-radius: 18px; }
          .vc-sug-head { padding: 16px 14px 12px; }
          .vc-seg { margin: 0 14px; }
          .vc-code { margin: 12px 14px 14px; padding: 12px 14px; font-size: 14.5px; }
          .vc-code.mono { font-size: 13px; }
          .vc-plain { padding: 12px 14px; }
          .vc-plain p { font-size: 15px; }
          .vc-cool { padding: 18px 16px; border-radius: 20px; }
          .vc-cool-ico { width: 44px; height: 44px; border-radius: 14px; }
          .vc-cool-t { font-size: 16px; }
          .vc-cool-s { font-size: 14.5px; }
        }
        @media (max-width: 380px) {
          .vc-pct-top p { font-size: 15px; }
          .vc-cool { flex-wrap: wrap; }
          .vc-locked { margin-left: 58px; }
        }
`;

// ── Score ring ────────────────────────────────────────────────────────────────

function ScoreRing({ score }: { score: number }) {
  const radius = 54;
  const circ   = 2 * Math.PI * radius;
  const offset = circ - (score / 100) * circ;

  return (
    <div className="vc-ring">
      <svg className="vc-ring-svg" viewBox="0 0 136 136">
        <circle cx="68" cy="68" r={radius} strokeWidth="10" className="vc-ring-track" />
        <circle
          cx="68" cy="68" r={radius} strokeWidth="10"
          fill="none"
          stroke="url(#scoreGrad)"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="vc-ring-bar"
          style={{ transition: "stroke-dashoffset 1s ease", "--vc-circ": `${circ}px` } as React.CSSProperties}
        />
        <defs>
          <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%"   stopColor="#FF6B4D" />
            <stop offset="100%" stopColor="#FFB347" />
          </linearGradient>
        </defs>
      </svg>
      <div className="vc-ring-num">
        <b>{score}</b>
        <span>/ 100</span>
      </div>
    </div>
  );
}

// ── Dimension bar ─────────────────────────────────────────────────────────────

function DimensionBar({ label, value }: { label: string; value: number }) {
  const color =
    value >= 80 ? "vc-v-hi"  :
    value >= 60 ? "vc-v-mid" :
    value >= 40 ? "vc-v-low" : "vc-v-bad";

  return (
    <div>
      <div className="vc-dim-top">
        <span className="vc-dim-label">{label}</span>
        <span className={`vc-dim-val ${color}`}>{value}%</span>
      </div>
      <div className="vc-track">
        <div
          className="vc-fill"
          style={{ width: `${value}%`, background: "linear-gradient(90deg, #FF6B4D, #FFB347)" }}
        />
      </div>
    </div>
  );
}

// ── Suggestion card ───────────────────────────────────────────────────────────

function SuggestionCard({ suggestion, index }: { suggestion: Suggestion | string; index: number }) {
  const [tab, setTab] = useState<"before" | "after">("before");

  // Fallback for plain string (old format)
  if (typeof suggestion === "string") {
    return (
      <div className="vc-plain">
        <span className="vc-num">
          {index + 1}
        </span>
        <p>{suggestion}</p>
      </div>
    );
  }

  const content = tab === "before" ? suggestion.before : suggestion.after;

  return (
    <div className="vc-sug">
      {/* Header */}
      <div className="vc-sug-head">
        <span className="vc-num">
          {index + 1}
        </span>
        <div>
          <p className="vc-sug-t">{suggestion.title}</p>
          <p className="vc-sug-d">{suggestion.description}</p>
        </div>
      </div>

      {/* Instead of / Try this toggle */}
      <div className="vc-seg">
        <button
          type="button"
          onClick={() => setTab("before")}
          className={`bad ${
            tab === "before"
              ? "on"
              : ""
          }`}
        >
          Instead of
        </button>
        <button
          type="button"
          onClick={() => setTab("after")}
          className={`good ${
            tab === "after"
              ? "on"
              : ""
          }`}
        >
          Try this
        </button>
      </div>

      {/* Content */}
      <div
        className={`vc-code ${
          looksLikeCode(content) ? "mono" : ""
        } ${tab === "before" ? "bad" : "good"}`}
      >
        {content}
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function VerificationResultPage() {
  const router = useRouter();
  const [loading,  setLoading]  = useState(true);
  const [score,    setScore]    = useState<ScoreData | null>(null);
  const [cooldown, setCooldown] = useState({ days: 0, hours: 0 });

  useEffect(() => {
    async function loadData() {
      try {
        const [scoreData, cooldownData] = await Promise.all([
          getVerificationScore(),
          getVerificationCooldown(),
        ]);
        setScore(scoreData);
        setCooldown(cooldownData);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="vc vc-center">
        <style>{PAGE_CSS}</style>
        <div className="vc-wait">
          <div className="vc-spin" />
          <p>Calculating your score…</p>
        </div>
      </div>
    );
  }

  if (!score) {
    return (
      <div className="vc vc-center">
        <style>{PAGE_CSS}</style>
        <p className="an-card vc-none">No verification score found.</p>
      </div>
    );
  }

  const tier = TIER_CONFIG[score.tier] ?? TIER_CONFIG.Mid;
  const percentileCopy = getPercentileCopy(score);

  return (
    <div className="vc">
      <style>{PAGE_CSS}</style>
      <div className="vc-col">

        {/* Logo */}
        <h1 className="vc-logo">
          Antyl
        </h1>

        {/* ── Score hero card ── */}
        <div className="an-card vc-hero">
          <div className="vc-done">
            <Trophy size={15} strokeWidth={2.4} />
            <span>
              Verification Complete
            </span>
          </div>

          <ScoreRing score={score.overall_score} />

          <div className="vc-tier-row">
            <span
              className={`vc-tier ${tier.bg} ${tier.color} ${tier.border}`}
            >
              {score.tier} Engineer
            </span>
          </div>

          {/* Percentile callout (real data, hidden when pool is too small) */}
          {percentileCopy && (
            <div className="vc-pct">
              <div className="vc-pct-top">
                <TrendingUp size={18} strokeWidth={2.4} />
                <p>
                  {percentileCopy.headline}
                </p>
              </div>
              <p className="vc-pct-sub">
                {percentileCopy.sub}
              </p>
            </div>
          )}

          <p className="vc-live">
            Your Antyl Score is now live on your profile.
          </p>
        </div>

        {/* ── Dimension breakdown ── */}
        <div className="an-card vc-card">
          <p className="vc-eyebrow">
            Score breakdown
          </p>
          <div className="vc-dims">
            {DIMENSIONS.map(({ key, label }) => (
              <DimensionBar
                key={key}
                label={label}
                value={score.dimensions[key]}
              />
            ))}
          </div>
        </div>

        {/* ── Suggestions ── */}
        {score.improvement_suggestions?.length > 0 && (
          <div className="an-card vc-card">
            <div className="vc-card-head">
              <div className="vc-card-ico">
                <Lightbulb size={17} strokeWidth={2.2} />
              </div>
              <p className="vc-eyebrow">
                How to improve
              </p>
            </div>
            <div className="vc-sugs">
              {score.improvement_suggestions.map((suggestion, i) => (
                <SuggestionCard key={i} suggestion={suggestion} index={i} />
              ))}
            </div>
          </div>
        )}

        {/* ── Cooldown ── */}
        <div className="an-card vc-cool">
          <div className="vc-cool-left">
            <div className="vc-cool-ico">
              <Clock size={21} strokeWidth={2.2} />
            </div>
            <div>
              <p className="vc-cool-t">Next verification</p>
              <p className="vc-cool-s">
                Available in{" "}
                <span>
                  {cooldown.days}d {cooldown.hours}h
                </span>
              </p>
            </div>
          </div>
          <span className="vc-locked">
            Locked
          </span>
        </div>

        {/* ── CTA ── */}
        <button
          type="button"
          onClick={() => router.push("/profile")}
          className="an-btn an-btn-primary vc-cta"
        >
          Go to your profile
          <ChevronRight size={19} strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}