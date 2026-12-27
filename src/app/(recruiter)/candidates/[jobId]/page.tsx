"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  getJobCandidates,
  saveCandidateNote,
  trackResumeViewed,
} from "@/services/recruiter-job.service";
import { updateCandidateStatus } from "@/services/update-candidate.service";
import { findJobBySlug, jobSlug } from "@/lib/jobSlug";
import {
  MapPin,
  Briefcase,
  Zap,
  MousePointer,
  ChevronRight,
  X,
  FileText,
  GraduationCap,
  Building2,
  SlidersHorizontal,
  CheckCircle,
  SkipForward,
  StickyNote,
  MessageCircle,
  Clock,
  ArrowLeft,
} from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface Candidate {
  application_id: string;
  developer_id: string;
  name: string;
  current_role: string;
  city?: string;
  bio?: string;
  trust_score: number;
  years_experience?: number;
  tech_stack?: string[];
  notice_period_days?: number;
  resume_url?: string | null;
  resume_parsed_data?: {
    education?: { degree: string; institution: string }[];
    work_history?: { role: string; company: string; duration: string }[];
  };
  // NEW: GitHub username (not a full URL) — build the link as
  // https://github.com/{github_username}. May be null if unset.
  github_username?: string | null;
  similarity_score: number;
  status: string;
  applied_via: string;
  applied_at: string;
  note?: string | null;
}

