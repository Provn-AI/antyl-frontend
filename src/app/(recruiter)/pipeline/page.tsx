"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getMatches, updatePipelineStage, scheduleInterview } from "@/services/match.service";
import InterviewScheduleModal from "@/components/InterviewScheduleModal";
import {
  UserCheck, Phone, CalendarDays, BadgeDollarSign,
  PartyPopper, XCircle, ChevronRight, ChevronLeft, Briefcase,
  AlertTriangle, Pencil,
} from "lucide-react";

import ConfettiBurst from "@/components/ConfettiBurst";




const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface Match {
  match_id: string;
  name: string;
  trust_score: number;
  job_title: string;
  job_id: string;
  pipeline_stage: string;
  interview_scheduled_at: string | null;
  meeting_link: string | null;
}

interface JobOption {
  id: string;
  title: string;
}

// Drives the interview modal: "schedule" is the original flow (moving a
// match into the Interview stage for the first time, which also changes
// pipeline_stage). "edit" reopens the modal pre-filled for a match that's
// already in the Interview stage, and only updates the date/time/link —
// it never touches pipeline_stage.
interface InterviewModalState {
  match: Match;
  mode: "schedule" | "edit";
}

const STAGES: {
  key: string;
  label: string;
  Icon: React.ElementType;
  color: string;
  bg: string;
  border: string;
}[] = [
  { key: "matched",     label: "Matched",   Icon: UserCheck,       color: "pl-c-matched",   bg: "pl-b-matched",   border: "pl-d-matched"   },
  { key: "contacted",   label: "Contacted", Icon: Phone,           color: "pl-c-contacted", bg: "pl-b-contacted", border: "pl-d-contacted" },
  { key: "interviewing",label: "Interview", Icon: CalendarDays,    color: "pl-c-interview", bg: "pl-b-interview", border: "pl-d-interview" },
  { key: "offered",     label: "Offered",   Icon: BadgeDollarSign, color: "pl-c-offered",   bg: "pl-b-offered",   border: "pl-d-offered"   },
  { key: "hired",       label: "Hired",     Icon: PartyPopper,     color: "pl-c-hired",     bg: "pl-b-hired",     border: "pl-d-hired"     },
  { key: "rejected",    label: "Rejected",  Icon: XCircle,         color: "pl-c-rejected",  bg: "pl-b-rejected",  border: "pl-d-rejected"  },
];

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

        /* ================= THIS PAGE: recruiter pipeline ================= */
        /* One font for every bit of this page, even if a global stylesheet sets another */
        .pl, .pl * { font-family: var(--font); }

        .pl { min-height: 100vh; min-height: 100dvh; width: 100%; padding: 40px 24px 64px; background: var(--gray1); }
        .pl-wrap { width: 100%; max-width: 1200px; margin: 0 auto; container-type: inline-size; }

        /* Stage colours */
        .pl-c-matched { color: #2563EB; }   .pl-b-matched { background: #EAF2FF; }   .pl-d-matched { border-color: #D3E3FD; }
        .pl-c-contacted { color: #4A4540; } .pl-b-contacted { background: #F1EEE9; } .pl-d-contacted { border-color: #E3DED7; }
        .pl-c-interview { color: #6D28D9; } .pl-b-interview { background: #F1ECFE; } .pl-d-interview { border-color: #E2D8FB; }
        .pl-c-offered { color: #B45309; }   .pl-b-offered { background: #FFF1DC; }   .pl-d-offered { border-color: #FCE1B5; }
        .pl-c-hired { color: #047857; }     .pl-b-hired { background: #E7F8F0; }     .pl-d-hired { border-color: #C7EEDC; }
        .pl-c-rejected { color: #C2412D; }  .pl-b-rejected { background: #FCEDEA; }  .pl-d-rejected { border-color: #F6D3CC; }

        /* Header */
        .pl-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 26px; animation: plIn .45s var(--ease) backwards; }
        .pl-title { font-size: 32px; font-weight: 700; letter-spacing: -.035em; line-height: 1.15; }
        .pl-sub { margin-top: 4px; font-size: 16.5px; color: var(--gray4); }
        .pl-filter { position: relative; display: flex; align-items: center; flex-shrink: 0; min-width: 240px; max-width: 100%; }
        .pl-filter > svg { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: var(--gray4); pointer-events: none; }
        .pl-select { width: 100%; height: 48px; padding: 0 42px 0 42px; border: 0; border-radius: 999px; background: #fff; box-shadow: var(--sh-0);
          font-size: 15.5px; font-weight: 600; color: var(--ink); outline: none; cursor: pointer; text-overflow: ellipsis; -webkit-appearance: none; appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236B6560' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
          background-repeat: no-repeat; background-position: right 16px center; transition: box-shadow .2s; }
        .pl-select:focus { box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }

        /* Desktop board */
        .pl-board { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 12px; align-items: start; }
        .pl-col { display: flex; flex-direction: column; gap: 10px; min-width: 0; animation: plIn .45s var(--ease) backwards; }
        .pl-col:nth-child(2) { animation-delay: .04s; }
        .pl-col:nth-child(3) { animation-delay: .08s; }
        .pl-col:nth-child(4) { animation-delay: .12s; }
        .pl-col:nth-child(5) { animation-delay: .16s; }
        .pl-col:nth-child(6) { animation-delay: .2s; }
        .pl-col-head { display: flex; align-items: center; gap: 7px; height: 42px; padding: 0 12px; border: 1.5px solid; border-radius: 16px; }
        .pl-col-ico { display: inline-flex; flex-shrink: 0; }
        .pl-col-label { flex: 1; min-width: 0; font-size: 14px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .pl-col-count { font-size: 13.5px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .pl-cards { display: flex; flex-direction: column; gap: 10px; min-height: 120px; }
        .pl-empty { flex: 1; display: flex; align-items: center; justify-content: center; min-height: 120px; padding: 20px 12px; border: 1.5px dashed; border-radius: 18px;
          background: rgba(255,255,255,.7); transition: background .2s, transform .2s var(--ease), box-shadow .2s; }
        .pl-empty:hover { background: #fff; box-shadow: var(--sh-0); transform: translateY(-2px); }
        .pl-empty-t { font-size: 13px; font-weight: 700; }
        .pl-empty-lg { min-height: 220px; }
        .pl-empty-lg .pl-empty-t { font-size: 15.5px; }

        /* Candidate card */
        .pl-card { position: relative; overflow: hidden; padding: 12px; border-radius: 18px; background: #fff; box-shadow: var(--sh-1); animation: plCard .4s var(--ease) backwards; }
        .pl-card.is-comfy { padding: 16px; border-radius: 22px; }
        .pl-confetti { position: absolute; inset: 0; z-index: 20; pointer-events: none; }
        .pl-card-head { display: flex; align-items: center; gap: 9px; margin-bottom: 2px; }
        .pl-av { width: 32px; height: 32px; border-radius: 11px; display: grid; place-items: center; flex-shrink: 0; background: #FFEFE6; color: #C9441F; font-size: 11.5px; font-weight: 800; }
        .pl-card.is-comfy .pl-av { width: 44px; height: 44px; border-radius: 14px; font-size: 14px; }
        .pl-card-id { min-width: 0; flex: 1; }
        .pl-name { font-size: 14px; font-weight: 700; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .pl-job { font-size: 12.5px; color: var(--gray4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .pl-card.is-comfy .pl-name { font-size: 16.5px; }
        .pl-card.is-comfy .pl-job { font-size: 14px; }

        .pl-score { display: flex; align-items: center; gap: 8px; margin-top: 10px; }
        .pl-score-track { flex: 1; height: 6px; border-radius: 999px; background: var(--gray1); box-shadow: inset 0 0 0 1px var(--gray2); overflow: hidden; }
        .pl-score-fill { height: 100%; border-radius: 999px; transform-origin: left center; animation: plBar .9s var(--ease) .15s backwards; }
        .pl-score-num { font-size: 12.5px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .pl-card.is-comfy .pl-score-track { height: 7px; }
        .pl-card.is-comfy .pl-score-num { font-size: 14px; }

        .pl-iv { display: flex; flex-direction: column; gap: 6px; margin-top: 10px; }
        .pl-iv-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
        .pl-iv-date { display: inline-flex; align-items: center; gap: 5px; min-width: 0; min-height: 28px; padding: 5px 10px; border-radius: 12px; background: #F1ECFE; color: #6D28D9;
          font-size: 12.5px; font-weight: 700; line-height: 1.25; }
        .pl-iv-date svg { flex-shrink: 0; }
        .pl-iv-edit { width: 28px; height: 28px; border: 0; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; background: #F1ECFE; color: #6D28D9; cursor: pointer; transition: background .2s; }
        .pl-iv-edit:hover { background: #E4DAFC; }
        .pl-iv-link { width: fit-content; font-size: 13px; font-weight: 700; color: #2563EB; text-decoration: none; }
        .pl-iv-link:hover { text-decoration: underline; }
        .pl-card.is-comfy .pl-iv-date { min-height: 32px; padding: 6px 12px; border-radius: 999px; font-size: 14px; white-space: nowrap; }
        .pl-card.is-comfy .pl-iv-edit { width: 32px; height: 32px; }
        .pl-card.is-comfy .pl-iv-link { font-size: 14.5px; }

        .pl-act { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 6px; height: 36px; margin-top: 6px; padding: 0 12px; border: 0; border-radius: 12px;
          font-size: 13px; font-weight: 700; text-align: left; cursor: pointer; transition: filter .2s, background .2s, transform .15s var(--ease); }
        .pl-act span { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .pl-act svg { flex-shrink: 0; }
        .pl-act:active:not(:disabled) { transform: scale(.98); }
        .pl-fwd { margin-top: 12px; }
        .pl-fwd:hover:not(:disabled) { filter: brightness(.96); }
        .pl-back { justify-content: flex-start; gap: 8px; background: #F1EEE9; color: var(--ink); }
        .pl-rej { background: #FCEDEA; color: #C2412D; }
        .pl-rej:hover { background: #F9DCD6; }
        .pl-act:disabled { background: var(--gray2); color: var(--gray4); filter: none; cursor: not-allowed; }
        .pl-card.is-comfy .pl-act { height: 46px; padding: 0 16px; border-radius: 14px; font-size: 15px; margin-top: 8px; }
        .pl-card.is-comfy .pl-fwd { margin-top: 14px; }
        .pl-spin { width: 13px; height: 13px; border-radius: 50%; border: 2px solid currentColor; border-top-color: transparent; flex-shrink: 0; animation: plSpin .7s linear infinite; }

        /* Phones and tablets: one stage at a time */
        .pl-mob { display: none; }
        .pl-tabs { display: flex; align-items: center; gap: 8px; overflow-x: auto; scrollbar-width: none; margin: 0 -24px 14px; padding: 2px 24px 4px; }
        .pl-tabs::-webkit-scrollbar { display: none; }
        .pl-tab { display: inline-flex; align-items: center; gap: 7px; height: 40px; padding: 0 14px; border: 0; border-radius: 999px; flex-shrink: 0; white-space: nowrap;
          background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2); font-size: 14.5px; font-weight: 600; color: var(--gray4); cursor: pointer; transition: background .2s, color .2s, box-shadow .2s; }
        .pl-tab svg { flex-shrink: 0; }
        .pl-tab-n { min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; display: grid; place-items: center; background: var(--gray1); color: var(--ink);
          font-size: 12px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .pl-tab.on { background: var(--ink); color: #fff; box-shadow: none; }
        .pl-tab.on .pl-tab-n { background: rgba(255,255,255,.18); color: #fff; }
        .pl-pager { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }
        .pl-nav { width: 46px; height: 46px; border: 0; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; background: #fff; box-shadow: var(--sh-0); color: var(--ink);
          cursor: pointer; transition: box-shadow .2s, transform .15s var(--ease), opacity .2s; }
        .pl-nav:hover:not(:disabled) { box-shadow: inset 0 0 0 1.5px var(--ink); }
        .pl-nav:active:not(:disabled) { transform: scale(.94); }
        .pl-nav:disabled { opacity: .35; pointer-events: none; }
        .pl-stage { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: center; gap: 8px; height: 50px; padding: 0 14px; border: 1.5px solid; border-radius: 18px; }
        .pl-stage-ico { width: 18px; height: 18px; flex-shrink: 0; }
        .pl-stage-label { font-size: 16px; font-weight: 700; white-space: nowrap; }
        .pl-stage-count { font-size: 14.5px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .pl-list { display: flex; flex-direction: column; gap: 12px; min-height: 220px; }

        /* Reject confirmation */
        .pl-modal { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; padding: 24px; background: rgba(17,17,26,.42);
          -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: plFade .2s ease; }
        .pl-sheet { width: 100%; max-width: 400px; padding: 24px; border-radius: 28px; background: #fff; box-shadow: var(--sh-2); animation: plSheet .32s var(--ease); }
        .pl-sheet-top { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
        .pl-sheet-ico { width: 46px; height: 46px; border-radius: 15px; display: grid; place-items: center; flex-shrink: 0; background: #FCEDEA; color: #C2412D; }
        .pl-sheet-title { font-size: 20px; font-weight: 700; letter-spacing: -.02em; }
        .pl-sheet-desc { margin-bottom: 22px; font-size: 15.5px; color: var(--gray4); line-height: 1.55; }
        .pl-sheet-desc span { font-weight: 700; color: var(--ink); }
        .pl-sheet-act { display: flex; gap: 10px; }
        .pl-sheet-act .an-btn { flex: 1; min-width: 0; height: 50px; padding: 0 16px; }
        .pl-btn-danger { background: #C2412D; color: #fff; box-shadow: 0 10px 22px -12px rgba(194,65,45,.8); }
        .pl-btn-danger:hover { background: #A9361F; }
        .pl-sheet-act .an-btn:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; }
        .pl-spin-w { width: 18px; height: 18px; border-radius: 50%; border: 2.5px solid rgba(255,255,255,.45); border-top-color: #fff; animation: plSpin .7s linear infinite; }

        /* Loading */
        .pl-loading { display: grid; place-items: center; }
        .pl-loading-in { display: flex; flex-direction: column; align-items: center; gap: 14px; }
        .pl-loader { width: 34px; height: 34px; border-radius: 50%; border: 3px solid var(--gray2); border-top-color: var(--ink); animation: plSpin .8s linear infinite; }
        .pl-loading-in p { font-size: 15.5px; font-weight: 500; color: var(--gray4); }

        @keyframes plIn { from { opacity: 0; transform: translateY(12px); } }
        @keyframes plCard { from { opacity: 0; transform: translateY(10px) scale(.97); } }
        @keyframes plBar { from { transform: scaleX(0); } }
        @keyframes plSpin { to { transform: rotate(360deg); } }
        @keyframes plSheet { from { opacity: 0; transform: translateY(24px) scale(.98); } }
        @keyframes plFade { from { opacity: 0; } }

        /* Six columns only when there is room for them (this follows the space the page
           actually gets, so a side menu in the layout is taken into account) */
        @container (max-width: 1119px) {
          .pl-board { display: none; }
          .pl-mob { display: block; animation: plIn .45s var(--ease) .06s backwards; }
        }
        @container (min-width: 640px) and (max-width: 1119px) {
          .pl-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; }
          .pl-list > .pl-empty { grid-column: 1 / -1; }
        }
        @media (max-width: 640px) {
          .pl { padding: calc(24px + env(safe-area-inset-top)) 16px calc(40px + env(safe-area-inset-bottom)); }
          .pl-head { flex-direction: column; align-items: stretch; gap: 14px; margin-bottom: 18px; }
          .pl-title { font-size: 28px; }
          .pl-sub { font-size: 15.5px; }
          .pl-filter { min-width: 0; width: 100%; }
          .pl-tabs { margin: 0 -16px 12px; padding: 2px 16px 4px; }
          .pl-modal { align-items: flex-end; padding: 0 12px calc(12px + env(safe-area-inset-bottom)); }
          .pl-sheet { padding: 22px 20px 20px; border-radius: 26px; }
        }
        @media (max-width: 380px) {
          .pl-title { font-size: 26px; }
          .pl-nav { width: 42px; height: 42px; }
          .pl-stage { gap: 6px; padding: 0 10px; }
          .pl-stage-label { font-size: 15px; }
          .pl-card.is-comfy { padding: 14px; }
        }
`;

function getInitials(name: string) {
  return name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
}

function ScoreBar({ score }: { score: number }) {
  const color =
    score >= 80 ? "#10b981" :
    score >= 60 ? "#FF6B4D" :
    score >= 40 ? "#f59e0b" : "#E0533D";
  return (
    <div className="pl-score">
      <div className="pl-score-track">
        <div className="pl-score-fill" style={{ width: `${score}%`, background: color }} />
      </div>
      <span className="pl-score-num" style={{ color }}>{score}</span>
    </div>
  );
}

/** Small centered confirmation modal for destructive actions like rejecting a candidate. */
function ConfirmRejectModal({
  candidateName,
  onConfirm,
  onCancel,
}: {
  candidateName: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onConfirm();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pl-modal">
      <div className="pl-sheet">
        <div className="pl-sheet-top">
          <div className="pl-sheet-ico">
            <AlertTriangle size={21} strokeWidth={2.2} />
          </div>
          <h3 className="pl-sheet-title">Reject candidate?</h3>
        </div>

        <p className="pl-sheet-desc">
          Are you sure you want to reject <span>{candidateName}</span>?
          This will move them to the Rejected stage.
        </p>

        <div className="pl-sheet-act">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="an-btn an-btn-outline"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className="an-btn pl-btn-danger"
          >
            {submitting ? (
              <div className="pl-spin-w" />
            ) : (
              "Reject"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function StageCard({
  match,
  stages,
  onMove,
  onRejectRequest,
  onEditInterviewRequest,
  celebrating,
  size = "compact",
}: {
  match: Match;
  stages: typeof STAGES;
  onMove: (matchId: string, newStage: string) => Promise<void>;
  onRejectRequest: (match: Match) => void;
  onEditInterviewRequest: (match: Match) => void;
  celebrating?: boolean;
  size?: "compact" | "comfortable";
}) {
  const [movingForward, setMovingForward] = useState(false);
  const [movingBack,    setMovingBack]    = useState(false);
  const currentIdx = stages.findIndex((s) => s.key === match.pipeline_stage);
  const nextStage = stages[currentIdx + 1];
  const prevStage = stages[currentIdx - 1];
  const isRejected = match.pipeline_stage === "rejected";
  const comfy = size === "comfortable";

  const handleMoveForward = async () => {
    if (!nextStage || movingForward) return;
    setMovingForward(true);
    try { await onMove(match.match_id, nextStage.key); }
    finally { setMovingForward(false); }
  };

  const handleMoveBack = async () => {
    if (!prevStage || movingBack) return;
    setMovingBack(true);
    try { await onMove(match.match_id, prevStage.key); }
    finally { setMovingBack(false); }
  };

  return (
    <div className={`pl-card${comfy ? " is-comfy" : ""}`}>
      {celebrating && (
        <div className="pl-confetti">
          <ConfettiBurst />
        </div>
      )}
      {/* Header */}
      <div className="pl-card-head">
        <div className="pl-av">
          <span>{getInitials(match.name)}</span>
        </div>
        <div className="pl-card-id">
          <p className="pl-name">{match.name}</p>
          <p className="pl-job">{match.job_title}</p>
        </div>
      </div>

      <ScoreBar score={match.trust_score} />

      {/* Scheduled interview time + meeting link, if this match is in the Interview stage */}
      {match.pipeline_stage === "interviewing" && match.interview_scheduled_at && (
        <div className="pl-iv">
          <div className="pl-iv-row">
            <div className="pl-iv-date">
              <CalendarDays size={13} strokeWidth={2.4} />
              {new Date(match.interview_scheduled_at).toLocaleString([], {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </div>
            <button
              type="button"
              onClick={() => onEditInterviewRequest(match)}
              className="pl-iv-edit"
              aria-label="Edit interview time"
              title="Edit interview time"
            >
              <Pencil size={13} strokeWidth={2.4} />
            </button>
          </div>
          {match.meeting_link && (
            <a
              href={match.meeting_link}
              target="_blank"
              rel="noopener noreferrer"
              className="pl-iv-link"
            >
              Join meeting →
            </a>
          )}
        </div>
      )}

      {/* Move forward */}
      {nextStage && (
        <button
          type="button"
          onClick={handleMoveForward}
          disabled={movingForward}
          className={`pl-act pl-fwd ${nextStage.bg} ${nextStage.color}`}
        >
          <span>Move to {nextStage.label}</span>
          {movingForward
            ? <div className="pl-spin" />
            : <ChevronRight size={15} strokeWidth={2.6} />
          }
        </button>
      )}

      {/* Move back — always shown as a soft neutral button (it used to be
          a toned-down orange gradient), no hover change. */}
      {prevStage && (
        <button
          type="button"
          onClick={handleMoveBack}
          disabled={movingBack}
          className="pl-act pl-back"
        >
          <ChevronLeft size={15} strokeWidth={2.6} />
          <span>Back to {prevStage.label}</span>
        </button>
      )}

      {/* Reject — available at any stage except when already rejected */}
      {!isRejected && (
        <button
          type="button"
          onClick={() => onRejectRequest(match)}
          className="pl-act pl-rej"
        >
          <span>Reject</span>
          <XCircle size={15} strokeWidth={2.4} />
        </button>
      )}
    </div>
  );
}

export default function PipelinePage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [jobOptions, setJobOptions] = useState<JobOption[]>([]);
  const [loading, setLoading] = useState(true);
  // Filtering by TITLE, not id — job_id casing/shape didn't line up
  // between /recruiter/jobs and getMatches(), so id-based comparisons
  // always came up empty and the filter silently no-op'd to "all".
  // job_title is confirmed consistent across both, so we join on that.
  const [selectedJobTitle, setSelectedJobTitle] = useState<string>("all");
  const [interviewModalState, setInterviewModalState] = useState<InterviewModalState | null>(null);
  const [pendingRejectMatch, setPendingRejectMatch] = useState<Match | null>(null);
  const [celebratingMatchId, setCelebratingMatchId] = useState<string | null>(null);
  // Which single stage is shown on mobile — the six-column board doesn't
  // fit a phone screen, so mobile shows one stage at a time with
  // left/right paging (arrows, quick-jump tabs, and swipe) instead.
  const [mobileStageIndex, setMobileStageIndex] = useState(0);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const token = localStorage.getItem("access_token");

        const [matchesData, jobsRes] = await Promise.all([
          getMatches(),
          fetch(`${API_URL}/recruiter/jobs`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        const normalized: Match[] = (matchesData || []).map((m: any) => ({
          match_id: m.match_id ?? m.matchId ?? m.id,
          name: m.name ?? m.candidate_name ?? m.candidateName ?? "",
          trust_score: m.trust_score ?? m.trustScore ?? 0,
          job_title: m.job_title ?? m.jobTitle ?? m.job?.title ?? "",
          job_id: String(m.job_id ?? m.jobId ?? m.job?.id ?? ""),
          pipeline_stage: m.pipeline_stage ?? m.pipelineStage ?? m.stage ?? "matched",
          interview_scheduled_at:
            m.interview_scheduled_at ?? m.interviewScheduledAt ?? null,
          meeting_link: m.meeting_link ?? m.meetingLink ?? null,
        }));
        setMatches(normalized);

        if (jobsRes.ok) {
          const jobsData = await jobsRes.json();
          const options: JobOption[] = (jobsData.jobs || []).map((j: { id: string; title: string }) => ({
            id: String(j.id),
            title: j.title,
          }));
          setJobOptions(options);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleMove = async (matchId: string, newStage: string) => {
    if (newStage === "interviewing") {
      const match = matches.find((m) => m.match_id === matchId);
      if (match) {
        setInterviewModalState({ match, mode: "schedule" });
        return;
      }
    }
    await updatePipelineStage(matchId, newStage);
    setMatches((prev) =>
      prev.map((m) => m.match_id === matchId ? { ...m, pipeline_stage: newStage } : m)
    );

    if (newStage === "hired") {
    setCelebratingMatchId(matchId);
    window.setTimeout(() => setCelebratingMatchId(null), 1300);
  }
  };

  // Opens the interview modal pre-filled for a match that's already in
  // the Interview stage, so the recruiter can change the date/time/link
  // without re-triggering the pipeline_stage transition.
  const handleEditInterviewRequest = (match: Match) => {
    setInterviewModalState({ match, mode: "edit" });
  };

  const handleConfirmInterview = async (scheduledAt: string, meetingLink: string) => {
    if (!interviewModalState) return;
    const { match, mode } = interviewModalState;
    const matchId = match.match_id;

    if (mode === "schedule") {
      await updatePipelineStage(matchId, "interviewing");
    }
    await scheduleInterview(matchId, scheduledAt, meetingLink);

    setMatches((prev) =>
      prev.map((m) =>
        m.match_id === matchId
          ? {
              ...m,
              pipeline_stage: "interviewing",
              interview_scheduled_at: scheduledAt,
              meeting_link: meetingLink || null,
            }
          : m
      )
    );
    setInterviewModalState(null);
  };

  // Reject flow — opens a confirmation modal; only commits the stage
  // change if the recruiter confirms.
  const handleRejectRequest = (match: Match) => {
    setPendingRejectMatch(match);
  };

  const handleConfirmReject = async () => {
    if (!pendingRejectMatch) return;
    const matchId = pendingRejectMatch.match_id;

    await updatePipelineStage(matchId, "rejected");
    setMatches((prev) =>
      prev.map((m) =>
        m.match_id === matchId ? { ...m, pipeline_stage: "rejected" } : m
      )
    );
    setPendingRejectMatch(null);
  };

  // Unique job titles, preferring the /recruiter/jobs list (so jobs with
  // zero matches still show up), falling back to titles derived from
  // matches if that call failed or returned nothing.
  const jobs = useMemo(() => {
    const source: JobOption[] =
      jobOptions.length > 0
        ? jobOptions
        : matches.map((m) => ({ id: m.job_id, title: m.job_title }));

    const seen = new Map<string, JobOption>();
    for (const j of source) {
      if (j.title && !seen.has(j.title)) seen.set(j.title, j);
    }
    return Array.from(seen.values());
  }, [jobOptions, matches]);

  const visibleMatches =
    selectedJobTitle === "all"
      ? matches
      : matches.filter((m) => m.job_title === selectedJobTitle);

  const activeStage = STAGES[mobileStageIndex];
  const activeStageMatches = visibleMatches.filter((m) => m.pipeline_stage === activeStage.key);

  const goPrevStage = () => setMobileStageIndex((i) => Math.max(0, i - 1));
  const goNextStage = () => setMobileStageIndex((i) => Math.min(STAGES.length - 1, i + 1));

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const diff = e.changedTouches[0].clientX - touchStartXRef.current;
    const SWIPE_THRESHOLD = 45;
    if (diff > SWIPE_THRESHOLD) goPrevStage();
    else if (diff < -SWIPE_THRESHOLD) goNextStage();
    touchStartXRef.current = null;
  };

  if (loading) {
    return (
      <div className="pl pl-loading">
        <style>{PAGE_CSS}</style>
        <div className="pl-loading-in">
          <div className="pl-loader" />
          <p>Loading pipeline…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pl">
      <style>{PAGE_CSS}</style>
      <div className="pl-wrap">

        {/* Header */}
        <div className="pl-head">
          <div>
            <h2 className="pl-title">Pipeline</h2>
            <p className="pl-sub">
              {visibleMatches.length} candidate{visibleMatches.length !== 1 ? "s" : ""}
              {selectedJobTitle === "all"
                ? " across all jobs"
                : ` for ${selectedJobTitle}`}
            </p>
          </div>

          {/* Job filter */}
          {jobs.length > 0 && (
            <div className="pl-filter">
              <Briefcase size={16} strokeWidth={2.2} />
              <select
                value={selectedJobTitle}
                onChange={(e) => setSelectedJobTitle(e.target.value)}
                className="pl-select"
              >
                <option value="all">All jobs</option>
                {jobs.map((job) => (
                  <option key={job.title} value={job.title}>
                    {job.title}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Kanban columns — full six-across grid from lg up. */}
        <div className="pl-board">
          {STAGES.map(({ key, label, Icon, bg, border, color }) => {
            const cols = visibleMatches.filter((m) => m.pipeline_stage === key);
            return (
              <div key={key} className="pl-col">
                {/* Column header */}
                <div className={`pl-col-head ${bg} ${border}`}>
                  <span className={`pl-col-ico ${color}`}><Icon size={15} strokeWidth={2.4} /></span>
                  <span className={`pl-col-label ${color}`}>{label}</span>
                  <span className={`pl-col-count ${color}`}>{cols.length}</span>
                </div>

                {/* Cards */}
                <div className="pl-cards">
                  {cols.length === 0 ? (
                    <div className={`pl-empty ${border}`}>
                      <p className={`pl-empty-t ${color}`}>Empty</p>
                    </div>
                  ) : (
                    cols.map((match) => (
                      <StageCard
                        key={match.match_id}
                        match={match}
                        stages={STAGES}
                        onMove={handleMove}
                        onRejectRequest={handleRejectRequest}
                        onEditInterviewRequest={handleEditInterviewRequest}
                        celebrating={celebratingMatchId === match.match_id}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Mobile pipeline — one stage on screen at a time. Six columns
            never fit a phone width without turning into unreadable
            slivers, so instead: quick-jump stage tabs, big left/right
            arrows, and swipe left/right on the card list itself. */}
        <div className="pl-mob">
          {/* Quick-jump stage tabs */}
          <div className="pl-tabs">
            {STAGES.map((s, i) => {
              const count = visibleMatches.filter((m) => m.pipeline_stage === s.key).length;
              const active = i === mobileStageIndex;
              const TabIcon = s.Icon;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setMobileStageIndex(i)}
                  className={`pl-tab${
                    active ? " on" : ""
                  }`}
                >
                  <TabIcon size={15} strokeWidth={2.4} />
                  {s.label}
                  <span className="pl-tab-n">{count}</span>
                </button>
              );
            })}
          </div>

          {/* Stage header with left/right paging arrows */}
          <div className="pl-pager">
            <button
              type="button"
              onClick={goPrevStage}
              disabled={mobileStageIndex === 0}
              aria-label="Previous stage"
              className="pl-nav"
            >
              <ChevronLeft size={21} strokeWidth={2.4} />
            </button>

            <div className={`pl-stage ${activeStage.bg} ${activeStage.border}`}>
              <activeStage.Icon className={`pl-stage-ico ${activeStage.color}`} />
              <span className={`pl-stage-label ${activeStage.color}`}>{activeStage.label}</span>
              <span className={`pl-stage-count ${activeStage.color}`}>{activeStageMatches.length}</span>
            </div>

            <button
              type="button"
              onClick={goNextStage}
              disabled={mobileStageIndex === STAGES.length - 1}
              aria-label="Next stage"
              className="pl-nav"
            >
              <ChevronRight size={21} strokeWidth={2.4} />
            </button>
          </div>

          {/* Card list for the active stage — full width, swipeable left/right to change stage */}
          <div
            className="pl-list"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {activeStageMatches.length === 0 ? (
              <div className={`pl-empty pl-empty-lg ${activeStage.border}`}>
                <p className={`pl-empty-t ${activeStage.color}`}>No candidates here yet</p>
              </div>
            ) : (
              activeStageMatches.map((match) => (
                <StageCard
                  key={match.match_id}
                  match={match}
                  stages={STAGES}
                  onMove={handleMove}
                  onRejectRequest={handleRejectRequest}
                  onEditInterviewRequest={handleEditInterviewRequest}
                  celebrating={celebratingMatchId === match.match_id}
                  size="comfortable"
                />
              ))
            )}
          </div>
        </div>

      </div>

      {/* Interview scheduling / editing modal — "schedule" mode blocks the
          "interviewing" stage change until a date/time is confirmed;
          "edit" mode reopens pre-filled for a match already in that stage
          and only updates the date/time/link. */}
      {interviewModalState && (
        <InterviewScheduleModal
          candidateName={interviewModalState.match.name}
          initialScheduledAt={
            interviewModalState.mode === "edit"
              ? interviewModalState.match.interview_scheduled_at ?? undefined
              : undefined
          }
          initialMeetingLink={
            interviewModalState.mode === "edit"
              ? interviewModalState.match.meeting_link ?? undefined
              : undefined
          }
          onConfirm={handleConfirmInterview}
          onCancel={() => setInterviewModalState(null)}
        />
      )}

      {/* Reject confirmation modal — blocks the "rejected" stage change
          until the recruiter explicitly confirms. */}
      {pendingRejectMatch && (
        <ConfirmRejectModal
          candidateName={pendingRejectMatch.name}
          onConfirm={handleConfirmReject}
          onCancel={() => setPendingRejectMatch(null)}
        />
      )}
    </div>
  );
}