"use client";

import { useEffect, useState } from "react";
import { Clock, Lightbulb, BarChart3, ShieldCheck } from "lucide-react";

import {
  getVerificationScore,
  getVerificationCooldown,
} from "@/services/verification.service";

interface ScoreData {
  overall_score: number;
  tier: string;
  dimensions: {
    technical_depth: number;
    code_quality: number;
    project_complexity: number;
    communication: number;
  };
  improvement_suggestions: string[];
}

// Same thresholds used on the applications page: green, orange, amber, coral red.
function barColor(value: number) {
  return value >= 80 ? "#10b981" : value >= 60 ? "#FF6B4D" : value >= 40 ? "#f59e0b" : "#E0533D";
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

        /* ================= THIS PAGE: verification result ================= */
        .vr { min-height: 100vh; width: 100%; background: var(--gray1); padding: 40px 18px 72px; }
        .vr-col { width: 100%; max-width: 720px; margin: 0 auto; }
        .vr-center { display: flex; align-items: flex-start; justify-content: center; padding-top: 72px; }
        .vr-ico { width: 19px; height: 19px; }

        /* Score hero */
        .vr-hero { position: relative; overflow: hidden; margin-bottom: 14px; padding: 44px 24px 32px; text-align: center; }
        .vr-glow { position: absolute; left: 0; right: 0; top: 0; height: 170px; pointer-events: none;
          background: radial-gradient(120% 100% at 50% 0%, #FFEADC 0%, rgba(255,234,220,.5) 45%, rgba(255,255,255,0) 100%); }
        .vr-hero-in { position: relative; }
        .vr-ring { position: relative; margin: 0 auto; }
        .vr-ring-svg { display: block; transform: rotate(-90deg); }
        .vr-ring-track { stroke: #F3ECE4; }
        .vr-ring-bar { transition: stroke-dashoffset 1s var(--ease); animation: vrRing 1.4s .15s var(--ease) backwards; }
        @keyframes vrRing { from { stroke-dashoffset: var(--vr-circ); } }
        .vr-ring-num { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
        .vr-ring-num b { font-size: 54px; font-weight: 800; letter-spacing: -.045em; line-height: 1; font-variant-numeric: tabular-nums; animation: vrUp .6s .35s var(--ease) backwards; }
        .vr-ring-num span { margin-top: 6px; font-size: 14px; font-weight: 600; color: var(--gray4); }
        .vr-tier { display: inline-flex; align-items: center; gap: 7px; height: 38px; margin-top: 24px; padding: 0 16px; border-radius: 999px; background: var(--ink); color: #fff;
          font-size: 15px; font-weight: 700; letter-spacing: -.01em; animation: vrPop .5s .9s cubic-bezier(.34, 1.56, .64, 1) backwards; }
        .vr-tier svg { color: #FFB347; flex-shrink: 0; }
        .vr-caption { margin-top: 12px; font-size: 15px; color: var(--gray4); }

        /* Cards */
        .vr-card { padding: 24px; margin-bottom: 14px; }
        .vr-card-head { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
        .vr-card-ico { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--ink); }
        .vr-card-head h2 { font-size: 18px; font-weight: 700; letter-spacing: -.01em; }

        /* Breakdown */
        .vr-dims { display: flex; flex-direction: column; gap: 20px; }
        .vr-dim-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 9px; }
        .vr-dim-label { font-size: 16px; font-weight: 600; }
        .vr-dim-val { font-size: 16px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .vr-track { height: 10px; border-radius: 999px; background: var(--gray1); overflow: hidden; }
        .vr-fill { height: 100%; border-radius: 999px; transition: width .7s var(--ease); animation: vrGrow .9s var(--ease) backwards; }
        @keyframes vrGrow { from { width: 0; } }
        .vr-dims > :nth-child(1) .vr-fill { animation-delay: .45s; }
        .vr-dims > :nth-child(2) .vr-fill { animation-delay: .55s; }
        .vr-dims > :nth-child(3) .vr-fill { animation-delay: .65s; }
        .vr-dims > :nth-child(4) .vr-fill { animation-delay: .75s; }

        /* Suggestions */
        .vr-muted { font-size: 15.5px; color: var(--gray4); line-height: 1.55; }
        .vr-list { display: flex; flex-direction: column; gap: 8px; list-style: none; }
        .vr-item { display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px; border-radius: 18px; background: var(--gray1); }
        .vr-num { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; margin-top: 1px; background: var(--ink); color: #fff;
          font-size: 13px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .vr-item p { font-size: 15.5px; line-height: 1.55; color: var(--ink); }

        /* Next verification */
        .vr-ready { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 14px 14px 14px 18px; border-radius: 18px; background: #E7F8F0; }
        .vr-ready p { font-size: 16px; font-weight: 700; color: #047857; }
        .vr-ready .an-btn { flex-shrink: 0; }
        .vr-count { display: flex; align-items: center; gap: 12px; }
        .vr-tile { flex: 1; padding: 18px 10px; border-radius: 18px; background: var(--gray1); text-align: center; }
        .vr-tile b { display: block; font-size: 36px; font-weight: 800; letter-spacing: -.04em; line-height: 1; font-variant-numeric: tabular-nums; }
        .vr-tile span { display: block; margin-top: 6px; font-size: 14px; font-weight: 600; color: var(--gray4); }
        .vr-count-note { flex: 1.4; padding-left: 4px; font-size: 15px; color: var(--gray4); line-height: 1.5; }

        /* Empty state */
        .vr-empty { width: 100%; max-width: 440px; padding: 36px 28px; text-align: center; }
        .vr-empty-ico { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; margin: 0 auto 16px; background: var(--gray1); color: var(--ink); }
        .vr-empty-t { font-size: 18px; font-weight: 700; }
        .vr-empty-p { margin-top: 4px; font-size: 15.5px; color: var(--gray4); line-height: 1.5; }
        .vr-empty .an-btn { margin-top: 22px; }

        /* Loading skeleton */
        .vr-sk { background: linear-gradient(90deg, var(--gray1) 25%, #EFE9E2 50%, var(--gray1) 75%); background-size: 200% 100%; animation: vrShim 1.2s linear infinite; }
        @keyframes vrShim { from { background-position: 200% 0; } to { background-position: -200% 0; } }
        .vr-sk-hero { padding: 44px 24px 36px; margin-bottom: 14px; }
        .vr-sk-ring { width: 168px; height: 168px; margin: 0 auto; border-radius: 50%; }
        .vr-sk-pill { width: 112px; height: 38px; margin: 24px auto 0; border-radius: 999px; }
        .vr-sk-card { height: 232px; margin-bottom: 14px; }
        .vr-sk-card2 { height: 168px; }

        /* Motion: the result reveals itself, cards follow */
        @keyframes vrUp { from { opacity: 0; transform: translateY(10px); } }
        @keyframes vrPop { from { opacity: 0; transform: scale(.7); } }
        @keyframes vrIn { from { opacity: 0; transform: translateY(16px); } }
        .vr-col > * { animation: vrIn .5s var(--ease) backwards; }
        .vr-col > :nth-child(2) { animation-delay: .12s; }
        .vr-col > :nth-child(3) { animation-delay: .2s; }
        .vr-col > :nth-child(4) { animation-delay: .28s; }

        @media (max-width: 640px) {
          .vr { padding: 24px 16px 64px; }
          .vr-center { padding-top: 40px; }
          .vr-hero { padding: 36px 18px 26px; border-radius: 22px; }
          .vr-card { padding: 18px 16px; border-radius: 20px; }
          .vr-card-head { margin-bottom: 16px; }
          .vr-card-ico { width: 40px; height: 40px; border-radius: 13px; }
          .vr-card-head h2 { font-size: 17px; }
          .vr-dim-label, .vr-dim-val { font-size: 15.5px; }
          .vr-item { padding: 12px 14px; }
          .vr-item p { font-size: 15px; }
          .vr-count { flex-wrap: wrap; gap: 10px; }
          .vr-count-note { flex: 1 1 100%; padding-left: 2px; }
          .vr-tile b { font-size: 32px; }
          .vr-ready { flex-wrap: wrap; padding: 16px; }
          .vr-ready .an-btn { width: 100%; }
          .vr-empty { padding: 30px 20px; border-radius: 22px; }
          .vr-sk-hero { border-radius: 22px; }
        }
`;

function BigScoreRing({ score }: { score: number }) {
  const size = 168;
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));

  return (
    <div className="vr-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="vr-ring-svg">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="vr-ring-track"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          stroke="url(#resultGrad)"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - clamped / 100)}
          className="vr-ring-bar"
          style={{ "--vr-circ": `${circ}px` } as React.CSSProperties}
        />
        <defs>
          <linearGradient id="resultGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FF6B4D" />
            <stop offset="100%" stopColor="#FFB347" />
          </linearGradient>
        </defs>
      </svg>
      <div className="vr-ring-num">
        <b>
          {clamped}
        </b>
        <span>out of 100</span>
      </div>
    </div>
  );
}

function Card({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="an-card vr-card">
      <div className="vr-card-head">
        <div className="vr-card-ico">
          <Icon className="vr-ico" />
        </div>
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  );
}

export default function VerificationResultPage() {
  const [loading, setLoading] = useState(true);
  const [score, setScore] = useState<ScoreData | null>(null);
  const [cooldown, setCooldown] = useState({ days: 0, hours: 0 });

  useEffect(() => {
    async function loadData() {
      try {
        const scoreData = await getVerificationScore();
        const cooldownData = await getVerificationCooldown();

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
      <div className="vr">
        <style>{PAGE_CSS}</style>
        <div className="vr-col">
          <div className="an-card vr-sk-hero">
            <div className="vr-sk vr-sk-ring" />
            <div className="vr-sk vr-sk-pill" />
          </div>
          <div className="an-card vr-sk-card" />
          <div className="an-card vr-sk-card2" />
        </div>
      </div>
    );
  }

  if (!score) {
    return (
      <div className="vr vr-center">
        <style>{PAGE_CSS}</style>
        <div className="an-card vr-empty">
          <div className="vr-empty-ico">
            <ShieldCheck size={26} strokeWidth={2.2} />
          </div>
          <p className="vr-empty-t">No verification score found</p>
          <p className="vr-empty-p">
            Complete a verification to see your score and breakdown here.
          </p>
          <a
            href="/verification"
            className="an-btn an-btn-primary"
          >
            Start verification
          </a>
        </div>
      </div>
    );
  }

  const dimensions = [
    { label: "Technical depth", value: score.dimensions.technical_depth },
    { label: "Code quality", value: score.dimensions.code_quality },
    { label: "Project complexity", value: score.dimensions.project_complexity },
    { label: "Communication", value: score.dimensions.communication },
  ];

  const suggestions = score.improvement_suggestions ?? [];
  const canVerifyNow = cooldown.days === 0 && cooldown.hours === 0;

  return (
    <div className="vr">
      <style>{PAGE_CSS}</style>
      <div className="vr-col">
        {/* Score hero */}
        <section className="an-card vr-hero">
          <div
            aria-hidden
            className="vr-glow"
          />
          <div className="vr-hero-in">
            <BigScoreRing score={score.overall_score} />
            <span className="vr-tier">
              <ShieldCheck size={17} strokeWidth={2.4} />
              {score.tier}
            </span>
            <p className="vr-caption">Your latest Antyl verification result</p>
          </div>
        </section>

        {/* Breakdown */}
        <Card icon={BarChart3} title="Score breakdown">
          <div className="vr-dims">
            {dimensions.map((item) => (
              <div key={item.label}>
                <div className="vr-dim-top">
                  <span className="vr-dim-label">{item.label}</span>
                  <span className="vr-dim-val">
                    {item.value}%
                  </span>
                </div>
                <div className="vr-track">
                  <div
                    className="vr-fill"
                    style={{
                      width: `${Math.max(0, Math.min(100, item.value))}%`,
                      background: barColor(item.value),
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Suggestions */}
        <Card icon={Lightbulb} title="Improvement suggestions">
          {suggestions.length === 0 ? (
            <p className="vr-muted">
              Nothing to improve right now. Keep your repositories active and re-verify when you
              can.
            </p>
          ) : (
            <ol className="vr-list">
              {suggestions.map((suggestion, index) => (
                <li
                  key={index}
                  className="vr-item"
                >
                  <span className="vr-num">
                    {index + 1}
                  </span>
                  <p>{suggestion}</p>
                </li>
              ))}
            </ol>
          )}
        </Card>

        {/* Next verification */}
        <Card icon={Clock} title="Next verification">
          {canVerifyNow ? (
            <div className="vr-ready">
              <p>
                You can verify again now.
              </p>
              <a
                href="/verification"
                className="an-btn an-btn-primary an-btn-sm"
              >
                Re-verify
              </a>
            </div>
          ) : (
            <div className="vr-count">
              <div className="vr-tile">
                <b>
                  {cooldown.days}
                </b>
                <span>
                  day{cooldown.days === 1 ? "" : "s"}
                </span>
              </div>
              <div className="vr-tile">
                <b>
                  {cooldown.hours}
                </b>
                <span>
                  hour{cooldown.hours === 1 ? "" : "s"}
                </span>
              </div>
              <p className="vr-count-note">
                until you can run another verification and update your score.
              </p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}