function noticePeriodLabel(days: number | undefined) {
  if (days == null) return null;
  return days === 0 ? "Available immediately" : `${days}d notice`;
}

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

        /* ================= THIS PAGE: candidates for one job ================= */
        /* One font for every bit of this page, even if a global stylesheet sets another */
        .cj, .cj * { font-family: var(--font); }

        .cj { min-height: 100vh; min-height: 100dvh; width: 100%; padding: 40px 18px 72px; background: var(--gray1); }
        .cj-col { width: 100%; max-width: 680px; margin: 0 auto; }
        .cj-logo { display: block; width: fit-content; margin-bottom: 22px; font-size: 26px; font-weight: 800; letter-spacing: -.03em; line-height: 1.1;
          background: var(--grad-90); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; animation: cjIn .4s var(--ease) backwards; }

        .cj-back { display: flex; width: fit-content; align-items: center; gap: 8px; height: 46px; margin-bottom: 20px; padding: 0 18px 0 14px; border-radius: 999px; background: #fff; box-shadow: var(--sh-0);
          font-size: 15.5px; font-weight: 700; color: var(--ink); text-decoration: none; transition: box-shadow .2s, transform .15s var(--ease); animation: cjIn .4s var(--ease) .03s backwards; }
        .cj-back:hover { box-shadow: inset 0 0 0 1.5px var(--ink); }
        .cj-back:active { transform: scale(.97); }
        .cj-back svg { flex-shrink: 0; transition: transform .2s var(--ease); }
        .cj-back:hover svg { transform: translateX(-2px); }

        /* Header */
        .cj-head { display: flex; align-items: center; justify-content: space-between; gap: 12px 16px; flex-wrap: wrap; margin-bottom: 18px; animation: cjIn .45s var(--ease) .06s backwards; }
        .cj-title { font-size: 32px; font-weight: 700; letter-spacing: -.035em; line-height: 1.15; overflow-wrap: anywhere; }
        .cj-sub { margin-top: 4px; font-size: 16px; color: var(--gray4); }
        .cj-tools { display: flex; align-items: center; gap: 8px; }
        .cj-select { height: 44px; padding: 0 38px 0 16px; border: 0; border-radius: 999px; background: #fff; box-shadow: var(--sh-0); font-size: 15px; font-weight: 700; color: var(--ink);
          outline: none; cursor: pointer; -webkit-appearance: none; appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236B6560' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
          background-repeat: no-repeat; background-position: right 13px center; transition: box-shadow .2s; }
        .cj-select:focus { box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .cj-filter-btn { position: relative; display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 16px; border: 0; border-radius: 999px; background: #fff; box-shadow: var(--sh-0);
          font-size: 15px; font-weight: 700; color: var(--ink); cursor: pointer; transition: background .2s, color .2s, box-shadow .2s; }
        .cj-filter-btn:hover { box-shadow: inset 0 0 0 1.5px var(--ink); }
        .cj-filter-btn.on { background: var(--ink); color: #fff; box-shadow: none; }
        .cj-filter-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--coral); }

        /* Filter panel */
        .cj-panel { padding: 20px 22px; margin-bottom: 16px; border-radius: 22px; background: #fff; box-shadow: var(--sh-1); animation: cjDrop .3s var(--ease); }
        .cj-panel-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
        .cj-panel-top p { font-size: 15.5px; font-weight: 700; }
        .cj-panel-val { min-width: 44px; height: 30px; padding: 0 10px; border-radius: 999px; display: grid; place-items: center; background: var(--ink); color: #fff; font-size: 14px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .cj-hide { display: none !important; }
        .cj-range { width: 100%; height: 28px; margin: 0; background: transparent; cursor: pointer; -webkit-appearance: none; appearance: none; }
        .cj-range:focus { outline: none; }
        .cj-range::-webkit-slider-runnable-track { height: 8px; border-radius: 999px; background: linear-gradient(90deg, var(--ink) 0 var(--cj-pct, 0%), var(--gray2) var(--cj-pct, 0%) 100%); }
        .cj-range::-moz-range-track { height: 8px; border-radius: 999px; background: var(--gray2); }
        .cj-range::-moz-range-progress { height: 8px; border-radius: 999px; background: var(--ink); }
        .cj-range::-webkit-slider-thumb { -webkit-appearance: none; width: 24px; height: 24px; margin-top: -8px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 2px var(--ink), 0 4px 10px rgba(17,17,26,.2); transition: transform .15s var(--ease); }
        .cj-range::-moz-range-thumb { width: 24px; height: 24px; border: 0; border-radius: 50%; background: #fff; box-shadow: 0 0 0 2px var(--ink), 0 4px 10px rgba(17,17,26,.2); }
        .cj-range:active::-webkit-slider-thumb { transform: scale(1.12); }
        .cj-range:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 2px var(--ink), 0 0 0 6px rgba(26,26,26,.12); }
        .cj-ticks { display: flex; justify-content: space-between; margin-top: 6px; font-size: 13px; font-weight: 600; color: var(--gray4); }

        /* Empty */
        .cj-empty { padding: 48px 24px; border-radius: 24px; background: #fff; box-shadow: var(--sh-1); text-align: center; animation: cjIn .4s var(--ease) backwards; }
        .cj-empty-ico { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; margin: 0 auto 14px; background: var(--gray1); color: var(--gray4); }
        .cj-empty p { font-size: 16px; font-weight: 600; color: var(--gray4); }

        /* Candidate cards */
        .cj-list { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
        .cj-card { min-width: 0; padding: 18px; border-radius: 24px; background: #fff; box-shadow: var(--sh-1); cursor: pointer; outline: none;
          transition: transform .25s var(--ease), box-shadow .25s; animation: cjIn .45s var(--ease) backwards; }
        .cj-card:nth-child(1) { animation-delay: .08s; }
        .cj-card:nth-child(2) { animation-delay: .12s; }
        .cj-card:nth-child(3) { animation-delay: .16s; }
        .cj-card:nth-child(4) { animation-delay: .2s; }
        .cj-card:nth-child(5) { animation-delay: .24s; }
        .cj-card:nth-child(n+6) { animation-delay: .28s; }
        .cj-card:hover { transform: translateY(-3px); box-shadow: var(--sh-2); }
        .cj-card:focus-visible { box-shadow: inset 0 0 0 2px var(--ink), var(--sh-1); }
        .cj-card-row { display: flex; align-items: center; gap: 14px; }
        .cj-av { width: 44px; height: 44px; border-radius: 15px; display: grid; place-items: center; flex-shrink: 0; align-self: flex-start; background: #FFEFE6; color: #C9441F; font-size: 15px; font-weight: 800; }
        .cj-card-main { flex: 1; min-width: 0; }
        .cj-card-top { display: flex; align-items: center; gap: 6px 8px; flex-wrap: wrap; min-width: 0; }
        .cj-name { min-width: 0; max-width: 100%; font-size: 17px; font-weight: 700; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cj-badge { display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 10px; border: 0; border-radius: 999px; flex-shrink: 0;
          font-size: 12.5px; font-weight: 700; white-space: nowrap; text-decoration: none; cursor: pointer; transition: background .2s; }
        .cj-badge svg { width: 13px; height: 13px; flex-shrink: 0; }
        .cj-badge-resume { background: #EAF2FF; color: #2563EB; }
        .cj-badge-resume:hover { background: #DCE9FF; }
        .cj-badge-gh { background: var(--gray1); color: var(--ink); }
        .cj-badge-gh:hover { background: var(--gray2); }
        .cj-pill { display: inline-flex; align-items: center; height: 26px; padding: 0 10px; border-radius: 999px; font-size: 12.5px; font-weight: 700; white-space: nowrap; }
        .cj-role { margin-top: 2px; font-size: 14px; color: var(--gray4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cj-match { display: flex; align-items: center; gap: 8px; margin-top: 12px; }
        .cj-match-track { flex: 1; height: 7px; border-radius: 999px; background: var(--gray1); box-shadow: inset 0 0 0 1px var(--gray2); overflow: hidden; }
        .cj-match-fill { height: 100%; border-radius: 999px; transform-origin: left center; animation: cjBar .9s var(--ease) .2s backwards; }
        .cj-match-num { font-size: 13px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .cj-meta { display: flex; align-items: center; gap: 6px 12px; flex-wrap: wrap; margin-top: 12px; }
        .cj-meta span { display: inline-flex; align-items: center; gap: 5px; font-size: 13.5px; font-weight: 600; color: var(--gray4); }
        .cj-meta svg { width: 14px; height: 14px; flex-shrink: 0; }
        .cj-auto { color: var(--coral-d); }
        .cj-note { display: flex; align-items: center; gap: 6px; margin-top: 8px; font-size: 13.5px; font-style: italic; color: var(--gray4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cj-note svg { width: 14px; height: 14px; flex-shrink: 0; }
        .cj-card-end { display: flex; align-items: center; gap: 6px; flex-shrink: 0; color: var(--gray3); transition: color .2s; }
        .cj-card:hover .cj-card-end { color: var(--ink); }

        /* Score ring */
        .cj-ring { position: relative; flex-shrink: 0; }
        .cj-ring-svg { transform: rotate(-90deg); }
        .cj-ring-track { fill: none; stroke: #EFEAE3; }
        .cj-ring-bar { animation: cjRing 1s var(--ease) .2s backwards; }
        .cj-ring-num { position: absolute; inset: 0; display: grid; place-items: center; font-size: 13.5px; font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; }

        /* Status colours */
        .cj-c-grey { color: #4A4540; }   .cj-b-grey { background: #F1EEE9; }
        .cj-c-blue { color: #2563EB; }   .cj-b-blue { background: #EAF2FF; }
        .cj-c-green { color: #047857; }  .cj-b-green { background: #E7F8F0; }
        .cj-c-violet { color: #6D28D9; } .cj-b-violet { background: #F1ECFE; }
        .cj-c-hired { color: #065F46; }  .cj-b-hired { background: #D3F3E4; }
        .cj-c-red { color: #C2412D; }    .cj-b-red { background: #FCEDEA; }

        /* Candidate profile pop-up: centred on laptop, bottom sheet on phones */
        .cj-modal { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; padding: 16px; }
        .cj-scrim { position: absolute; inset: 0; background: rgba(17,17,26,.42); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: cjFade .2s ease; }
        .cj-drawer { position: relative; width: 100%; max-width: 540px; max-height: 90vh; display: flex; flex-direction: column; overflow: hidden; border-radius: 30px; background: #fff;
          box-shadow: var(--sh-2); animation: cjPopIn .34s var(--ease); }
        .cj-drawer-head { display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; padding: 18px 18px 14px 24px; box-shadow: 0 1px 0 var(--gray1); }
        .cj-drawer-head p { font-size: 12.5px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: var(--gray4); }
        .cj-x { width: 36px; height: 36px; border: 0; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--ink); cursor: pointer; transition: background .2s; }
        .cj-x:hover { background: var(--gray2); }
        .cj-drawer-body { flex: 1; min-height: 0; overflow-y: auto; padding: 20px 24px 24px; display: grid; gap: 22px; align-content: start; }
        .cj-hero { display: flex; align-items: flex-start; gap: 14px; }
        .cj-hero-av { width: 60px; height: 60px; border-radius: 20px; display: grid; place-items: center; flex-shrink: 0; background: #FFEFE6; color: #C9441F; font-size: 20px; font-weight: 800; animation: cjPop .5s cubic-bezier(.34, 1.56, .64, 1) .08s backwards; }
        .cj-hero-txt { flex: 1; min-width: 0; }
        .cj-hero-name { font-size: 23px; font-weight: 700; letter-spacing: -.025em; line-height: 1.2; overflow-wrap: anywhere; }
        .cj-hero-role { margin-top: 2px; font-size: 15px; color: var(--gray4); }
        .cj-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
        .cj-chip { display: inline-flex; align-items: center; gap: 5px; height: 30px; padding: 0 11px; border-radius: 999px; background: var(--gray1); font-size: 13.5px; font-weight: 600; color: var(--ink); }
        .cj-chip svg { width: 14px; height: 14px; flex-shrink: 0; color: var(--gray4); }
        .cj-scores { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .cj-score { padding: 16px; border-radius: 20px; text-align: center; }
        .cj-score-a { background: #FFF6EE; box-shadow: inset 0 0 0 1px #FDE3CC; }
        .cj-score-m { background: var(--gray1); }
        .cj-score-lbl { font-size: 12px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: var(--gray4); }
        .cj-score-num { margin-top: 4px; font-size: 34px; font-weight: 800; letter-spacing: -.04em; line-height: 1.05; font-variant-numeric: tabular-nums; }
        .cj-sec-title { margin-bottom: 12px; font-size: 12.5px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: var(--gray4); }
        .cj-bio { font-size: 15.5px; color: #4A4540; line-height: 1.6; }
        .cj-tech { display: flex; flex-wrap: wrap; gap: 8px; }
        .cj-tech span { display: inline-flex; align-items: center; height: 34px; padding: 0 13px; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2); font-size: 14px; font-weight: 600; }
        .cj-rows { display: grid; gap: 12px; }
        .cj-item { display: flex; align-items: flex-start; gap: 12px; }
        .cj-item-ico { width: 36px; height: 36px; border-radius: 12px; display: grid; place-items: center; flex-shrink: 0; }
        .cj-item-ico svg { width: 17px; height: 17px; }
        .cj-ico-blue { background: #EAF2FF; color: #2563EB; }
        .cj-ico-grey { background: var(--gray1); color: var(--gray4); }
        .cj-item-t { font-size: 15px; font-weight: 700; }
        .cj-item-s { font-size: 14px; color: var(--gray4); }
        .cj-links { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .cj-link { display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border: 0; border-radius: 999px; font-size: 14.5px; font-weight: 700; text-decoration: none; cursor: pointer; transition: background .2s; }
        .cj-link svg { width: 17px; height: 17px; flex-shrink: 0; }
        .cj-link-resume { background: #FFF0E4; color: var(--coral-d); }
        .cj-link-resume:hover { background: #FFE4D2; }
        .cj-link-gh { background: var(--gray1); color: var(--ink); }
        .cj-link-gh:hover { background: var(--gray2); }
        .cj-notes { overflow: hidden; border-radius: 20px; background: var(--gray1); box-shadow: inset 0 0 0 1.5px var(--gray2); transition: box-shadow .2s, background .2s; }
        .cj-notes:focus-within { background: #fff; box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .cj-notes textarea { display: block; width: 100%; padding: 14px 16px 8px; border: 0; background: transparent; font-size: 16px; color: var(--ink); line-height: 1.5; outline: none; resize: none; }
        .cj-notes textarea::placeholder { color: var(--gray4); opacity: .75; }
        .cj-notes-foot { display: flex; justify-content: flex-end; padding: 0 10px 10px; }
        .cj-note-btn { height: 36px; padding: 0 16px; border: 0; border-radius: 999px; background: var(--coral); color: #fff; font-size: 14px; font-weight: 700; cursor: pointer; transition: background .2s; }
        .cj-note-btn:hover:not(:disabled) { background: var(--coral-d); }
        .cj-note-btn.is-saved { background: #E7F8F0; color: #047857; }
        .cj-note-btn:disabled { background: var(--gray2); color: var(--gray4); cursor: not-allowed; }
        .cj-note-btn.is-saved:disabled { background: #E7F8F0; color: #047857; }
        .cj-drawer-foot { display: flex; gap: 10px; flex-shrink: 0; padding: 14px 18px; padding-bottom: calc(14px + env(safe-area-inset-bottom)); box-shadow: 0 -1px 0 var(--gray1); }
        .cj-reject { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 52px; padding: 0 20px; border: 0; border-radius: 999px; background: var(--gray1);
          font-size: 15.5px; font-weight: 700; color: var(--ink); cursor: pointer; transition: background .2s, color .2s; }
        .cj-reject:hover { background: #FCEDEA; color: #C2412D; }
        .cj-main-act { flex: 1; min-width: 0; }
        .cj-main-act:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; }

        .cj-success { position: absolute; inset: 0; z-index: 10; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 24px;
          background: rgba(255,255,255,.96); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: cjFade .2s ease; }
        .cj-ok-ring { width: 84px; height: 84px; border-radius: 50%; display: grid; place-items: center; background: #E7F8F0; box-shadow: 0 0 0 8px rgba(4,120,87,.06); }
        .cj-success-t { font-size: 20px; font-weight: 700; letter-spacing: -.02em; text-align: center; }
        .cj-success-s { margin-top: 2px; font-size: 15.5px; color: var(--gray4); text-align: center; }
        .cj-success-acts { display: flex; align-items: center; gap: 10px; margin-top: 4px; }
        .cj-done { height: 48px; padding: 0 22px; border: 0; border-radius: 999px; background: var(--gray1); font-size: 15px; font-weight: 700; color: var(--ink); cursor: pointer; transition: background .2s; }
        .cj-done:hover { background: var(--gray2); }
        .cj-msg { height: 48px; }

        /* Resume viewer */
        .cj-resume { position: fixed; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(17,17,26,.48);
          -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: cjFade .2s ease; }
        .cj-resume-card { position: relative; width: 100%; max-width: 800px; height: 85vh; display: flex; flex-direction: column; overflow: hidden; border-radius: 26px; background: #fff; box-shadow: var(--sh-2); animation: cjPopIn .32s var(--ease); }
        .cj-resume-head { display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; padding: 14px 14px 14px 20px; box-shadow: 0 1px 0 var(--gray1); }
        .cj-resume-head p { display: flex; align-items: center; gap: 8px; font-size: 16px; font-weight: 700; }
        .cj-resume-head p svg { width: 18px; height: 18px; color: var(--coral-d); }
        .cj-resume-frame { flex: 1; width: 100%; border: 0; }

        /* Reject confirmation */
        .cj-confirm { position: fixed; inset: 0; z-index: 65; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(17,17,26,.48);
          -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: cjFade .2s ease; }
        .cj-confirm-card { width: 100%; max-width: 400px; padding: 26px 24px 22px; border-radius: 28px; background: #fff; box-shadow: var(--sh-2); text-align: center; animation: cjPopIn .3s var(--ease); }
        .cj-confirm-ico { width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center; margin: 0 auto 14px; background: #FCEDEA; color: #C2412D; animation: cjPop .45s cubic-bezier(.34, 1.56, .64, 1) .05s backwards; }
        .cj-confirm-t { font-size: 20px; font-weight: 700; letter-spacing: -.02em; }
        .cj-confirm-p { margin: 6px 0 22px; font-size: 15.5px; color: var(--gray4); line-height: 1.55; }
        .cj-confirm-acts { display: flex; gap: 10px; }
        .cj-confirm-acts button { flex: 1; min-width: 0; height: 50px; border: 0; border-radius: 999px; font-size: 15.5px; font-weight: 700; cursor: pointer; transition: background .2s; }
        .cj-cancel { background: var(--gray1); color: var(--ink); }
        .cj-cancel:hover { background: var(--gray2); }
        .cj-yes { background: #C2412D; color: #fff; box-shadow: 0 10px 22px -12px rgba(194,65,45,.8); }
        .cj-yes:hover { background: #A9361F; }

        /* Toasts */
        .cj-toast { position: fixed; left: 50%; z-index: 70; display: flex; align-items: center; gap: 12px; max-width: calc(100vw - 24px); padding: 8px 8px 8px 20px; border-radius: 999px;
          box-shadow: var(--sh-2); color: #fff; transform: translateX(-50%); animation: cjToastUp .32s var(--ease); }
        .cj-toast-undo { bottom: calc(20px + env(safe-area-inset-bottom)); background: var(--ink); }
        .cj-toast-err { top: calc(20px + env(safe-area-inset-top)); z-index: 80; padding-right: 10px; background: #C2412D; animation-name: cjToastDown; }
        .cj-toast-text { min-width: 0; font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cj-undo { flex-shrink: 0; height: 36px; padding: 0 14px; border: 0; border-radius: 999px; background: rgba(255,255,255,.12); color: #FF9C84; font-size: 14.5px; font-weight: 800; cursor: pointer; transition: background .2s; }
        .cj-undo:hover { background: rgba(255,255,255,.2); }
        .cj-toast-x { width: 32px; height: 32px; border: 0; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; background: none; color: #fff; cursor: pointer; transition: background .2s; }
        .cj-toast-x:hover { background: rgba(255,255,255,.14); }

        /* Not found + loading */
        .cj-center { display: flex; align-items: center; justify-content: center; }
        .cj-nf { width: 100%; max-width: 400px; padding: 36px 28px; border-radius: 26px; background: #fff; box-shadow: var(--sh-1); text-align: center; animation: cjIn .4s var(--ease) backwards; }
        .cj-nf-ico { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; margin: 0 auto 14px; background: var(--gray1); color: var(--gray4); }
        .cj-nf h2 { font-size: 21px; font-weight: 700; letter-spacing: -.02em; }
        .cj-nf p { margin: 6px 0 22px; font-size: 15.5px; color: var(--gray4); }
        .cj-loading { display: flex; flex-direction: column; align-items: center; gap: 14px; }
        .cj-loader { width: 34px; height: 34px; border-radius: 50%; border: 3px solid var(--gray2); border-top-color: var(--ink); animation: cjSpin .8s linear infinite; }
        .cj-loading p { font-size: 15.5px; font-weight: 500; color: var(--gray4); }

        @keyframes cjIn { from { opacity: 0; transform: translateY(12px); } }
        @keyframes cjDrop { from { opacity: 0; transform: translateY(-8px); } }
        @keyframes cjPop { from { opacity: 0; transform: scale(.6); } }
        @keyframes cjPopIn { from { opacity: 0; transform: translateY(16px) scale(.97); } }
        @keyframes cjSheet { from { transform: translateY(100%); } }
        @keyframes cjFade { from { opacity: 0; } }
        @keyframes cjBar { from { transform: scaleX(0); } }
        @keyframes cjRing { from { stroke-dashoffset: var(--cj-circ); } }
        @keyframes cjSpin { to { transform: rotate(360deg); } }
        @keyframes cjToastUp { from { opacity: 0; transform: translate(-50%, 16px); } }
        @keyframes cjToastDown { from { opacity: 0; transform: translate(-50%, -16px); } }

        @media (max-width: 640px) {
          .cj { padding: calc(24px + env(safe-area-inset-top)) 16px calc(40px + env(safe-area-inset-bottom)); }
          .cj-logo { margin-bottom: 18px; font-size: 24px; }
          .cj-back { height: 44px; margin-bottom: 16px; }
          .cj-head { flex-direction: column; align-items: stretch; }
          .cj-title { font-size: 27px; }
          .cj-sub { font-size: 15px; }
          .cj-tools .cj-select, .cj-tools .cj-filter-btn { flex: 1; justify-content: center; }
          .cj-panel { padding: 18px 16px; border-radius: 20px; }
          .cj-card { padding: 16px 14px; border-radius: 22px; }
          .cj-card-row { gap: 12px; }
          .cj-av { width: 40px; height: 40px; border-radius: 13px; font-size: 14px; }
          .cj-name { font-size: 16.5px; }
          .cj-modal { align-items: flex-end; padding: 0; }
          .cj-drawer { max-width: none; height: calc(100% - 16px - env(safe-area-inset-top)); max-height: none; border-radius: 28px 28px 0 0; animation: cjSheet .38s var(--ease); }
          .cj-drawer-head { padding: 16px 14px 12px 20px; }
          .cj-drawer-body { padding: 18px 18px 22px; gap: 20px; }
          .cj-hero-name { font-size: 21px; }
          .cj-score-num { font-size: 30px; }
          .cj-drawer-foot { padding: 12px 14px; padding-bottom: calc(12px + env(safe-area-inset-bottom)); }
          .cj-reject { padding: 0 16px; }
          .cj-resume { padding: 10px; }
          .cj-resume-card { height: 90vh; border-radius: 22px; }
          .cj-confirm { align-items: flex-end; padding: 0 12px calc(12px + env(safe-area-inset-bottom)); }
          .cj-confirm-card { border-radius: 26px; }
          .cj-toast-text { font-size: 14.5px; }
        }
        @media (max-width: 380px) {
          .cj-title { font-size: 25px; }
          .cj-av { display: none; }
          .cj-meta { gap: 4px 10px; }
          .cj-success-acts { flex-direction: column-reverse; width: 100%; }
          .cj-success-acts > * { width: 100%; }
        }
`;

// ── GitHub icon (inline SVG, matches the rest of the design system) ──────────
function GithubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
    </svg>
  );
}

// ── Score ring ────────────────────────────────────────────────────────────────
function ScoreRing({ score, size = 52 }: { score: number; size?: number }) {
  const radius = size / 2 - 4;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (score / 100) * circ;
  const color =
    score >= 80 ? "#10b981" :
    score >= 60 ? "#FF6B4D" :
    score >= 40 ? "#f59e0b" : "#E0533D";

  return (
    <div className="cj-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="cj-ring-svg">
        <circle cx={size / 2} cy={size / 2} r={radius} strokeWidth="3.5" className="cj-ring-track" />
        <circle
          cx={size / 2} cy={size / 2} r={radius} strokeWidth="3.5"
          fill="none" stroke={color} strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={offset}
          className="cj-ring-bar"
          style={{ "--cj-circ": `${circ}` } as React.CSSProperties}
        />
      </svg>
      <div className="cj-ring-num">
        <span>{score}</span>
      </div>
    </div>
  );
}

// ── Match bar ─────────────────────────────────────────────────────────────────
function MatchBar({ score }: { score: number }) {
  const color =
    score >= 80 ? "#10b981" :
    score >= 60 ? "#FF6B4D" :
    score >= 40 ? "#f59e0b" : "#E0533D";
  return (
    <div className="cj-match">
      <div className="cj-match-track">
        <div className="cj-match-fill" style={{ width: `${score}%`, background: color }} />
      </div>
      <span className="cj-match-num" style={{ color }}>{score}%</span>
    </div>
  );
}

// ── Status config ─────────────────────────────────────────────────────────────
const STATUS: Record<string, { label: string; color: string; bg: string }> = {
  sent:                { label: "Applied",   color: "cj-c-grey",   bg: "cj-b-grey"   },
  viewed:              { label: "Viewed",    color: "cj-c-blue",   bg: "cj-b-blue"   },
  matched:             { label: "Matched",   color: "cj-c-green",  bg: "cj-b-green"  },
  interview_scheduled: { label: "Interview", color: "cj-c-violet", bg: "cj-b-violet" },
  hired:               { label: "Hired",     color: "cj-c-hired",  bg: "cj-b-hired"  },
  rejected:            { label: "Rejected",  color: "cj-c-red",    bg: "cj-b-red"    },
};

// TOP_N_OPTIONS: recruiters see the strongest candidates first by default
// (top 5 by trust_score); this dropdown lets them widen the view.
const TOP_N_OPTIONS: { value: number | "all"; label: string }[] = [
  { value: 5, label: "Top 5" },
  { value: 10, label: "Top 10" },
  { value: 20, label: "Top 20" },
  { value: "all", label: "All" },
];

// ── Drawer section ───────────────────────────────────────────────────────────
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="cj-sec-title">{title}</p>
      {children}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function CandidatesPage() {
  const params = useParams();
  const router = useRouter();
  // The URL segment is now a readable role slug (e.g.
  // senior-backend-engineer-3f9a2b1c), not the raw job id. We resolve it to
  // the real job id below and use that id for every API call.
  const slug = params.jobId as string;
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobTitle, setJobTitle] = useState("");
  const [jobNotFound, setJobNotFound] = useState(false);

  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [note, setNote] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const [minScore, setMinScore] = useState(0);
  // NEW: top-N-by-trust_score filter, default 5 so recruiters see the
  // strongest candidates for the job first without extra clicks.
  const [topN, setTopN] = useState<number | "all">(5);
  const [showFilters, setShowFilters] = useState(false);

  // EN-013: resume now opens in a same-page modal (iframe) instead of a new
  // browser tab (target="_blank"). This URL drives that modal — it can be
  // opened either straight from the candidate list card or from inside the
  // candidate drawer.
  const [resumeUrl, setResumeUrl] = useState<string | null>(null);

  // NEW: controls the "Are you sure?" popup shown before rejecting a
  // candidate. The Reject button only opens this; the actual rejection
  // (handleSkip) runs when the recruiter confirms.
  const [showRejectConfirm, setShowRejectConfirm] = useState(false);

  // BUG-FIX: skip now persists to the backend (status -> "rejected") instead
  // of only removing the candidate from local state. This toast lets the
  // recruiter undo an accidental skip within a short window.
  const [skippedCandidate, setSkippedCandidate] = useState<Candidate | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // BUG-FIX: success animation shown when a candidate is marked "Interested"
  // before the drawer closes, so it's visually clear they moved to the pipeline.
  // Now stays open (no auto-close timer) so the recruiter has time to tap
  // "Message" and jump straight into the conversation.
  const [matchSuccessName, setMatchSuccessName] = useState<string | null>(null);
  const [matchedCandidate, setMatchedCandidate] = useState<Candidate | null>(null);

  // Guards the Interested button against double-clicks, and holds the
  // error message shown when a status update fails.
  const [matching, setMatching] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showError = (msg: string) => {
    setActionError(msg);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => setActionError(null), 4000);
  };

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, []);

  // Resolve the URL slug to the real job (id + title). Uses the recruiter's
  // own jobs list, so a slug for someone else's job simply won't be found.
  // Also accepts a full job id (old links) and redirects to the readable URL.
  useEffect(() => {
    let cancelled = false;

    async function resolveJob() {
      try {
        const token = localStorage.getItem("access_token");
        const res = await fetch(`${API_URL}/recruiter/jobs`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error("Failed to load jobs");
        const data = await res.json();
        const jobs: { id: string; title: string }[] = data.jobs || [];
        const match = findJobBySlug(jobs, slug);
        if (cancelled) return;

        if (!match) {
          setJobNotFound(true);
          setLoading(false);
          return;
        }

        setJobId(match.id);
        setJobTitle(match.title);

        // Old UUID links, or a job whose title changed: move to the canonical URL.
        const canonical = jobSlug(match);
        if (canonical !== slug) router.replace(`/candidates/${canonical}`);
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setJobNotFound(true);
          setLoading(false);
        }
      }
    }

    resolveJob();
    return () => {
      cancelled = true;
    };
  }, [slug, router]);

  // Load candidates once the real job id is known.
  useEffect(() => {
    if (!jobId) return;
    async function load() {
      try {
        const data = await getJobCandidates(jobId as string);
        setCandidates(data);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [jobId]);

  // Apply the minimum-score filter first, then sort by trust_score
  // descending, then cap to the selected top-N.
  const scoreFiltered = candidates.filter((c) => c.trust_score >= minScore);
  const sortedByScore = [...scoreFiltered].sort((a, b) => b.trust_score - a.trust_score);
  const filtered = topN === "all" ? sortedByScore : sortedByScore.slice(0, topN);

  const handleSaveNote = async () => {
    if (!selected || !jobId) return;
    setNoteSaving(true);
    try {
      await saveCandidateNote(selected.developer_id, jobId, note);
      setNoteSaved(true);

      // BUG-FIX: reflect the saved note back into list + drawer immediately
      // instead of waiting for a refetch, so the preview on the card updates.
      setCandidates((prev) =>
        prev.map((c) =>
          c.application_id === selected.application_id ? { ...c, note } : c
        )
      );
      setSelected((prev) => (prev ? { ...prev, note } : prev));

      setTimeout(() => setNoteSaved(false), 2000);
    } catch (error) {
      console.error(error);
    } finally {
      setNoteSaving(false);
    }
  };

  // BUG-FIX: skip now persists via updateCandidateStatus instead of only
  // updating local state, which is why skipped candidates were reappearing
  // after a refresh. Also stores the original candidate so it can be undone.
  const handleSkip = async () => {
    if (!selected) return;
    const candidate = selected; // keep original status/data for undo
    setSelected(null);
    setCandidates((prev) => prev.filter((c) => c.application_id !== candidate.application_id));

    try {
      await updateCandidateStatus(candidate.application_id, "rejected");
    } catch (err) {
      console.error(err);
      // rollback the optimistic removal if the API call failed
      setCandidates((prev) => [candidate, ...prev]);
      showError("Could not reject candidate. Please try again.");
      return;
    }

    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setSkippedCandidate(candidate);
    undoTimerRef.current = setTimeout(() => setSkippedCandidate(null), 5000);
  };

  // NEW: called when the recruiter clicks "Yes, reject" in the popup.
  const handleConfirmReject = async () => {
    setShowRejectConfirm(false);
    await handleSkip();
  };

  const handleUndoSkip = async () => {
    if (!skippedCandidate) return;
    const candidate = skippedCandidate;
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setSkippedCandidate(null);

    try {
      await updateCandidateStatus(candidate.application_id, candidate.status);
      setCandidates((prev) => [candidate, ...prev]);
    } catch (err) {
      console.error(err);
    }
  };

  // Always reset the success overlay when opening or closing the drawer,
  // so a stale "Moved to your pipeline" screen can never cover the next
  // candidate's Interested button.
  const openCandidate = (c: Candidate) => {
    setMatchSuccessName(null);
    setMatchedCandidate(null);
    setSelected(c);
    setNote(c.note ?? "");
  };

  const closeDrawer = () => {
    setMatchSuccessName(null);
    setMatchedCandidate(null);
    setSelected(null);
  };

  const handleInterested = async () => {
    if (!selected || !jobId || matching) return;
    const candidate = selected;
    setMatching(true);
    try {
      await updateCandidateStatus(candidate.application_id, "matched");
      setMatchSuccessName(candidate.name);
      setMatchedCandidate(candidate);
    } catch (err) {
      console.error(err);
      showError(
        err instanceof Error ? err.message : "Could not update candidate."
      );
      setMatching(false);
      return;
    }
    setMatching(false);

    // The status update succeeded; a failed refresh must not look like a failure.
    try {
      setCandidates(await getJobCandidates(jobId));
    } catch (err) {
      console.error(err);
    }
  };

  // Closes the success overlay + drawer and reflects the "matched" status
  // in the list (the list was already refetched right after the status
  // update succeeded, so this is just cleanup of local UI state).
  const closeMatchSuccess = () => {
    setMatchSuccessName(null);
    setMatchedCandidate(null);
    setSelected(null);
  };

  if (jobNotFound) {
    return (
      <div className="cj cj-center">
        <style>{PAGE_CSS}</style>
        <div className="cj-nf">
          <div className="cj-nf-ico">
            <Briefcase size={26} strokeWidth={2} />
          </div>
          <h2>Job not found</h2>
          <p>
            This job doesn&apos;t exist or isn&apos;t one of yours.
          </p>
          <Link
            href="/candidates"
            className="an-btn an-btn-primary"
          >
            Back to jobs
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="cj cj-center">
        <style>{PAGE_CSS}</style>
        <div className="cj-loading">
          <div className="cj-loader" />
          <p>Loading candidates…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="cj">
      <style>{PAGE_CSS}</style>
      <div className="cj-col">

        {/* Logo */}
        <h1 className="cj-logo">
          Antyl
        </h1>

        {/* Back button — larger pill so it is easy to see and tap */}
        <Link
          href="/candidates"
          className="cj-back"
        >
          <ArrowLeft size={20} strokeWidth={2.4} />
          All jobs
        </Link>

        {/* Header */}
        <div className="cj-head">
          <div>
            <h2 className="cj-title">{jobTitle || "Candidates"}</h2>
            <p className="cj-sub">
              Candidates · {filtered.length} of {candidates.length} shown
            </p>
          </div>

          <div className="cj-tools">
            {/* NEW: Top N by trust score */}
            <select
              value={topN}
              onChange={(e) =>
                setTopN(e.target.value === "all" ? "all" : Number(e.target.value))
              }
              title="Show top candidates by Antyl Score"
              className="cj-select"
            >
              {TOP_N_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`cj-filter-btn${
                showFilters
                  ? " on"
                  : ""
              }`}
            >
              <SlidersHorizontal size={17} strokeWidth={2.3} />
              Filters
              {minScore > 0 && (
                <span className="cj-filter-dot" />
              )}
            </button>
          </div>
        </div>

        {/* Filter panel */}
        {showFilters && (
          <div className="cj-panel">
            <div className="cj-panel-top">
              <p>Minimum Antyl Score</p>
              <span className="cj-panel-val">{minScore}</span>
            </div>
            <div className="cj-hide">
              <div
                style={{
                  width: `${minScore}%`,
                }}
              />
            </div>
            <input
              type="range" min={0} max={100} value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
              className="cj-hide"
            />
            {/* visible range input layered */}
            <input
              type="range" min={0} max={100} value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
              className="cj-range"
              style={{ "--cj-pct": `${minScore}%` } as React.CSSProperties}
            />
            <div className="cj-ticks">
              <span>0</span><span>100</span>
            </div>
          </div>
        )}

        {/* Empty */}
        {filtered.length === 0 ? (
          <div className="cj-empty">
            <div className="cj-empty-ico">
              <Briefcase size={26} strokeWidth={2} />
            </div>
            <p>No candidates match your filters.</p>
          </div>
        ) : (
          <div className="cj-list">
            {filtered.map((c) => {
              const status = STATUS[c.status] ?? STATUS.sent;
              return (
                // NOTE: switched from <button> to <div role="button"> here so
                // we can nest the resume/GitHub icon <button>/<a> inside
                // without invalid button-in-button HTML. Keyboard
                // accessibility (Enter/Space) is preserved via onKeyDown.
                <div
                  key={c.application_id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openCandidate(c)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openCandidate(c);
                    }
                  }}
                  className="cj-card"
                >
                  <div className="cj-card-row">
                    {/* Avatar */}
                    <div className="cj-av">
                      <span>
                        {c.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
                      </span>
                    </div>

                    <div className="cj-card-main">
                      <div className="cj-card-top">
                        <p className="cj-name">{c.name}</p>

                        {/* EN-013: resume icon button next to the name — only
                            rendered when a resume exists, hidden otherwise. */}
                        {c.resume_url && (
                          <button
                            type="button"
                            onClick={(e) => {   e.stopPropagation();   setResumeUrl(c.resume_url!);   trackResumeViewed(c.application_id); }}
                            title="View resume"
                            className="cj-badge cj-badge-resume"
                          >
                            <FileText />
                            View resume
                          </button>
                        )}

                        {/* NEW: GitHub badge next to the resume badge — only
                            rendered when the candidate has a GitHub username. */}
                        {c.github_username && (
                          <a
                            href={`https://github.com/${c.github_username}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            title="View GitHub"
                            className="cj-badge cj-badge-gh"
                          >
                            <GithubIcon />
                            GitHub
                          </a>
                        )}

                        <span className={`cj-pill ${status.bg} ${status.color}`}>
                          {status.label}
                        </span>
                      </div>
                      <p className="cj-role">{c.current_role}</p>

                      <MatchBar score={c.similarity_score} />

                      <div className="cj-meta">
                        {c.city && (
                          <span>
                            <MapPin />{c.city}
                          </span>
                        )}
                        {c.years_experience != null && (
                          <span>
                            <Briefcase />{c.years_experience}y
                          </span>
                        )}
                        {c.notice_period_days != null && (
                          <span>
                            <Clock />{noticePeriodLabel(c.notice_period_days)}
                          </span>
                        )}
                        <span>
                          {c.applied_via === "auto" ? <Zap className="cj-auto" /> : <MousePointer />}
                          {c.applied_via === "auto" ? "Auto" : "Manual"}
                        </span>
                      </div>

                      {/* BUG-FIX: small note preview on the card, only shown
                          when a note exists for this candidate. */}
                      {c.note && (
                        <p className="cj-note">
                          <StickyNote />
                          {c.note}
                        </p>
                      )}
                    </div>

                    <div className="cj-card-end">
                      <ScoreRing score={c.trust_score} />
                      <ChevronRight size={20} strokeWidth={2.4} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Candidate drawer/modal ──
          BUG 013 FIX: was pinned to the right edge on desktop
          (justify-end + rounded-l only). Now centers on desktop
          (rounded on all corners) while keeping the full-width
          bottom-sheet behavior on mobile. */}
      {selected && (
        <div className="cj-modal">
          <div
            className="cj-scrim"
            onClick={closeDrawer}
          />
          <div className="cj-drawer">

            {/* Drawer header */}
            <div className="cj-drawer-head">
              <p>
                Candidate profile
              </p>
              <button
                type="button"
                onClick={closeDrawer}
                className="cj-x"
              >
                <X size={18} strokeWidth={2.4} />
              </button>
            </div>

            {/* Drawer body */}
            <div className="cj-drawer-body">

              {/* Hero */}
              <div className="cj-hero">
                <div className="cj-hero-av">
                  <span>
                    {selected.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
                  </span>
                </div>
                <div className="cj-hero-txt">
                  <h3 className="cj-hero-name">{selected.name}</h3>
                  <p className="cj-hero-role">{selected.current_role}</p>
                  <div className="cj-chips">
                    {selected.city && (
                      <span className="cj-chip">
                        <MapPin />{selected.city}
                      </span>
                    )}
                    {selected.years_experience != null && (
                      <span className="cj-chip">
                        <Briefcase />{selected.years_experience}y exp
                      </span>
                    )}
                    {selected.notice_period_days != null && (
                      <span className="cj-chip">
                        <Clock />{noticePeriodLabel(selected.notice_period_days)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Scores */}
              <div className="cj-scores">
                <div className="cj-score cj-score-a">
                  <p className="cj-score-lbl">Antyl Score</p>
                  <p className="cj-score-num">{selected.trust_score}</p>
                </div>
                <div className="cj-score cj-score-m">
                  <p className="cj-score-lbl">Match</p>
                  <p className="cj-score-num">{selected.similarity_score}%</p>
                </div>
              </div>

              {/* Bio */}
              {selected.bio && (
                <Section title="About">
                  <p className="cj-bio">{selected.bio}</p>
                </Section>
              )}

              {/* Tech stack */}
              {selected.tech_stack && selected.tech_stack.length > 0 && (
                <Section title="Tech stack">
                  <div className="cj-tech">
                    {selected.tech_stack.map((skill) => (
                      <span key={skill}>
                        {skill}
                      </span>
                    ))}
                  </div>
                </Section>
              )}

              {/* Education */}
              {selected.resume_parsed_data?.education?.length ? (
                <Section title="Education">
                  <div className="cj-rows">
                    {selected.resume_parsed_data.education.map((edu, i) => (
                      <div key={i} className="cj-item">
                        <div className="cj-item-ico cj-ico-blue">
                          <GraduationCap />
                        </div>
                        <div>
                          <p className="cj-item-t">{edu.degree}</p>
                          <p className="cj-item-s">{edu.institution}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </Section>
              ) : null}

              {/* Work history */}
              {selected.resume_parsed_data?.work_history?.length ? (
                <Section title="Work history">
                  <div className="cj-rows">
                    {selected.resume_parsed_data.work_history.map((work, i) => (
                      <div key={i} className="cj-item">
                        <div className="cj-item-ico cj-ico-grey">
                          <Building2 />
                        </div>
                        <div>
                          <p className="cj-item-t">{work.role}</p>
                          <p className="cj-item-s">{work.company}</p>
                          <p className="cj-item-s">{work.duration}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </Section>
              ) : null}

              {/* Resume + GitHub — EN-013: resume opens the same-page modal
                  instead of navigating to a new browser tab. GitHub opens in
                  a new tab since it's an external site. Shown together in one
                  row when either exists. */}
              {(selected.resume_url || selected.github_username) && (
                <Section title="Links">
                  <div className="cj-links">
                    {selected.resume_url && (
                      <button
                        type="button"
                        onClick={() => {   setResumeUrl(selected.resume_url!);   trackResumeViewed(selected.application_id); }}
                        className="cj-link cj-link-resume"
                      >
                        <FileText />
                        View resume
                      </button>
                    )}
                    {selected.github_username && (
                      <a
                        href={`https://github.com/${selected.github_username}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cj-link cj-link-gh"
                      >
                        <GithubIcon />
                        GitHub
                      </a>
                    )}
                  </div>
                </Section>
              )}

              {/* Notes */}
              <Section title="Recruiter notes">
                <div className="cj-notes">
                  <textarea
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Internal notes about this candidate…"
                  />
                  <div className="cj-notes-foot">
                    <button
                      type="button"
                      onClick={handleSaveNote}
                      disabled={noteSaving || !note.trim()}
                      className={`cj-note-btn${
                        noteSaved
                          ? " is-saved"
                          : ""
                      }`}
                    >
                      {noteSaved ? "✓ Saved" : noteSaving ? "Saving…" : "Save note"}
                    </button>
                  </div>
                </div>
              </Section>
            </div>

            {/* Drawer footer */}
            <div className="cj-drawer-foot">
              {/* CHANGED: no longer rejects immediately — opens the
                  confirmation popup first. */}
              <button
                type="button"
                onClick={() => setShowRejectConfirm(true)}
                className="cj-reject"
              >
                <SkipForward size={18} strokeWidth={2.3} />
                Reject
              </button>
              {selected.status === "sent" || selected.status === "viewed" ? (
                <button
                  type="button"
                  onClick={handleInterested}
                  disabled={matching}
                  className="an-btn an-btn-primary cj-main-act"
                >
                  <CheckCircle size={18} strokeWidth={2.3} />
                  {matching ? "Saving…" : "Interested"}
                </button>
              ) : (
                <Link
                  href={`/recruiter_messages?developer_id=${selected.developer_id}`}
                  className="an-btn an-btn-primary cj-main-act"
                >
                  <MessageCircle size={18} strokeWidth={2.3} />
                  {STATUS[selected.status]?.label ?? "Matched"} · Message
                </Link>
              )}
            </div>

            {/* BUG-FIX: success overlay — covers just the drawer (not the
                whole screen) so it reads as "this candidate moved to your
                pipeline" rather than a generic full-page state. Now includes
                a Message button (routes to /recruiter_messages) plus Done. */}
            {matchSuccessName && (
              <div className="cj-success">
                <div className="match-success-ring cj-ok-ring">
                  <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                    <path
                      d="M10 21l6 6 14-14"
                      stroke="#047857"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="match-success-check"
                    />
                  </svg>
                </div>
                <div>
                  <p className="cj-success-t">Moved to your pipeline</p>
                  <p className="cj-success-s">{matchSuccessName} is now in Matched</p>
                </div>

                <div className="cj-success-acts">
                  <button
                    type="button"
                    onClick={closeMatchSuccess}
                    className="cj-done"
                  >
                    Done
                  </button>
                  {matchedCandidate && (
                    <Link
                      href={`/recruiter_messages?developer_id=${matchedCandidate.developer_id}`}
                      onClick={closeMatchSuccess}
                      className="an-btn an-btn-primary cj-msg"
                    >
                      <MessageCircle size={18} strokeWidth={2.3} />
                      Message
                    </Link>
                  )}
                </div>

                <style jsx>{`
                  .match-success-ring {
                    animation: match-pop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
                  }
                  .match-success-check {
                    stroke-dasharray: 30;
                    stroke-dashoffset: 30;
                    animation: match-draw 0.4s 0.15s cubic-bezier(0.65, 0, 0.35, 1) forwards;
                  }
                  @keyframes match-pop {
                    0% { transform: scale(0.4); opacity: 0; }
                    100% { transform: scale(1); opacity: 1; }
                  }
                  @keyframes match-draw {
                    to { stroke-dashoffset: 0; }
                  }
                `}</style>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Resume modal (EN-013) ──
          Renders the resume inline via an iframe on top of everything else
          (including the drawer, hence z-[60]) instead of opening a new tab. */}
      {resumeUrl && (
        <div
          className="cj-resume"
          onClick={() => setResumeUrl(null)}
        >
          <div
            className="cj-resume-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cj-resume-head">
              <p>
                <FileText />
                Resume
              </p>
              <button
                type="button"
                onClick={() => setResumeUrl(null)}
                className="cj-x"
              >
                <X size={18} strokeWidth={2.4} />
              </button>
            </div>
            <iframe
              src={resumeUrl}
              title="Candidate resume"
              className="cj-resume-frame"
            />
          </div>
        </div>
      )}

      {/* ── Reject confirmation popup (NEW) ──
          Shown when the recruiter clicks "Reject" in the drawer. Rejection
          only happens after they confirm here. z-[65] keeps it above the
          drawer (z-50) and resume modal (z-60) but below the undo toast. */}
      {showRejectConfirm && selected && (
        <div
          className="cj-confirm"
          onClick={() => setShowRejectConfirm(false)}
        >
          <div
            className="cj-confirm-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cj-confirm-ico">
              <X size={24} strokeWidth={2.4} />
            </div>
            <h3 className="cj-confirm-t">
              Reject this candidate?
            </h3>
            <p className="cj-confirm-p">
              {selected.name} will be removed from this job&apos;s candidate
              list. You can undo this for a few seconds afterwards.
            </p>
            <div className="cj-confirm-acts">
              <button
                type="button"
                onClick={() => setShowRejectConfirm(false)}
                className="cj-cancel"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="cj-yes"
              >
                Yes, reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Undo-skip toast ──
          BUG-FIX: gives the recruiter a way to reverse an accidental skip.
          Auto-dismisses after 5s (see undoTimerRef in handleSkip). */}
      {skippedCandidate && (
        <div className="cj-toast cj-toast-undo">
          <span className="cj-toast-text">
            Rejected {skippedCandidate.name}
          </span>
          <button
            type="button"
            onClick={handleUndoSkip}
            className="cj-undo"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={() => {
              if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
              setSkippedCandidate(null);
            }}
            className="cj-toast-x"
          >
            <X size={16} strokeWidth={2.4} />
          </button>
        </div>
      )}

      {/* ── Error toast ──
          Shown when a status update (Interested / Reject) fails.
          Auto-dismisses after 4s (see errorTimerRef / showError). */}
      {actionError && (
        <div className="cj-toast cj-toast-err">
          <span className="cj-toast-text">{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="cj-toast-x"
          >
            <X size={16} strokeWidth={2.4} />
          </button>
        </div>
      )}
    </div>
  );
}