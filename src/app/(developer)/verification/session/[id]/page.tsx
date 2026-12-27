"use client";

import {
  useEffect,
  useState,
  useRef,
  useCallback,
} from "react";
import { useParams, useRouter } from "next/navigation";
import { Clock, ChevronLeft, ChevronRight, Send, AlertTriangle, EyeOff } from "lucide-react";

import {
  getVerificationSession,
  saveAnswer,
  completeVerification,
} from "@/services/verification.service";

interface Question {
  question_text: string;
  question_type: string;
  expected_answer_criteria: string;
  difficulty_level: string;
  options: string[];
}

interface SessionData {
  id: string;
  questions: Question[];
  answers: string[];
  time_remaining: number;
}

const DIFFICULTY_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  easy:   { label: "Easy",   color: "vs-dc-easy",   bg: "vs-db-easy"   },
  medium: { label: "Medium", color: "vs-dc-medium", bg: "vs-db-medium" },
  hard:   { label: "Hard",   color: "vs-dc-hard",   bg: "vs-db-hard"   },
};

// Number of tab-switches / minimizes allowed before the session auto-submits.
// 1st switch -> warning shown. 2nd switch -> immediate auto-submit.
const MAX_TAB_SWITCHES_BEFORE_SUBMIT = 2;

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

        /* ================= THIS PAGE: verification session ================= */
        .vs { min-height: 100vh; min-height: 100dvh; width: 100%; padding: 32px 18px 64px; background: var(--gray1); }
        .vs-col { width: 100%; max-width: 720px; margin: 0 auto; }
        .vs-center { display: flex; align-items: center; justify-content: center; padding: 24px; }
        .vs-wait { display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; }
        .vs-spin { width: 32px; height: 32px; border-radius: 50%; border: 3px solid var(--gray2); border-top-color: var(--ink); animation: vsSpin .7s linear infinite; }
        @keyframes vsSpin { to { transform: rotate(360deg); } }
        .vs-wait p { font-size: 15.5px; font-weight: 600; color: var(--gray4); }
        .vs-none { padding: 24px 28px; font-size: 16px; font-weight: 600; color: var(--gray4); }
        .vs-gone { width: 100%; max-width: 380px; padding: 32px 26px; text-align: center; }
        .vs-gone-ico { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; margin: 0 auto 16px; background: #FCEDEA; color: #C2412D; }
        .vs-gone-t { font-size: 18px; font-weight: 700; }
        .vs-gone-p { margin-top: 4px; font-size: 15px; color: var(--gray4); line-height: 1.5; }

        /* Top bar */
        .vs-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
        .vs-logo { font-size: 26px; font-weight: 800; letter-spacing: -.03em; line-height: 1.1;
          background: var(--grad-90); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
        .vs-timer { display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 16px; border-radius: 999px; background: #fff; box-shadow: var(--sh-0);
          font-size: 17px; font-weight: 800; letter-spacing: -.01em; color: var(--ink); font-variant-numeric: tabular-nums; transition: background .3s, color .3s, box-shadow .3s; }
        .vs-timer svg { flex-shrink: 0; color: var(--gray4); transition: color .3s; }
        .vs-timer.danger { background: #FCEDEA; color: #C2412D; box-shadow: inset 0 0 0 1.5px rgba(194,65,45,.25); }
        .vs-timer.danger svg { color: #C2412D; }
        .vs-tick { animation: vsTick 1s ease-in-out infinite; }
        @keyframes vsTick { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }

        .vs-notice { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 22px; font-size: 14px; font-weight: 500; color: var(--gray4); line-height: 1.45; }
        .vs-notice svg { flex-shrink: 0; margin-top: 2px; }

        /* Progress */
        .vs-prog { margin-bottom: 18px; }
        .vs-prog-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
        .vs-eyebrow { font-size: 13px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--gray4); }
        .vs-count { font-size: 14px; font-weight: 600; color: var(--gray4); font-variant-numeric: tabular-nums; }
        .vs-track { width: 100%; height: 8px; border-radius: 999px; background: var(--gray2); overflow: hidden; }
        .vs-fill { height: 100%; border-radius: 999px; transition: width .5s var(--ease); }
        .vs-dots { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 14px; }
        .vs-dot { width: 34px; height: 34px; border: 0; border-radius: 50%; display: grid; place-items: center; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-family: var(--font); font-size: 14px; font-weight: 700; color: var(--gray4); font-variant-numeric: tabular-nums; cursor: pointer;
          transition: background .2s, color .2s, box-shadow .2s, transform .2s var(--ease); }
        .vs-dot:hover { box-shadow: inset 0 0 0 1.5px var(--gray3); color: var(--ink); }
        .vs-dot.done { background: #E7F8F0; color: #047857; box-shadow: none; }
        .vs-dot.now { background: var(--ink); color: #fff; box-shadow: none; transform: scale(1.08); }

        /* Question */
        .vs-q { padding: 26px 28px; margin-bottom: 12px; animation: vsSlide .4s var(--ease) backwards; }
        @keyframes vsSlide { from { opacity: 0; transform: translateX(18px); } }
        .vs-tags { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
        .vs-tag { display: inline-flex; align-items: center; height: 26px; padding: 0 10px; border-radius: 8px; font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
        .vs-tag-type { background: var(--gray1); color: var(--gray4); }
        .vs-db-easy { background: #E7F8F0; } .vs-dc-easy { color: #047857; }
        .vs-db-medium { background: #FFF1DC; } .vs-dc-medium { color: #B45309; }
        .vs-db-hard { background: #FCEDEA; } .vs-dc-hard { color: #C2412D; }
        .vs-q-text { font-size: 20px; font-weight: 600; letter-spacing: -.01em; line-height: 1.5; color: var(--ink); }

        /* Options */
        .vs-opts { padding: 8px; margin-bottom: 18px; animation: vsSlide .4s .06s var(--ease) backwards; }
        .vs-opt { width: 100%; display: flex; align-items: center; gap: 14px; min-height: 60px; padding: 14px 16px; border: 0; border-radius: 18px; background: none; text-align: left;
          font-family: var(--font); color: var(--ink); cursor: pointer; transition: background .15s, box-shadow .2s; }
        .vs-opt + .vs-opt { margin-top: 4px; }
        .vs-opt:hover { background: var(--gray1); }
        .vs-opt.on { background: #fff; box-shadow: inset 0 0 0 2px var(--ink); }
        .vs-letter { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-size: 14px; font-weight: 800; color: var(--gray4); transition: background .2s, color .2s, box-shadow .2s; }
        .vs-opt.on .vs-letter { background: var(--ink); color: #fff; box-shadow: none; }
        .vs-opt-text { font-size: 16px; font-weight: 500; line-height: 1.5; }
        .vs-opt.on .vs-opt-text { font-weight: 700; }
        .vs-save-row { display: flex; justify-content: flex-end; padding: 8px 12px 6px; }
        .vs-save { font-size: 13.5px; font-weight: 600; color: var(--gray4); transition: color .3s; }
        .vs-save.flash { color: #047857; }

        /* Navigation */
        .vs-nav { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .vs-prev:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; }
        .vs-next:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; }
        .vs-nav .an-btn svg { flex-shrink: 0; }
        .vs-danger { margin-top: 18px; padding: 12px 16px; border-radius: 16px; background: #FCEDEA; text-align: center; font-size: 14.5px; font-weight: 600; color: #C2412D; line-height: 1.45; }

        /* Tab-switch warning: bottom sheet on phones, centred on laptop */
        .vs-modal { position: fixed; inset: 0; z-index: 200; display: flex; align-items: flex-end; justify-content: center; padding: 0 12px calc(12px + env(safe-area-inset-bottom)); }
        .vs-scrim { position: absolute; inset: 0; background: rgba(17,17,26,.45); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: vsFade .2s ease; }
        .vs-sheet { position: relative; width: 100%; max-width: 400px; padding: 26px 24px 24px; border-radius: 28px; background: #fff; box-shadow: var(--sh-2); text-align: center;
          animation: vsSheet .32s var(--ease); }
        .vs-sheet-ico { width: 52px; height: 52px; border-radius: 17px; display: grid; place-items: center; margin: 0 auto 16px; background: #FCEDEA; color: #C2412D; }
        .vs-sheet h3 { font-size: 21px; font-weight: 700; letter-spacing: -.02em; }
        .vs-sheet p { margin: 8px 0 22px; font-size: 15.5px; color: var(--gray4); line-height: 1.55; }
        .vs-sheet p span { font-weight: 700; color: #C2412D; }
        .vs-sheet .an-btn { width: 100%; }
        @keyframes vsSheet { from { opacity: 0; transform: translateY(24px); } }
        @keyframes vsFade { from { opacity: 0; } }
        @media (min-width: 640px) { .vs-modal { align-items: center; padding: 24px; } }

        @media (max-width: 640px) {
          .vs { padding: calc(20px + env(safe-area-inset-top)) 16px calc(32px + env(safe-area-inset-bottom)); }
          .vs-logo { font-size: 24px; }
          .vs-timer { height: 42px; padding: 0 14px; font-size: 16px; }
          .vs-notice { font-size: 13.5px; margin-bottom: 18px; }
          .vs-dot { width: 32px; height: 32px; font-size: 13.5px; }
          .vs-q { padding: 20px 18px; border-radius: 20px; }
          .vs-q-text { font-size: 18px; }
          .vs-opts { padding: 6px; border-radius: 20px; }
          .vs-opt { gap: 12px; min-height: 56px; padding: 12px; border-radius: 16px; }
          .vs-letter { width: 30px; height: 30px; font-size: 13.5px; }
          .vs-opt-text { font-size: 15.5px; }
          .vs-nav .an-btn { flex: 1; padding: 0 16px; }
        }
        @media (max-width: 380px) {
          .vs-q-text { font-size: 17px; }
          .vs-nav { flex-direction: column-reverse; align-items: stretch; gap: 10px; }
          .vs-nav .an-btn { flex: none; width: 100%; }
        }
`;

function TabSwitchWarningModal({
  open,
  onDismiss,
}: {
  open: boolean;
  onDismiss: () => void;
}) {
  if (!open) return null;

  return (
    <div className="vs-modal">
      <div className="vs-scrim" />
      <div className="vs-sheet">
        <div className="vs-sheet-ico">
          <AlertTriangle size={24} strokeWidth={2.2} />
        </div>
        <h3>
          You left the verification tab
        </h3>
        <p>
          This is your one warning. If you switch tabs or minimize the
          window again, your verification will be{" "}
          <span>
            submitted immediately
          </span>{" "}
          with your current answers.
        </p>
        <button
          type="button"
          onClick={onDismiss}
          className="an-btn an-btn-primary"
        >
          I understand, continue
        </button>
      </div>
    </div>
  );
}

export default function VerificationSessionPage() {
  const params   = useParams();
  const router   = useRouter();
  const sessionId = params.id as string;

  const [loading,          setLoading]          = useState(true);
  const [submitting,       setSubmitting]        = useState(false);
  const [session,          setSession]           = useState<SessionData | null>(null);
  const [currentQuestion,  setCurrentQuestion]   = useState(0);
  const [answers,          setAnswers]           = useState<string[]>([]);
  const [timeRemaining, setTimeRemaining] = useState(300); // 5 minutes
  const [answerTimes,      setAnswerTimes]       = useState<number[]>([]);
  const [autoSaveFlash,    setAutoSaveFlash]     = useState(false);

  const [showTabWarning,   setShowTabWarning]    = useState(false);
  const [autoSubmitReason, setAutoSubmitReason]  = useState<"timeout" | "tab_switch" | null>(null);

  const questionStartTimeRef  = useRef(0);
  const hasAutoSubmittedRef   = useRef(false);
  const tabSwitchCountRef     = useRef(0);
  const textareaRef           = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { questionStartTimeRef.current = Date.now(); }, []);

  useEffect(() => {
    let mounted = true;
    async function loadSession() {
      try {
        const data = await getVerificationSession(sessionId);
        if (mounted) {
          setSession(data);
          setAnswers(data.answers || []);
          setTimeRemaining(data.time_remaining || 300);
        }
      } catch (error) {
        console.error(error);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    if (sessionId) loadSession();
    return () => { mounted = false; };
  }, [sessionId]);

  // Focus textarea whenever question changes
  useEffect(() => {
    textareaRef.current?.focus();
  }, [currentQuestion]);

  const handleSubmit = useCallback(async () => {
    if (submitting) return;
    try {
      setSubmitting(true);
      const finalTimes = [...answerTimes];
      finalTimes[currentQuestion] = Math.floor(
        (Date.now() - questionStartTimeRef.current) / 1000
      );
      for (let i = 0; i < answers.length; i++) {
        if (answers[i]?.trim()) {
          await saveAnswer(sessionId, i, answers[i], finalTimes[i] || 0);
        }
      }
      await completeVerification(sessionId);
      router.push("/verification/result");
    } catch (error) {
      console.error(error);
      alert("Failed to submit verification.");
    } finally {
      setSubmitting(false);
    }
  }, [answers, answerTimes, currentQuestion, sessionId, submitting, router]);

  // Countdown
  useEffect(() => {
    if (timeRemaining <= 0) return;
    const interval = setInterval(() => setTimeRemaining((p) => p - 1), 1000);
    return () => clearInterval(interval);
  }, [timeRemaining]);

  // Auto-submit on timeout
  useEffect(() => {
    if (timeRemaining !== 0 || hasAutoSubmittedRef.current) return;
    hasAutoSubmittedRef.current = true;
    setAutoSubmitReason("timeout");
    const t = setTimeout(() => void handleSubmit(), 0);
    return () => clearTimeout(t);
  }, [timeRemaining, handleSubmit]);

  // Tab-switch / minimize detection.
  // Uses the Page Visibility API — fires when the tab is backgrounded,
  // minimized, or the OS switches away from the browser entirely.
  useEffect(() => {
    if (loading || !session) return;

    function handleVisibilityChange() {
      if (!document.hidden) return; // only care about leaving, not returning
      if (hasAutoSubmittedRef.current) return;

      tabSwitchCountRef.current += 1;

      if (tabSwitchCountRef.current >= MAX_TAB_SWITCHES_BEFORE_SUBMIT) {
        hasAutoSubmittedRef.current = true;
        setAutoSubmitReason("tab_switch");
        void handleSubmit();
      } else {
        setShowTabWarning(true);
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [loading, session, handleSubmit]);

  // Auto-save every 10s
  useEffect(() => {
    if (!sessionId) return;
    const interval = setInterval(() => {
      const answer = answers[currentQuestion];
      if (!answer?.trim()) return;
      saveAnswer(
        sessionId,
        currentQuestion,
        answer,
        Math.floor((Date.now() - questionStartTimeRef.current) / 1000)
      )
        .then(() => {
          setAutoSaveFlash(true);
          setTimeout(() => setAutoSaveFlash(false), 2000);
        })
        .catch(console.error);
    }, 10000);
    return () => clearInterval(interval);
  }, [answers, currentQuestion, sessionId]);

  const goToNext = () => {
    const elapsed = Math.floor((Date.now() - questionStartTimeRef.current) / 1000);
    setAnswerTimes((prev) => {
      const copy = [...prev];
      copy[currentQuestion] = elapsed;
      return copy;
    });
    questionStartTimeRef.current = Date.now();
    setCurrentQuestion((p) => p + 1);
  };

  // ── Loading / error states ────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="vs vs-center">
        <style>{PAGE_CSS}</style>
        <div className="vs-wait">
          <div className="vs-spin" />
          <p>Loading session…</p>
        </div>
      </div>
    );
  }

  if (!session || !session.questions?.length) {
    return (
      <div className="vs vs-center">
        <style>{PAGE_CSS}</style>
        <p className="an-card vs-none">Session not found.</p>
      </div>
    );
  }

  if (submitting && autoSubmitReason === "tab_switch") {
    return (
      <div className="vs vs-center">
        <style>{PAGE_CSS}</style>
        <div className="an-card vs-gone">
          <div className="vs-gone-ico">
            <EyeOff size={26} strokeWidth={2.2} />
          </div>
          <p className="vs-gone-t">
            Submitting - you left the tab again
          </p>
          <p className="vs-gone-p">
            Your answers so far are being submitted automatically.
          </p>
        </div>
      </div>
    );
  }

  // ── Derived values ────────────────────────────────────────────────────────

  const question       = session.questions[currentQuestion];
  const currentAnswer  = answers[currentQuestion] || "";
  const totalQuestions = session.questions.length;
  const isLast         = currentQuestion === totalQuestions - 1;
  const isTimeDanger   = timeRemaining < 60;
  const minutes        = Math.floor(timeRemaining / 60);
  const seconds        = timeRemaining % 60;
  const formattedTime  = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  const difficulty     = DIFFICULTY_CONFIG[question.difficulty_level?.toLowerCase()] ?? DIFFICULTY_CONFIG.medium;
  const answeredCount  = answers.filter((a) => a?.trim()).length;

  return (
    <div className="vs">
      <style>{PAGE_CSS}</style>
      <TabSwitchWarningModal
        open={showTabWarning}
        onDismiss={() => setShowTabWarning(false)}
      />

      <div className="vs-col">

        {/* ── Top bar ── */}
        <div className="vs-top">
          <h1 className="vs-logo">
            Antyl
          </h1>

          {/* Timer */}
          <div
            className={`vs-timer ${
              isTimeDanger
                ? "danger"
                : ""
            }`}
          >
            <Clock size={18} strokeWidth={2.4} className={isTimeDanger ? "vs-tick" : ""} />
            {formattedTime}
          </div>
        </div>

        {/* ── Tab-switch notice ── */}
        <div className="vs-notice">
          <EyeOff size={16} strokeWidth={2.2} />
          <span>
            Switching tabs or minimizing this window is monitored - a second
            switch auto-submits your answers.
          </span>
        </div>

        {/* ── Progress bar + meta ── */}
        <div className="vs-prog">
          <div className="vs-prog-top">
            <span className="vs-eyebrow">
              Question {currentQuestion + 1} of {totalQuestions}
            </span>
            <span className="vs-count">
              {answeredCount}/{totalQuestions} answered
            </span>
          </div>

          <div className="vs-track">
            <div
              className="vs-fill"
              style={{
                width: `${((currentQuestion + 1) / totalQuestions) * 100}%`,
                background: "linear-gradient(90deg, #FF6B4D, #FFB347)",
              }}
            />
          </div>

          {/* Question dot nav */}
          <div className="vs-dots">
            {session.questions.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setCurrentQuestion(i)}
                className={`vs-dot ${
                  i === currentQuestion
                    ? "now"
                    : answers[i]?.trim()
                    ? "done"
                    : ""
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>

        {/* ── Question card ── */}
        <div key={`q-${currentQuestion}`} className="an-card vs-q">
          <div className="vs-tags">
            <span
              className={`vs-tag ${difficulty.bg} ${difficulty.color}`}
            >
              {difficulty.label}
            </span>
            {question.question_type && (
              <span className="vs-tag vs-tag-type">
                {question.question_type.replace(/_/g, " ")}
              </span>
            )}
          </div>

          <p className="vs-q-text">
            {question.question_text}
          </p>
        </div>

        {/* ── Answer options ── */}
        <div key={`o-${currentQuestion}`} className="an-card vs-opts">
          {question.options.map((option, idx) => {
            const isSelected = currentAnswer === option;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  const copy = [...answers];
                  copy[currentQuestion] = option;
                  setAnswers(copy);
                }}
                className={`vs-opt ${
                  isSelected ? "on" : ""
                }`}
              >
                <span className="vs-letter">
                  {String.fromCharCode(65 + idx)}
                </span>
                <span className="vs-opt-text">{option}</span>
              </button>
            );
          })}

          <div className="vs-save-row">
            <span className={`vs-save ${autoSaveFlash ? "flash" : ""}`}>
              {autoSaveFlash ? "✓ Auto-saved" : "Auto-saves every 10s"}
            </span>
          </div>
        </div>

        {/* ── Navigation ── */}
        <div className="vs-nav">
          <button
            type="button"
            disabled={currentQuestion === 0}
            onClick={() => setCurrentQuestion((p) => p - 1)}
            className="an-btn an-btn-outline vs-prev"
          >
            <ChevronLeft size={18} strokeWidth={2.4} />
            Previous
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="an-btn an-btn-primary vs-next"
            >
              <Send size={17} strokeWidth={2.2} />
              {submitting ? "Submitting…" : "Submit verification"}
            </button>
          ) : (
            <button
              type="button"
              onClick={goToNext}
              className="an-btn an-btn-primary vs-next"
            >
              Next
              <ChevronRight size={18} strokeWidth={2.4} />
            </button>
          )}
        </div>

        {isTimeDanger && (
          <p className="vs-danger">
            ⚠ Less than 1 minute remaining - your answers will auto-submit when time runs out.
          </p>
        )}
      </div>
    </div>
  );
}