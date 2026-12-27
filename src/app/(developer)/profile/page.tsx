"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import {
  MapPin,
  Briefcase,
  Trash2,
  Shield,
  AlertTriangle,
  AlertCircle,
  Code2,
  Pencil,
  Save,
  X,
  FileText,
  Flame,
  Zap,
  ChevronDown,
  Upload,
  Share2,
  Clock,
  Camera,
  Award,
  TrendingUp,
  GraduationCap,
  Link2,
  Plus,
  Lock,
  Info,
} from "lucide-react";

import {
  getMyProfile,
  getVerificationHistory,
  disconnectGithub,
  deleteAccount,
  updateProfile,
  uploadProfilePhoto,
  uploadResume,
  getAutoApplyStatus,
  toggleAutoApply,
  getAutoApplyPreferences,
  saveAutoApplyPreferences,
  AutoApplyStatus,
} from "@/services/developer.service";
import { getVerificationCooldown } from "@/services/verification.service";
import { getMyBadges, Badge, BadgeCatalogEntry } from "@/services/badge.service";
import { getMyStreak, StreakSummary } from "@/services/streak.service";
import ScoreHistoryChart from "@/components/verification/ScoreHistoryChart";
import DeveloperNavbar from "../components/DeveloperNavbar";
import { ShareBadgeModal, ShareBadgeData } from "@/components/ShareBadgeModal";
import { ShareScoreModal } from "@/components/ShareScoreModal";
import CitySelect from "@/components/citySelect";
// Shared skill catalog + helpers (save the skills.ts file as src/lib/skills.ts)
import {
  findCatalogSkill,
  getSkillSuggestions,
  normalizeSkillList,
  resolveSkill,
} from "@/lib/skills";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Profile {
  name?: string;
  bio?: string;
  city?: string;
  current_role?: string;
  years_experience?: number;
  tech_stack?: string[];
  // Staged by the backend after the 7-day lock opens. Goes live only when the
  // next verification is completed.
  pending_tech_stack?: string[] | null;
  pending_resume_url?: string | null;
  trust_score?: number;
  github_username?: string;
  linkedin_url?: string;
  resume_url?: string;
  avatar_url?: string;
  job_status?: string;
  remote_ok?: boolean;
  notice_period_days?: number;
  resume_parsed_data?: {
    work_history?: { company: string; role: string; duration: string }[];
    education?: { degree: string; institution: string; year: string }[];
  };
}

interface SalaryRange {
  min: number;
  max: number;
}

type SkillOption = { label: string; value: string; custom?: boolean };

const JOB_STATUS_OPTIONS = [
  { value: "actively_looking", label: "Actively looking" },
  // { value: "open_to_opportunities", label: "Open to opportunities" },
  { value: "not_looking", label: "Not looking" },
];

const JOB_TYPES = ["full_time", "part_time", "contract", "internship"];

function jobStatusLabel(value: string | undefined) {
  return JOB_STATUS_OPTIONS.find((o) => o.value === value)?.label || "Not set";
}

function formatSalary(n: number) {
  return `₹${n.toLocaleString("en-IN")} LPA`;
}

function noticePeriodLabel(days: number | undefined) {
  if (days == null) return null;
  return days === 0 ? "Available immediately" : `${days}d notice period`;
}

function resolveBadgeRank(metadata?: Record<string, unknown>) {
  if (!metadata) return null;
  const rankValue = metadata.rank ?? metadata.position;
  return typeof rankValue === "number" ? rankValue : null;
}

function resolveBadgeFieldLabel(metadata?: Record<string, unknown>) {
  if (!metadata) return undefined;
  const fieldValue = metadata.field_label ?? metadata.field_of_work ?? metadata.field;
  return typeof fieldValue === "string" ? fieldValue : undefined;
}

// Number inputs change value when the mouse wheel scrolls over them while focused.
// Blurring on wheel stops accidental changes (e.g. notice period jumping to 0)
// and lets the page keep scrolling normally.
const preventWheelChange = (e: React.WheelEvent<HTMLInputElement>) => {
  e.currentTarget.blur();
};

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

        /* ================= THIS PAGE: profile ================= */
        .pp { min-height: 100vh; width: 100%; background: var(--gray1); overflow-x: hidden; }
        .pp-main { width: 100%; padding: 24px 16px 64px; }
        .pp-col { width: 100%; max-width: 720px; margin: 0 auto; min-width: 0; }
        .pp-center { display: flex; align-items: center; justify-content: center; min-height: calc(100vh - 68px); }
        .pp-notfound { padding: 24px 28px; font-size: 16px; font-weight: 600; color: var(--gray4); }
        .pp-hidden { display: none; }
        .pp-ico { width: 19px; height: 19px; }
        .pp button svg, .pp a svg { flex-shrink: 0; }
        @media (min-width: 768px) {
          .pp { display: flex; }
          .pp-main { flex: 1; min-width: 0; display: flex; justify-content: center; padding: 48px 28px 80px; }
          .pp-center { min-height: 100vh; }
        }

        /* Hero */
        .pp-hero { overflow: hidden; margin-bottom: 14px; }
        .pp-banner { position: relative; height: 116px; overflow: hidden; background: linear-gradient(120deg, #FFDCCB 0%, #FFEBDD 48%, #FFE4BC 100%); }
        .pp-blob { position: absolute; border-radius: 50%; background: rgba(255,255,255,.45); }
        .pp-blob-1 { right: -36px; top: -44px; width: 176px; height: 176px; }
        .pp-blob-2 { right: 110px; bottom: -56px; width: 128px; height: 128px; background: rgba(255,255,255,.3); }
        .pp-edit-btn { position: absolute; top: 16px; right: 16px; display: inline-flex; align-items: center; gap: 7px; height: 40px; padding: 0 16px; border: 0; border-radius: 999px;
          background: #fff; color: var(--ink); font-family: var(--font); font-size: 14.5px; font-weight: 700; cursor: pointer; box-shadow: 0 6px 16px -8px rgba(17,17,26,.35);
          transition: transform .18s var(--ease), box-shadow .2s; }
        .pp-edit-btn:hover { box-shadow: 0 10px 22px -10px rgba(17,17,26,.45); }
        .pp-edit-btn:active { transform: scale(.96); }
        .pp-editing { position: absolute; top: 16px; right: 16px; display: inline-flex; align-items: center; height: 40px; padding: 0 16px; border-radius: 999px;
          background: rgba(255,255,255,.72); color: var(--ink); font-size: 14.5px; font-weight: 700; -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
        .pp-hero-body { padding: 0 28px 28px; }
        .pp-av { position: relative; width: 96px; height: 96px; margin-top: -48px; border-radius: 30px; border: 4px solid #fff; background: var(--grad); display: grid; place-items: center;
          overflow: hidden; cursor: pointer; box-shadow: var(--sh-1); }
        .pp-av-img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .pp-av-init { color: #fff; font-size: 30px; font-weight: 800; letter-spacing: -.02em; }
        .pp-av-busy { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(17,17,26,.4); color: #fff; }
        .pp-av-hover { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(17,17,26,.35); color: #fff; opacity: 0; transition: opacity .2s; }
        .pp-av:hover .pp-av-hover { opacity: 1; }
        @media (hover: none) {
          .pp-av-hover { inset: auto 5px 5px auto; width: 30px; height: 30px; border-radius: 50%; background: rgba(17,17,26,.62); opacity: 1; }
          .pp-av-hover svg { width: 15px; height: 15px; }
        }
        .pp-spin-w { width: 20px; height: 20px; border-radius: 50%; border: 2.5px solid currentColor; border-top-color: transparent; animation: ppSpin .7s linear infinite; }
        @keyframes ppSpin { to { transform: rotate(360deg); } }
        .pp-av-err { margin-top: 10px; font-size: 14px; font-weight: 600; color: #C2412D; }

        .pp-id { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-top: 14px; }
        .pp-id-main { flex: 1; min-width: 0; }
        .pp-name { font-size: 28px; font-weight: 700; letter-spacing: -.03em; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .pp-role { font-size: 16.5px; color: var(--gray4); margin-top: 2px; }
        .pp-pills { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
        .pp-pill { display: inline-flex; align-items: center; gap: 5px; height: 32px; padding: 0 12px; border-radius: 999px; background: var(--gray1); color: var(--ink);
          font-size: 14px; font-weight: 600; white-space: nowrap; }
        .pp-pill svg { color: var(--gray4); flex-shrink: 0; }
        .pp-pill.warm { background: #FFF0E6; color: #B8461F; }
        .pp-pill.warm svg { color: var(--coral-d); }
        .pp-cap { text-transform: capitalize; }

        .pp-score { display: flex; flex-direction: column; align-items: center; gap: 8px; flex-shrink: 0; }
        .pp-ring { display: flex; flex-direction: column; align-items: center; gap: 4px; flex-shrink: 0; }
        .pp-ring-box { position: relative; }
        .pp-ring-svg { width: 100%; height: 100%; display: block; transform: rotate(-90deg); }
        .pp-ring-track { stroke: #F3ECE4; }
        .pp-ring-bar { transition: stroke-dashoffset .7s var(--ease); animation: ppRing 1.1s .2s var(--ease) backwards; }
        @keyframes ppRing { from { stroke-dashoffset: var(--pp-circ); } }
        .pp-ring-num { position: absolute; inset: 0; display: grid; place-items: center; font-size: 22px; font-weight: 800; letter-spacing: -.03em; font-variant-numeric: tabular-nums; }
        .pp-ring-label { font-size: 12.5px; font-weight: 700; color: var(--gray4); white-space: nowrap; }
        .pp-share-mini { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border: 0; border-radius: 999px; background: #fff;
          box-shadow: inset 0 0 0 1.5px var(--gray2); color: var(--ink); font-family: var(--font); font-size: 13.5px; font-weight: 700; cursor: pointer; transition: box-shadow .2s; }
        .pp-share-mini:hover { box-shadow: inset 0 0 0 1.5px var(--ink); }

        /* Form fields */
        .pp-stack { display: flex; flex-direction: column; gap: 14px; }
        .pp-label { display: block; font-size: 14px; font-weight: 600; color: var(--gray4); margin-bottom: 6px; }
        .pp-input { display: block; width: 100%; height: 50px; padding: 0 16px; border: 0; border-radius: 16px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-family: var(--font); font-size: 16px; font-weight: 600; color: var(--ink); outline: none; text-overflow: ellipsis; transition: box-shadow .2s, background .2s; }
        .pp-input::placeholder { color: var(--gray4); opacity: .7; font-weight: 400; }
        .pp-input:hover { box-shadow: inset 0 0 0 1.5px var(--gray3); }
        .pp-input:focus { box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .pp-input[type=number] { -moz-appearance: textfield; }
        .pp-input[type=number]::-webkit-inner-spin-button, .pp-input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        .pp-ta { height: auto; min-height: 104px; padding: 13px 16px; line-height: 1.5; resize: none; font-weight: 500; }
        .pp-input-locked, .pp-input-locked:hover { padding-left: 44px; background: var(--gray1); box-shadow: none; cursor: not-allowed; }
        .pp-input-rupee { padding-left: 34px; }
        .pp-input-mt { margin-top: 6px; }
        .pp-input-err, .pp-input-err:hover { box-shadow: inset 0 0 0 2px #E0533D; }
        .pp-input-err:focus { box-shadow: inset 0 0 0 2px #E0533D, 0 0 0 4px rgba(224,83,61,.15); }
        .pp-grid3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin-top: 14px; }
        .pp-grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        .pp-divide { margin-top: 22px; padding-top: 22px; border-top: 1px solid var(--gray1); }
        .pp-chips { display: flex; flex-wrap: wrap; gap: 8px; }
        .pp-chip { height: 40px; padding: 0 16px; border: 0; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2); color: var(--ink);
          font-family: var(--font); font-size: 15px; font-weight: 600; cursor: pointer; transition: background .2s, color .2s, box-shadow .2s, transform .18s var(--ease); }
        .pp-chip:hover { box-shadow: inset 0 0 0 1.5px var(--gray3); }
        .pp-chip:active { transform: scale(.96); }
        .pp-chip.on { background: var(--ink); color: #fff; box-shadow: none; }
        .pp-hint { font-size: 14px; color: var(--gray4); margin-top: 8px; }
        .pp-setting { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-top: 18px; padding: 16px 18px; border-radius: 18px; background: var(--gray1); }
        .pp-setting-t { font-size: 16px; font-weight: 700; }
        .pp-setting-s { font-size: 14px; color: var(--gray4); margin-top: 2px; line-height: 1.45; }
        .pp-toggle { position: relative; width: 52px; height: 32px; flex-shrink: 0; border: 0; border-radius: 999px; background: #DAD4CC; cursor: pointer; transition: background .25s var(--ease); }
        .pp-toggle.on { background: var(--ink); }
        .pp-toggle:disabled { opacity: .5; cursor: not-allowed; }
        .pp-knob { position: absolute; top: 3px; left: 3px; width: 26px; height: 26px; border-radius: 50%; background: #fff; box-shadow: 0 2px 6px rgba(17,17,26,.22);
          transition: transform .28s cubic-bezier(.34, 1.4, .64, 1); }
        .pp-toggle.on .pp-knob { transform: translateX(20px); }
        .pp-mt20 { margin-top: 20px; }
        .pp-mt16 { margin-top: 16px; }
        .pp-mt8 { margin-top: 8px; }
        .pp-bio { font-size: 16px; color: var(--gray4); line-height: 1.6; margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--gray1); }

        /* Quick stats */
        .pp-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 14px; }
        .pp-stat { display: flex; flex-direction: column; padding: 18px; min-width: 0; }
        .pp-stat-ico { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; margin-bottom: 14px; background: #FFF0E4; color: var(--coral-d); }
        .pp-stat-val { font-size: 28px; font-weight: 800; letter-spacing: -.03em; line-height: 1.1; font-variant-numeric: tabular-nums; }
        .pp-stat-label { font-size: 14.5px; font-weight: 600; margin-top: 4px; }
        .pp-stat-hint { font-size: 13px; color: var(--gray4); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

        /* Section cards */
        .pp-sec { padding: 24px; margin-bottom: 14px; transition: box-shadow .3s, background .3s; }
        .pp-sec.is-flagged { background: #FFFBFA; box-shadow: 0 0 0 2px #E0533D, 0 0 0 7px rgba(224,83,61,.14), var(--sh-1); }
        .pp-sec-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin-bottom: 18px; }
        .pp-sec-head > :not(.pp-sec-title) { margin-left: auto; }
        .pp-sec-title { display: flex; align-items: center; gap: 12px; min-width: 0; flex: 1 1 160px; }
        .pp-sec-ico { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--ink); }
        .pp-sec-txt { min-width: 0; }
        .pp-sec-txt h3, .pp-h3 { font-size: 18px; font-weight: 700; letter-spacing: -.01em; line-height: 1.25; }
        .pp-sec-txt p, .pp-sub { font-size: 14.5px; color: var(--gray4); margin-top: 2px; line-height: 1.4; }
        .pp-tag { display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 11px; border-radius: 999px; font-size: 13px; font-weight: 700; white-space: nowrap; flex-shrink: 0; }
        .pp-tag-lock { background: var(--gray1); color: var(--gray4); }
        .pp-tag-req { background: #FFF0E6; color: #B8461F; }

        /* Profile strength */
        .pp-strength-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
        .pp-strength-num { flex-shrink: 0; font-size: 32px; font-weight: 800; letter-spacing: -.04em; line-height: 1; font-variant-numeric: tabular-nums; }
        .pp-bar { height: 10px; border-radius: 999px; background: var(--gray1); overflow: hidden; }
        .pp-bar-fill { height: 100%; border-radius: 999px; background: var(--grad-90); transition: width .7s var(--ease); animation: ppGrow 1s .25s var(--ease) backwards; }
        @keyframes ppGrow { from { width: 0; } }
        .pp-missing { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 16px; }
        .pp-missing-label { font-size: 14px; font-weight: 600; color: var(--gray4); margin-right: 2px; }
        .pp-missing-chip { display: inline-flex; align-items: center; height: 30px; padding: 0 12px; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-size: 13.5px; font-weight: 600; }

        /* Notes */
        .pp-note { display: flex; align-items: flex-start; gap: 14px; margin-bottom: 16px; padding: 16px; border-radius: 18px; background: var(--gray1); }
        .pp-note-ico { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; flex-shrink: 0; background: #fff; color: var(--gray4); box-shadow: var(--sh-0); }
        .pp-note-body { min-width: 0; }
        .pp-note-t { font-size: 15.5px; font-weight: 700; }
        .pp-note-p { font-size: 14.5px; color: var(--gray4); line-height: 1.55; margin-top: 3px; }
        .pp-note.info { background: #EEF4FF; }
        .pp-note.info .pp-note-ico { color: #2563EB; }
        .pp-inline-link { font-weight: 700; color: var(--coral-d); text-decoration: none; white-space: nowrap; }
        .pp-inline-link:hover { text-decoration: underline; }
        .pp-inline-note { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 16px; padding: 12px 14px; border-radius: 16px; font-size: 14.5px; line-height: 1.5; }
        .pp-inline-note svg { flex-shrink: 0; margin-top: 2px; }
        .pp-inline-note.info { background: #EEF4FF; color: var(--gray4); }
        .pp-inline-note.info svg { color: #2563EB; }
        .pp-inline-note.amber { background: #FFF1DC; color: #B45309; font-weight: 600; }
        .pp-error { margin-bottom: 16px; font-size: 14px; font-weight: 600; color: #C2412D; }

        /* Skills */
        .pp-skills { display: flex; flex-wrap: wrap; gap: 8px; }
        .pp-skill { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 14px; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-size: 14.5px; font-weight: 600; color: var(--ink); animation: ppPop .25s var(--ease) backwards; }
        .pp-skill-sm { height: 32px; padding: 0 12px; font-size: 14px; }
        .pp-skill-x { display: grid; place-items: center; width: 22px; height: 22px; margin-right: -6px; border: 0; border-radius: 50%; background: var(--gray1); color: var(--gray4);
          cursor: pointer; transition: background .15s, color .15s; }
        .pp-skill-x:hover { background: #FCEDEA; color: #C2412D; }
        .pp-muted { font-size: 14.5px; color: var(--gray4); }
        .pp-pending { margin-top: 12px; font-size: 14px; color: var(--gray4); line-height: 1.5; }
        .pp-add-row { display: flex; align-items: flex-start; gap: 10px; margin-top: 16px; }
        .pp-add-input { position: relative; flex: 1; min-width: 0; }
        .pp-lock-ico { position: absolute; left: 16px; top: 50%; z-index: 1; width: 17px; height: 17px; transform: translateY(-50%); color: var(--gray4); pointer-events: none; }
        .pp-add-btn { height: 50px; padding: 0 22px; flex-shrink: 0; border: 0; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2); color: var(--ink);
          font-family: var(--font); font-size: 15.5px; font-weight: 700; cursor: pointer; transition: box-shadow .2s, transform .18s var(--ease); }
        .pp-add-btn:hover:not(:disabled) { box-shadow: inset 0 0 0 1.5px var(--ink); }
        .pp-add-btn:active:not(:disabled) { transform: scale(.96); }
        .pp-add-btn:disabled { background: var(--gray2); box-shadow: none; color: var(--gray4); cursor: not-allowed; }
        .pp-sugg { position: absolute; left: 0; right: 0; top: calc(100% + 8px); z-index: 20; max-height: 272px; overflow-y: auto; list-style: none; padding: 6px; border-radius: 18px;
          background: #fff; box-shadow: var(--sh-2); animation: ppDrop .18s var(--ease); }
        @keyframes ppDrop { from { opacity: 0; transform: translateY(-6px); } }
        .pp-sugg-item { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; padding: 8px 12px; border-radius: 12px;
          cursor: pointer; font-size: 15.5px; transition: background .12s; }
        .pp-sugg-item.on { background: var(--gray1); }
        .pp-sugg-item + .pp-sugg-item.custom { margin-top: 5px; }
        .pp-sugg-item + .pp-sugg-item.custom::before { content: ''; position: absolute; top: -3px; left: 12px; right: 12px; height: 1px; background: var(--gray2); }
        .pp-sugg-label { font-weight: 600; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .pp-sugg-custom { display: flex; align-items: center; gap: 8px; min-width: 0; color: var(--gray4); }
        .pp-sugg-custom svg { flex-shrink: 0; color: var(--ink); }
        .pp-sugg-text { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .pp-sugg-strong { font-weight: 700; color: var(--ink); }
        .pp-kbd { flex-shrink: 0; display: inline-flex; align-items: center; height: 22px; padding: 0 7px; border-radius: 6px; background: #fff; box-shadow: inset 0 0 0 1px var(--gray2);
          font-size: 12px; font-weight: 700; color: var(--gray4); }
        .pp-err-row { display: flex; align-items: flex-start; gap: 8px; margin-top: 12px; font-size: 14px; font-weight: 600; color: #C2412D; line-height: 1.45; }
        .pp-err-row svg { flex-shrink: 0; margin-top: 1px; }

        /* Verification */
        .pp-verify { padding: 22px 24px; margin-bottom: 14px; }
        .pp-verify-row { display: flex; align-items: center; flex-wrap: wrap; gap: 14px 16px; }
        .pp-verify-ico { width: 52px; height: 52px; border-radius: 17px; display: grid; place-items: center; flex-shrink: 0; background: #FFF0E4; color: var(--coral-d); }
        .pp-verify-txt { flex: 1 1 180px; min-width: 0; }
        .pp-verify-t { font-size: 18px; font-weight: 700; letter-spacing: -.01em; }
        .pp-verify-s { font-size: 14.5px; color: var(--gray4); margin-top: 2px; line-height: 1.45; }
        .pp-verify-act { display: flex; align-items: center; gap: 8px; flex-shrink: 0; margin-left: auto; }

        /* Auto-apply */
        .pp-aa-status { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border-radius: 16px; background: var(--gray1); }
        .pp-aa-dot { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; background: var(--gray3); }
        .pp-aa-text { font-size: 15.5px; font-weight: 600; color: var(--gray4); }
        .pp-aa-status.on { background: #E7F8F0; }
        .pp-aa-status.on .pp-aa-dot { background: #10B981; box-shadow: 0 0 0 4px rgba(16,185,129,.18); }
        .pp-aa-status.on .pp-aa-text { color: #047857; }
        .pp-salary { margin-top: 16px; padding: 16px 18px; border-radius: 18px; background: var(--gray1); }
        .pp-salary-l { font-size: 13.5px; font-weight: 600; color: var(--gray4); }
        .pp-salary-v { margin-top: 2px; font-size: 19px; font-weight: 800; letter-spacing: -.02em; }
        .pp-aa-edit { display: flex; flex-direction: column; gap: 24px; margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--gray1); }
        .pp-esh { margin-bottom: 12px; }
        .pp-esh-t { font-size: 16px; font-weight: 700; }
        .pp-esh-s { font-size: 14px; color: var(--gray4); margin-top: 2px; }
        .pp-rupee { position: relative; }
        .pp-rupee-sign { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); font-size: 16px; font-weight: 600; color: var(--gray4); pointer-events: none; user-select: none; }

        /* Streak & badges */
        .pp-streak { display: flex; align-items: center; gap: 14px; margin-bottom: 18px; padding: 16px; border-radius: 18px; background: #FFF5EE; }
        .pp-streak-ico { width: 48px; height: 48px; border-radius: 15px; display: grid; place-items: center; flex-shrink: 0; background: #fff; color: var(--coral); box-shadow: var(--sh-0); }
        .pp-streak-t { font-size: 16.5px; font-weight: 700; }
        .pp-streak-s { font-size: 14px; color: var(--gray4); margin-top: 2px; line-height: 1.45; }
        .pp-badges { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
        .pp-badge { position: relative; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 16px 10px 14px; border: 0; border-radius: 20px; text-align: center;
          font-family: var(--font); color: var(--ink); cursor: pointer; box-shadow: inset 0 0 0 1px rgba(17,17,26,.05); transition: transform .2s var(--ease), box-shadow .2s; }
        .pp-badge:hover { transform: translateY(-2px); box-shadow: inset 0 0 0 1px rgba(17,17,26,.05), var(--sh-1); }
        .pp-badge:active { transform: scale(.97); }
        .pp-badge-share { position: absolute; right: 8px; top: 8px; opacity: 0; transform: scale(.9); transition: opacity .2s, transform .2s var(--ease); }
        .pp-badge-share span { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: rgba(255,255,255,.92); color: var(--ink); box-shadow: var(--sh-0); }
        .pp-badge:hover .pp-badge-share { opacity: 1; transform: none; }
        @media (hover: none) { .pp-badge-share { opacity: 1; transform: none; } }
        .pp-badge-img { width: 60px; height: 60px; border-radius: 18px; overflow: hidden; display: grid; place-items: center; background: rgba(255,255,255,.65); }
        .pp-badge-pic { width: 100%; height: 100%; object-fit: contain; display: block; }
        .pp-badge-txt { width: 100%; }
        .pp-badge-name { font-size: 14px; font-weight: 700; line-height: 1.3; }
        .pp-badge-count { font-size: 12.5px; color: var(--gray4); margin-top: 1px; }

        /* Resume + links rows */
        .pp-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
        .pp-mini-btn { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 14px; border: 0; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2);
          color: var(--ink); font-family: var(--font); font-size: 14px; font-weight: 700; text-decoration: none; white-space: nowrap; cursor: pointer; transition: box-shadow .2s; }
        .pp-mini-btn:hover:not(:disabled) { box-shadow: inset 0 0 0 1.5px var(--ink); }
        .pp-mini-btn:disabled { background: var(--gray2); box-shadow: none; color: var(--gray4); cursor: not-allowed; }
        .pp-block + .pp-block { margin-top: 22px; }
        .pp-block-label { margin-bottom: 10px; font-size: 14px; font-weight: 700; color: var(--gray4); }
        .pp-rows { display: flex; flex-direction: column; gap: 8px; }
        .pp-row { display: flex; align-items: center; gap: 12px; padding: 14px; border-radius: 18px; background: var(--gray1); }
        .pp-row-between { justify-content: space-between; }
        .pp-row-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
        .pp-row-ico { width: 40px; height: 40px; border-radius: 13px; display: grid; place-items: center; flex-shrink: 0; background: #fff; color: var(--gray4); box-shadow: var(--sh-0); }
        .pp-row-body { min-width: 0; }
        .pp-grow { flex: 1; }
        .pp-row-t { font-size: 16px; font-weight: 700; }
        .pp-row-s { font-size: 14px; color: var(--gray4); margin-top: 1px; }
        .pp-row-k { font-size: 13.5px; font-weight: 600; color: var(--gray4); }
        .pp-link-val { display: inline-block; font-size: 16px; font-weight: 700; color: var(--ink); text-decoration: none; }
        a.pp-link-val:hover { color: var(--coral-d); }
        .pp-brand-ico { width: 19px; height: 19px; color: var(--ink); }
        .pp-li { color: #0A66C2; }
        .pp-danger-soft { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 14px; flex-shrink: 0; border: 0; border-radius: 999px; background: #FCEDEA; color: #C2412D;
          font-family: var(--font); font-size: 14px; font-weight: 700; cursor: pointer; transition: background .2s; }
        .pp-danger-soft:hover { background: #F9DCD6; }

        /* Save bar */
        .pp-savebar { position: sticky; bottom: 16px; bottom: calc(16px + env(safe-area-inset-bottom)); z-index: 10; display: flex; flex-wrap: wrap; align-items: center; gap: 10px;
          margin-bottom: 14px; padding: 14px; border-radius: 24px; background: rgba(255,255,255,.92); -webkit-backdrop-filter: saturate(1.6) blur(18px); backdrop-filter: saturate(1.6) blur(18px);
          box-shadow: var(--sh-2); }
        .pp-save:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; }
        .pp-btn-soft { background: var(--gray1); color: var(--ink); }
        .pp-btn-soft:hover { background: var(--gray2); }
        .pp-btn-soft:disabled { opacity: .6; cursor: not-allowed; }
        .pp-save-err { margin-left: 4px; font-size: 14px; font-weight: 600; color: #C2412D; }

        /* Danger zone */
        .pp-dz { overflow: hidden; }
        .pp-dz-head { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 22px 24px; border: 0; background: none; text-align: left;
          font-family: var(--font); color: var(--ink); cursor: pointer; }
        .pp-dz-left { display: flex; align-items: center; gap: 12px; }
        .pp-dz-ico { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; flex-shrink: 0; background: #FCEDEA; color: #C2412D; }
        .pp-dz-t { font-size: 17px; font-weight: 700; color: #C2412D; }
        .pp-dz-s { font-size: 14px; color: var(--gray4); margin-top: 1px; }
        .pp-dz-chev { flex-shrink: 0; color: #C2412D; transition: transform .22s var(--ease); }
        .pp-dz-chev.open { transform: rotate(180deg); }
        .pp-dz-body { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .25s var(--ease); }
        .pp-dz-body.open { grid-template-rows: 1fr; }
        .pp-dz-clip { overflow: hidden; }
        .pp-dz-inner { margin: 0 24px; padding: 18px 0 22px; border-top: 1px solid #F6E1DC; }
        .pp-dz-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
        .pp-dz-rt { font-size: 16px; font-weight: 700; }
        .pp-dz-rs { font-size: 14px; color: var(--gray4); margin-top: 2px; }

        /* Confirm pop-up: bottom sheet on phones, centred on laptop */
        .pp-modal { position: fixed; inset: 0; z-index: 200; display: flex; align-items: flex-end; justify-content: center; padding: 0 12px calc(12px + env(safe-area-inset-bottom)); }
        .pp-scrim { position: absolute; inset: 0; background: rgba(17,17,26,.4); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: ppFade .2s ease; }
        .pp-sheet { position: relative; width: 100%; max-width: 400px; padding: 24px; border-radius: 28px; background: #fff; box-shadow: var(--sh-2); animation: ppSheet .32s var(--ease); }
        .pp-sheet-ico { width: 48px; height: 48px; border-radius: 15px; display: grid; place-items: center; margin-bottom: 16px; background: #FFF0E4; color: var(--coral-d); }
        .pp-sheet-ico.danger { background: #FCEDEA; color: #C2412D; }
        .pp-sheet h3 { font-size: 21px; font-weight: 700; letter-spacing: -.02em; }
        .pp-sheet p { margin: 6px 0 22px; font-size: 15.5px; color: var(--gray4); line-height: 1.5; }
        .pp-sheet-act { display: flex; gap: 10px; }
        .pp-sheet-act .an-btn { flex: 1; height: 50px; padding: 0 16px; }
        .pp-btn-danger { background: #E0533D; color: #fff; }
        .pp-btn-danger:hover { background: #C9442F; }
        .pp-sheet-act .an-btn:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; }
        @keyframes ppSheet { from { opacity: 0; transform: translateY(24px); } }
        @keyframes ppFade { from { opacity: 0; } }
        @media (min-width: 640px) { .pp-modal { align-items: center; padding: 24px; } }

        /* Loading skeleton */
        .pp-sk { border-radius: 999px; background: linear-gradient(90deg, var(--gray1) 25%, #EFE9E2 50%, var(--gray1) 75%); background-size: 200% 100%; animation: ppShim 1.2s linear infinite; }
        @keyframes ppShim { from { background-position: 200% 0; } to { background-position: -200% 0; } }
        .pp-sk-banner { background: linear-gradient(90deg, #FBE7DB 25%, #FDF0E6 50%, #FBE7DB 75%); background-size: 200% 100%; animation: ppShim 1.4s linear infinite; }
        .pp-sk-av { width: 96px; height: 96px; margin-top: -48px; border-radius: 30px; border: 4px solid #fff; }
        .pp-sk-l1 { width: 38%; height: 18px; margin-top: 18px; }
        .pp-sk-l2 { width: 26%; height: 13px; margin-top: 12px; }
        .pp-sk-tile { height: 132px; }
        .pp-sk-card { height: 168px; }

        /* Motion: cards settle in one after another, skills pop */
        @keyframes ppIn { from { opacity: 0; transform: translateY(14px); } }
        @keyframes ppPop { from { opacity: 0; transform: scale(.85); } }
        .pp-col > * { animation: ppIn .45s var(--ease) backwards; }
        .pp-col > :nth-child(2) { animation-delay: .05s; }
        .pp-col > :nth-child(3) { animation-delay: .1s; }
        .pp-col > :nth-child(4) { animation-delay: .15s; }
        .pp-col > :nth-child(5) { animation-delay: .2s; }
        .pp-col > :nth-child(6) { animation-delay: .25s; }
        .pp-col > :nth-child(7) { animation-delay: .3s; }
        .pp-col > :nth-child(n+8) { animation-delay: .35s; }

        @media (max-width: 1000px) {
          .pp-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .pp-badges { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        }
        @media (max-width: 640px) {
          .pp-banner { height: 96px; }
          .pp-edit-btn, .pp-editing { top: 12px; right: 12px; height: 36px; padding: 0 14px; font-size: 14px; }
          .pp-hero-body { padding: 0 18px 22px; }
          .pp-av { width: 84px; height: 84px; margin-top: -42px; border-radius: 26px; }
          .pp-av-init { font-size: 26px; }
          .pp-id { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 12px; align-items: start; }
          .pp-id-main { display: contents; }
          .pp-id-text { grid-column: 1; grid-row: 1; align-self: center; min-width: 0; }
          .pp-name { font-size: 23px; }
          .pp-pills { grid-column: 1 / -1; grid-row: 2; }
          .pp-stack { grid-column: 1 / -1; }
          .pp-score { grid-column: 2; grid-row: 1; }
          .pp-role { font-size: 15.5px; }
          .pp-pill { height: 30px; padding: 0 11px; font-size: 13.5px; }
          .pp-grid3 { grid-template-columns: 1fr; }
          .pp-setting { padding: 14px 16px; }
          .pp-stats { gap: 10px; }
          .pp-stat { padding: 14px; border-radius: 20px; }
          .pp-stat-ico { width: 40px; height: 40px; border-radius: 12px; margin-bottom: 12px; }
          .pp-stat-val { font-size: 24px; }
          .pp-stat-label { font-size: 14px; }
          .pp-sec { padding: 18px 16px; border-radius: 20px; }
          .pp-sec-head { margin-bottom: 16px; }
          .pp-sec-ico { width: 40px; height: 40px; border-radius: 13px; }
          .pp-sec-txt h3, .pp-h3 { font-size: 17px; }
          .pp-strength-num { font-size: 28px; }
          .pp-verify { padding: 18px 16px; border-radius: 20px; }
          .pp-verify-ico { width: 46px; height: 46px; border-radius: 15px; }
          .pp-verify-t { font-size: 17px; }
          .pp-verify-act { width: 100%; }
          .pp-verify-act .an-btn { flex: 1; padding: 0 14px; }
          .pp-badges { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
          .pp-note { gap: 12px; padding: 14px; }
          .pp-row { padding: 12px; }
          .pp-add-btn { padding: 0 18px; }
          .pp-dz { border-radius: 20px; }
          .pp-dz-head { padding: 18px 16px; }
          .pp-dz-inner { margin: 0 16px; padding: 16px 0 18px; }
          .pp-dz-row { flex-wrap: wrap; }
          .pp-hero { border-radius: 22px; }
          .pp-savebar { padding: 12px; border-radius: 22px; bottom: calc(12px + env(safe-area-inset-bottom)); }
          .pp-savebar .an-btn { flex: 1; height: 50px; padding: 0 16px; }
          .pp-save-err { width: 100%; margin-left: 0; }
        }
        @media (max-width: 380px) {
          .pp-hero-body { padding: 0 16px 20px; }
          .pp-name { font-size: 21px; }
          .pp-id { column-gap: 10px; }
          .pp-sec { padding: 16px 14px; }
          .pp-stat-val { font-size: 22px; }
          .pp-stat-hint { white-space: normal; }
          .pp-verify-act { flex-wrap: wrap; }
          .pp-grid2 { gap: 10px; }
          .pp-actions { flex-wrap: wrap; }
          .pp-row-between { flex-wrap: wrap; }
          .pp-badge-name { font-size: 13.5px; }
          .pp-edit-btn { padding: 0 12px; }
        }
`;

// ── Score ring ────────────────────────────────────────────────────────────────

function ScoreRing({ score, size = 76 }: { score: number; size?: number }) {
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (Math.max(0, Math.min(100, score)) / 100) * circ;

  return (
    <div className="pp-ring">
      <div className="pp-ring-box" style={{ width: size, height: size }}>
        <svg className="pp-ring-svg" viewBox={`0 0 ${size} ${size}`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            strokeWidth={stroke}
            fill="none"
            className="pp-ring-track"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            strokeWidth={stroke}
            fill="none"
            stroke="url(#scoreGrad)"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            className="pp-ring-bar"
            style={{ "--pp-circ": `${circ}px` } as React.CSSProperties}
          />
          <defs>
            <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FF6B4D" />
              <stop offset="100%" stopColor="#FFB347" />
            </linearGradient>
          </defs>
        </svg>
        <div className="pp-ring-num">
          <span>{score}</span>
        </div>
      </div>
      <span className="pp-ring-label">Antyl Score</span>
    </div>
  );
}

// ── Confirm modal ─────────────────────────────────────────────────────────────

type ConfirmState = {
  open: boolean;
  title: string;
  description: string;
  cta: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
};

const CONFIRM_CLOSED: ConfirmState = {
  open: false,
  title: "",
  description: "",
  cta: "",
  onConfirm: async () => {},
};

function ConfirmModal({ state, onClose }: { state: ConfirmState; onClose: () => void }) {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!state.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [state.open, onClose]);

  if (!state.open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="pp-modal"
    >
      <div className="pp-scrim" onClick={onClose} />
      <div className="pp-sheet">
        <div
          className={`pp-sheet-ico ${
            state.danger ? "danger" : ""
          }`}
        >
          <AlertTriangle size={22} strokeWidth={2.2} />
        </div>
        <h3>{state.title}</h3>
        <p>{state.description}</p>
        <div className="pp-sheet-act">
          <button
            type="button"
            onClick={onClose}
            className="an-btn pp-btn-soft"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await state.onConfirm();
              } finally {
                setBusy(false);
                onClose();
              }
            }}
            className={`an-btn ${
              state.danger ? "pp-btn-danger" : "an-btn-primary"
            }`}
          >
            {busy ? "Working…" : state.cta}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Brand icons ───────────────────────────────────────────────────────────────

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
    </svg>
  );
}

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M20.447 20.452h-3.555v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667h-3.554V9h3.414v1.561h.049c.476-.9 1.637-1.851 3.369-1.851 3.602 0 4.268 2.37 4.268 5.451v6.291zm-14.692-11.9c-1.146 0-2.075-.931-2.075-2.078 0-1.15.929-2.08 2.075-2.08 1.146 0 2.075.93 2.075 2.08 0 1.147-.929 2.078-2.075 2.078zm1.777 11.9H4.0V9h3.532v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.226.792 24 1.771 24h20.451C23.202 24 24 23.226 24 22.271V1.729C24 .774 23.202 0 22.225 0z" />
    </svg>
  );
}

function LinkedInLink({ url }: { url: string | undefined }) {
  if (!url) return <p className="pp-link-val">Not added</p>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="pp-link-val"
    >
      View profile
    </a>
  );
}

function GitHubLink({ username }: { username?: string }) {
  if (!username) return <p className="pp-link-val">Not connected</p>;
  return (
    <a
      href={`https://github.com/${username}`}
      target="_blank"
      rel="noopener noreferrer"
      className="pp-link-val"
    >
      @{username}
    </a>
  );
}

// ── Layout helpers ────────────────────────────────────────────────────────────

function SectionCard({
  icon: Icon,
  title,
  subtitle,
  action,
  children,
  sectionRef,
  highlight,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  // Used to scroll a specific section into view (e.g. when a required field is missing).
  sectionRef?: React.Ref<HTMLElement>;
  // Draws a red outline around the card to flag a problem inside it.
  highlight?: boolean;
}) {
  return (
    <section
      ref={sectionRef}
      className={`an-card pp-sec ${
        highlight
          ? "is-flagged"
          : ""
      }`}
    >
      <div className="pp-sec-head">
        <div className="pp-sec-title">
          <div className="pp-sec-ico">
            <Icon className="pp-ico" />
          </div>
          <div className="pp-sec-txt">
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="an-card pp-stat">
      <div className="pp-stat-ico">
        <Icon className="pp-ico" />
      </div>
      <p className="pp-stat-val">
        {value}
      </p>
      <p className="pp-stat-label">{label}</p>
      {hint && <p className="pp-stat-hint">{hint}</p>}
    </div>
  );
}

function Pill({
  children,
  tone = "gray",
}: {
  children: React.ReactNode;
  tone?: "gray" | "orange";
}) {
  return (
    <span
      className={`pp-pill ${
        tone === "orange" ? "warm" : ""
      }`}
    >
      {children}
    </span>
  );
}

// Section header used inside the unified edit form
function EditSectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="pp-esh">
      <p className="pp-esh-t">{title}</p>
      {subtitle && <p className="pp-esh-s">{subtitle}</p>}
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      disabled={disabled}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`pp-toggle ${
        checked ? "on" : ""
      }`}
    >
      <span className="pp-knob" />
    </button>
  );
}

// ── Input style ───────────────────────────────────────────────────────────────

const inputCls = "pp-input";

const MAX_PHOTO_SIZE = 0.2 * 1024 * 1024; // 200kb
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

const MAX_RESUME_SIZE = 0.1 * 1024 * 1024; // 100kb, matches backend limit
const ALLOWED_RESUME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

// ── Page ──────────────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [history, setHistory] = useState<{ score: number; date: string }[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [badgeCatalog, setBadgeCatalog] = useState<Record<string, BadgeCatalogEntry>>({});
  const [streak, setStreak] = useState<StreakSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState<ConfirmState>(CONFIRM_CLOSED);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  // Time left until the next verification opens. While > 0, tech stack and
  // resume are locked (the backend enforces this too and answers 423).
  const [cooldown, setCooldown] = useState<{
    days: number;
    hours: number;
    locked: boolean;
    unlocks_at: string | null;
  }>({ days: 0, hours: 0, locked: false, unlocks_at: null });

  const [formData, setFormData] = useState({
    name: "",
    bio: "",
    city: "",
    current_role: "",
    years_experience: 0,
    linkedin_url: "",
    job_status: "",
    tech_stack: [] as string[],
    remote_ok: false,
    notice_period_days: 0,
  });

  // Auto-apply / match preferences — edited inline alongside the rest
  // of the profile instead of on a separate /settings/auto-apply page.
  const [autoApplyForm, setAutoApplyForm] = useState({
    min_similarity_score: 70,
    preferred_tech_stack: "", // comma-separated string while editing
    job_type: [] as string[],
    preferred_locations: [] as string[],
    salary_min: 0,
    salary_max: 0,
  });

  // Text box for adding a new skill to the tech stack while editing.
  const [skillInput, setSkillInput] = useState("");
  // Autocomplete dropdown state for the skill input.
  const [skillDropdownOpen, setSkillDropdownOpen] = useState(false);
  const [skillActiveIndex, setSkillActiveIndex] = useState(0);
  const skillBoxRef = useRef<HTMLDivElement>(null);
  const skillInputRef = useRef<HTMLInputElement>(null);

  // Tech stack is required: saving with no skills is blocked, the card is
  // highlighted and the page scrolls to it.
  const [techStackError, setTechStackError] = useState("");
  const techStackSectionRef = useRef<HTMLElement>(null);

  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [resumeUploading, setResumeUploading] = useState(false);
  const [resumeError, setResumeError] = useState("");
  const resumeInputRef = useRef<HTMLInputElement>(null);

  const [autoApply, setAutoApply] = useState<AutoApplyStatus | null>(null);
  const [autoApplyToggling, setAutoApplyToggling] = useState(false);
  const [salaryRange, setSalaryRange] = useState<SalaryRange | null>(null);
  const [matchPrefsSummary, setMatchPrefsSummary] = useState<{
    minScore: number;
    techStack: string[];
    jobTypes: string[];
    locations: string[];
  } | null>(null);
  const [sharedBadge, setSharedBadge] = useState<ShareBadgeData | null>(null);
  const [shareScoreOpen, setShareScoreOpen] = useState(false);

  // Danger zone starts collapsed so destructive actions aren't front-and-center.
  const [dangerZoneOpen, setDangerZoneOpen] = useState(false);

  // Derived lock state (plain values, no hooks, so safe before the early returns).
  const locked = cooldown.locked || cooldown.days > 0 || cooldown.hours > 0;
  const lockLabel =
    cooldown.days > 0
      ? `${cooldown.days}d ${cooldown.hours}h`
      : cooldown.hours > 0
      ? `${cooldown.hours}h`
      : "under 1h";
  const unlockDateLabel = cooldown.unlocks_at
    ? new Date(cooldown.unlocks_at).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
      })
    : null;

  useEffect(() => {
    async function loadProfile() {
      try {
        const [profileData, historyData, badgeData, streakData] = await Promise.all([
          getMyProfile(),
          getVerificationHistory(),
          getMyBadges(),
          getMyStreak(),
        ]);
        setProfile(profileData);
        setHistory(historyData);
        setBadges(badgeData.badges);
        setBadgeCatalog(badgeData.catalog);
        setStreak(streakData);
        setFormData({
          name: profileData.name || "",
          bio: profileData.bio || "",
          city: profileData.city || "",
          current_role: profileData.current_role || "",
          years_experience: profileData.years_experience || 0,
          linkedin_url: profileData.linkedin_url || "",
          job_status: profileData.job_status || "not_looking",
          // If a change is already staged, edit that instead of the live stack.
          tech_stack: profileData.pending_tech_stack ?? profileData.tech_stack ?? [],
          remote_ok: profileData.remote_ok || false,
          notice_period_days: profileData.notice_period_days ?? 0,
        });
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }

      // Own try/catch so a cooldown failure doesn't break the rest of the page.
      try {
        const c = await getVerificationCooldown();
        setCooldown({
          days: c.days ?? 0,
          hours: c.hours ?? 0,
          locked: !!c.locked,
          unlocks_at: c.unlocks_at ?? null,
        });
      } catch (error) {
        console.error(error);
      }

      try {
        const status = await getAutoApplyStatus();
        setAutoApply(status);
      } catch (error) {
        console.error(error);
      }

      // Separate try/catch: a brand-new user may not have saved
      // preferences yet, and that shouldn't break the rest of the page.
      try {
        const prefs = await getAutoApplyPreferences();
        if (prefs.salary_min || prefs.salary_max) {
          setSalaryRange({ min: prefs.salary_min, max: prefs.salary_max });
        }
        setMatchPrefsSummary({
          minScore: prefs.min_similarity_score ?? 70,
          techStack: prefs.preferred_tech_stack || [],
          jobTypes: prefs.job_type || [],
          locations: prefs.preferred_locations || [],
        });
        setAutoApplyForm({
          min_similarity_score: prefs.min_similarity_score ?? 70,
          preferred_tech_stack: (prefs.preferred_tech_stack || []).join(", "),
          job_type: prefs.job_type || [],
          preferred_locations: prefs.preferred_locations || [],
          salary_min: prefs.salary_min ?? 0,
          salary_max: prefs.salary_max ?? 0,
        });
      } catch (error) {
        console.error(error);
      }
    }
    loadProfile();
  }, []);

  // Close the skill suggestions when clicking anywhere outside the input box.
  useEffect(() => {
    if (!skillDropdownOpen) return;
    const onDown = (e: MouseEvent) => {
      if (skillBoxRef.current && !skillBoxRef.current.contains(e.target as Node)) {
        setSkillDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [skillDropdownOpen]);

  // Suggestions for the current text: known skills first (canonical spelling),
  // plus a "add as typed" row so custom skills are still possible.
  const skillOptions: SkillOption[] = useMemo(() => {
    const q = skillInput.trim();
    if (!q) return [];

    const options: SkillOption[] = getSkillSuggestions(q, formData.tech_stack).map((s) => ({
      label: s,
      value: s,
    }));

    const alreadyAdded = formData.tech_stack.some((t) => t.toLowerCase() === q.toLowerCase());
    const isKnownExact = !!findCatalogSkill(q);
    if (!alreadyAdded && !isKnownExact) {
      options.push({ label: q, value: q, custom: true });
    }
    return options;
  }, [skillInput, formData.tech_stack]);

  // Flags the Tech stack card and brings it into view.
  const flagMissingTechStack = () => {
    setTechStackError("Add at least one skill before saving. Recruiters match you on your tech stack.");
    setSaveError("Tech stack is required. Add at least one skill.");
    techStackSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    // Focus after the smooth scroll has had a moment to land.
    window.setTimeout(() => skillInputRef.current?.focus({ preventScroll: true }), 450);
  };

  const handleSave = async () => {
    if (!profile) return;
    setSaveError("");

    // While locked the tech stack can't change, so it's left out entirely.
    // Otherwise anything typed in the skill box but not yet added still counts.
    const pendingSkill = locked ? "" : skillInput.trim();
    const finalTechStack = locked
      ? profile.tech_stack || []
      : pendingSkill
      ? normalizeSkillList([...formData.tech_stack, pendingSkill])
      : formData.tech_stack;

    if (!locked && finalTechStack.length === 0) {
      flagMissingTechStack();
      return;
    }

    setTechStackError("");
    setSaving(true);
    try {
      const parsedTechStack = autoApplyForm.preferred_tech_stack
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { tech_stack: _omit, ...withoutStack } = formData;
      const payload = locked ? withoutStack : { ...formData, tech_stack: finalTechStack };

      await Promise.all([
        updateProfile(payload),
        saveAutoApplyPreferences({
          min_similarity_score: autoApplyForm.min_similarity_score,
          preferred_tech_stack: parsedTechStack,
          job_type: autoApplyForm.job_type,
          preferred_locations: autoApplyForm.preferred_locations,
          salary_min: autoApplyForm.salary_min,
          salary_max: autoApplyForm.salary_max,
        }),
      ]);

      // Live and pending tech stacks can now differ, so take the server's
      // version instead of merging the payload locally.
      const refreshed = await getMyProfile();
      setProfile(refreshed);
      setFormData((f) => ({
        ...f,
        tech_stack: refreshed.pending_tech_stack ?? refreshed.tech_stack ?? [],
      }));

      setSalaryRange({ min: autoApplyForm.salary_min, max: autoApplyForm.salary_max });
      setMatchPrefsSummary({
        minScore: autoApplyForm.min_similarity_score,
        techStack: parsedTechStack,
        jobTypes: autoApplyForm.job_type,
        locations: autoApplyForm.preferred_locations,
      });
      setSkillInput("");
      setSkillDropdownOpen(false);
      setIsEditing(false);
    } catch (error) {
      console.error(error);
      // Show the server's message so a 423 lock error is readable.
      setSaveError(error instanceof Error ? error.message : "Couldn't save changes. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    if (profile) {
      setFormData({
        name: profile.name || "",
        bio: profile.bio || "",
        city: profile.city || "",
        current_role: profile.current_role || "",
        years_experience: profile.years_experience || 0,
        linkedin_url: profile.linkedin_url || "",
        job_status: profile.job_status || "not_looking",
        tech_stack: profile.pending_tech_stack ?? profile.tech_stack ?? [],
        remote_ok: profile.remote_ok || false,
        notice_period_days: profile.notice_period_days ?? 0,
      });
    }
    if (matchPrefsSummary) {
      setAutoApplyForm({
        min_similarity_score: matchPrefsSummary.minScore,
        preferred_tech_stack: matchPrefsSummary.techStack.join(", "),
        job_type: matchPrefsSummary.jobTypes,
        preferred_locations: matchPrefsSummary.locations,
        salary_min: salaryRange?.min ?? 0,
        salary_max: salaryRange?.max ?? 0,
      });
    }
    setSkillInput("");
    setSkillDropdownOpen(false);
    setSkillActiveIndex(0);
    setTechStackError("");
    setSaveError("");
    setIsEditing(false);
  };

  const handleDisconnectGithub = async () => {
    await disconnectGithub();
    setProfile((p) => (p ? { ...p, github_username: undefined } : p));
  };

  const handleDeleteAccount = async () => {
    await deleteAccount();
    localStorage.removeItem("access_token");
    window.location.href = "/";
  };

  const handlePhotoClick = () => {
    if (avatarUploading) return;
    fileInputRef.current?.click();
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;

    setAvatarError("");

    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setAvatarError("Use a JPEG, PNG, or WEBP image");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_PHOTO_SIZE) {
      setAvatarError("Image must be under 200kb");
      e.target.value = "";
      return;
    }

    setAvatarUploading(true);
    try {
      const uploadedUrl = await uploadProfilePhoto(file);
      setProfile({ ...profile, avatar_url: uploadedUrl });
    } catch (error) {
      console.error(error);
      setAvatarError("Upload failed. Try again.");
    } finally {
      setAvatarUploading(false);
      e.target.value = "";
    }
  };

  const handleResumeClick = () => {
    if (resumeUploading || locked) return;
    resumeInputRef.current?.click();
  };

  const handleResumeChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;

    setResumeError("");

    if (!ALLOWED_RESUME_TYPES.includes(file.type)) {
      setResumeError("Use a PDF or DOCX file");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_RESUME_SIZE) {
      setResumeError("Resume must be under 100kb");
      e.target.value = "";
      return;
    }

    setResumeUploading(true);
    try {
      await uploadResume(file);
      // upload_resume awaits parsing before returning. For a verified user the
      // result is staged as pending_resume_*, so the live resume is unchanged
      // until the next verification completes.
      const refreshed = await getMyProfile();
      setProfile(refreshed);
    } catch (error) {
      console.error(error);
      // Show the server's message so a 423 lock or a parse failure is readable.
      setResumeError(error instanceof Error ? error.message : "Upload failed. Try again.");
    } finally {
      setResumeUploading(false);
      e.target.value = "";
    }
  };

  const handleToggleAutoApply = async () => {
    if (!autoApply || autoApplyToggling) return;
    setAutoApplyToggling(true);
    const next = !autoApply.is_enabled;
    try {
      await toggleAutoApply(next);
      setAutoApply({ ...autoApply, is_enabled: next });
    } catch (error) {
      console.error(error);
    } finally {
      setAutoApplyToggling(false);
    }
  };

  const toggleJobType = (type: string) => {
    setAutoApplyForm((prev) => ({
      ...prev,
      job_type: prev.job_type.includes(type)
        ? prev.job_type.filter((t) => t !== type)
        : [...prev.job_type, type],
    }));
  };

  // Adds a skill to formData.tech_stack. Known skills are normalised to their
  // canonical spelling ("pyt" → "Python", "nodejs" → "Node.js"); unknown skills
  // are kept exactly as typed. Case-insensitive dedupe.
  const addSkill = (raw?: string) => {
    if (locked) return;
    const skill = resolveSkill(raw ?? skillInput);
    if (!skill) return;
    if (!formData.tech_stack.some((t) => t.toLowerCase() === skill.toLowerCase())) {
      setFormData((prev) => ({ ...prev, tech_stack: [...prev.tech_stack, skill] }));
    }
    // A skill is in now, so the "missing" warning no longer applies.
    setTechStackError("");
    setSaveError("");
    setSkillInput("");
    setSkillActiveIndex(0);
    setSkillDropdownOpen(false);
  };

  const removeSkill = (skill: string) => {
    if (locked) return;
    setFormData({
      ...formData,
      tech_stack: formData.tech_stack.filter((t) => t !== skill),
    });
  };

  const handleSkillKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const hasOptions = skillDropdownOpen && skillOptions.length > 0;

    if (e.key === "ArrowDown") {
      if (skillOptions.length === 0) return;
      e.preventDefault();
      setSkillDropdownOpen(true);
      setSkillActiveIndex((i) => (i + 1) % skillOptions.length);
    } else if (e.key === "ArrowUp") {
      if (skillOptions.length === 0) return;
      e.preventDefault();
      setSkillDropdownOpen(true);
      setSkillActiveIndex((i) => (i - 1 + skillOptions.length) % skillOptions.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (hasOptions) {
        const picked = skillOptions[Math.min(skillActiveIndex, skillOptions.length - 1)];
        addSkill(picked.value);
      } else {
        addSkill();
      }
    } else if (e.key === "Tab") {
      // Tab accepts the highlighted known suggestion without leaving the field.
      if (hasOptions) {
        const picked = skillOptions[Math.min(skillActiveIndex, skillOptions.length - 1)];
        if (picked && !picked.custom) {
          e.preventDefault();
          addSkill(picked.value);
        }
      }
    } else if (e.key === "Escape") {
      if (skillDropdownOpen) {
        e.preventDefault();
        setSkillDropdownOpen(false);
      }
    }
  };

  if (loading) {
    return (
      <div className="pp">
        <style>{PAGE_CSS}</style>
        <DeveloperNavbar />
        <div className="pp-main">
          <div className="pp-col">
            <div className="an-card pp-hero">
              <div className="pp-banner pp-sk-banner" />
              <div className="pp-hero-body">
                <div className="pp-sk pp-sk-av" />
                <div className="pp-sk pp-sk-l1" />
                <div className="pp-sk pp-sk-l2" />
              </div>
            </div>
            <div className="pp-stats">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="an-card pp-sk-tile" />
              ))}
            </div>
            <div className="an-card pp-sk-card" />
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="pp">
        <style>{PAGE_CSS}</style>
        <DeveloperNavbar />
        <div className="pp-main pp-center">
          <p className="an-card pp-notfound">Profile not found.</p>
        </div>
      </div>
    );
  }

  const initials = (formData.name || profile.name || "??")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const badgeCounts = badges.reduce((acc, b) => {
    acc[b.badge_key] = (acc[b.badge_key] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Profile strength: how many of the key profile items are filled in.
  const strengthChecks = [
    { label: "Photo", done: !!profile.avatar_url },
    { label: "Bio", done: !!profile.bio },
    { label: "City", done: !!profile.city },
    { label: "Current role", done: !!profile.current_role },
    { label: "Skills", done: (profile.tech_stack?.length ?? 0) > 0 },
    { label: "Resume", done: !!profile.resume_url },
    { label: "GitHub", done: !!profile.github_username },
    { label: "LinkedIn", done: !!profile.linkedin_url },
    { label: "Verified score", done: profile.trust_score != null },
  ];
  const strengthDone = strengthChecks.filter((c) => c.done).length;
  const strength = Math.round((strengthDone / strengthChecks.length) * 100);
  const missing = strengthChecks.filter((c) => !c.done).map((c) => c.label);

  const hasPendingChanges = !!profile.pending_tech_stack || !!profile.pending_resume_url;

  // Verified before, and the 7-day lock is over: changes are allowed, but they
  // only go live once the next verification is completed.
  const windowOpen = profile.trust_score != null && !locked;

  return (
    <div className="pp">
      <style>{PAGE_CSS}</style>
      <DeveloperNavbar />
      <ConfirmModal state={confirm} onClose={() => setConfirm(CONFIRM_CLOSED)} />
      <ShareBadgeModal
        badge={sharedBadge}
        isOpen={Boolean(sharedBadge)}
        onClose={() => setSharedBadge(null)}
      />
      <ShareScoreModal
        isOpen={shareScoreOpen}
        onClose={() => setShareScoreOpen(false)}
        data={
          profile.trust_score != null
            ? {
                score: profile.trust_score,
                name: profile.name,
                role: profile.current_role,
                skills: profile.tech_stack ?? [],
              }
            : null
        }
      />

      <div className="pp-main">
        <div className="pp-col">
          {/* ── Hero ── */}
          <div className="an-card pp-hero">
            {/* Banner */}
            <div className="pp-banner">
              <div
                aria-hidden
                className="pp-blob pp-blob-1"
              />
              <div
                aria-hidden
                className="pp-blob pp-blob-2"
              />
              {!isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="pp-edit-btn"
                >
                  <Pencil size={15} strokeWidth={2.2} />
                  Edit profile
                </button>
              )}
              {isEditing && (
                <span className="pp-editing">
                  Editing profile
                </span>
              )}
            </div>

            <div className="pp-hero-body">
              {/* Avatar overlapping the banner */}
              <div
                className="pp-av"
                onClick={handlePhotoClick}
                title="Change profile photo"
              >
                {profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.name || "Profile photo"}
                    className="pp-av-img"
                  />
                ) : (
                  <span className="pp-av-init">{initials}</span>
                )}

                {avatarUploading ? (
                  <div className="pp-av-busy">
                    <div className="pp-spin-w" />
                  </div>
                ) : (
                  <div className="pp-av-hover">
                    <Camera size={20} strokeWidth={2.2} />
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  className="pp-hidden"
                />
              </div>

              {avatarError && (
                <p className="pp-av-err">{avatarError}</p>
              )}

              <div className="pp-id">
                <div className="pp-id-main">
                  {isEditing ? (
                    <div className="pp-stack">
                      <div>
                        <label className="pp-label">Name</label>
                        <input
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          className={inputCls}
                          placeholder="Your name"
                        />
                      </div>
                      <div>
                        <label className="pp-label">
                          Current role
                        </label>
                        <input
                          value={formData.current_role}
                          onChange={(e) => setFormData({ ...formData, current_role: e.target.value })}
                          className={inputCls}
                          placeholder="e.g. Senior Frontend Engineer"
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="pp-id-text">
                        <h2 className="pp-name">
                          {profile.name || "Unnamed Developer"}
                        </h2>
                        <p className="pp-role">
                          {profile.current_role || "Developer"}
                        </p>
                      </div>
                      <div className="pp-pills">
                        {profile.city && (
                          <Pill>
                            <MapPin size={14} strokeWidth={2.2} />
                            {profile.city}
                          </Pill>
                        )}
                        {profile.years_experience != null && (
                          <Pill>
                            <Briefcase size={14} strokeWidth={2.2} />
                            {profile.years_experience}y exp
                          </Pill>
                        )}
                        {profile.notice_period_days != null && (
                          <Pill>
                            <Clock size={14} strokeWidth={2.2} />
                            {noticePeriodLabel(profile.notice_period_days)}
                          </Pill>
                        )}
                        <Pill>{jobStatusLabel(profile.job_status)}</Pill>
                        {profile.remote_ok && <Pill tone="orange">Remote OK</Pill>}
                        {streak && streak.current_streak_days > 0 && (
                          <Pill tone="orange">
                            <Flame size={14} strokeWidth={2.2} />
                            {streak.current_streak_days}-day streak
                          </Pill>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {!isEditing && profile.trust_score != null && (
                  <div className="pp-score">
                    <ScoreRing score={profile.trust_score} />
                    <button
                      type="button"
                      onClick={() => setShareScoreOpen(true)}
                      className="pp-share-mini"
                    >
                      <Share2 size={13} strokeWidth={2.4} />
                      Share
                    </button>
                  </div>
                )}
              </div>

              {isEditing && (
                <div className="pp-grid3">
                  <div>
                    <label className="pp-label">City</label>
                    <CitySelect
                      mode="single"
                      value={formData.city}
                      onChange={(v) => setFormData({ ...formData, city: v as string })}
                      placeholder="Select city"
                    />
                  </div>
                  <div>
                    <label className="pp-label">
                      Experience (years)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formData.years_experience || ""}
                      onWheel={preventWheelChange}
                      onChange={(e) =>
                        setFormData({ ...formData, years_experience: Number(e.target.value) })
                      }
                      className={inputCls}
                      placeholder="3"
                    />
                  </div>
                  <div>
                    <label className="pp-label">
                      Notice period (days)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formData.notice_period_days || ""}
                      onWheel={preventWheelChange}
                      onChange={(e) =>
                        setFormData({ ...formData, notice_period_days: Number(e.target.value) })
                      }
                      className={inputCls}
                      placeholder="0"
                    />
                  </div>
                </div>
              )}

              {isEditing && (
                <div className="pp-divide">
                  <label className="pp-label">
                    Job search status
                  </label>
                  <div className="pp-chips">
                    {JOB_STATUS_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setFormData({ ...formData, job_status: opt.value })}
                        className={`pp-chip ${
                          formData.job_status === opt.value
                            ? "on"
                            : ""
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="pp-hint">
                    Controls whether jobs show up in your feed and auto-apply.
                  </p>

                  <div className="pp-setting">
                    <div>
                      <p className="pp-setting-t">Open to remote roles</p>
                      <p className="pp-setting-s">
                        Include remote jobs in your feed and auto-apply matches.
                      </p>
                    </div>
                    <Toggle
                      checked={formData.remote_ok}
                      onChange={() => setFormData({ ...formData, remote_ok: !formData.remote_ok })}
                      label="Toggle remote roles"
                    />
                  </div>
                </div>
              )}

              {isEditing ? (
                <div className="pp-mt20">
                  <label className="pp-label">Bio</label>
                  <textarea
                    rows={3}
                    value={formData.bio}
                    onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                    className={inputCls + " pp-ta"}
                    placeholder="Tell recruiters about yourself…"
                  />
                </div>
              ) : (
                profile.bio && (
                  <p className="pp-bio">
                    {profile.bio}
                  </p>
                )
              )}
            </div>
          </div>

          {/* ── Quick stats ── */}
          {!isEditing && (
            <div className="pp-stats">
              <StatTile
                icon={Shield}
                label="Antyl Score"
                value={profile.trust_score != null ? profile.trust_score : "–"}
                hint={profile.trust_score != null ? "out of 100" : "Not verified yet"}
              />
              <StatTile
                icon={Flame}
                label="Day streak"
                value={streak ? streak.current_streak_days : 0}
                hint={streak ? `Longest ${streak.longest_streak_days} days` : undefined}
              />
              <StatTile
                icon={Award}
                label="Badges"
                value={badges.length}
                hint={`${Object.keys(badgeCounts).length} unique`}
              />
              {autoApply ? (
                <StatTile
                  icon={Zap}
                  label="Auto-applied today"
                  value={`${autoApply.used}/${autoApply.limit}`}
                  hint={autoApply.is_enabled ? "Auto-apply is on" : "Auto-apply is off"}
                />
              ) : (
                <StatTile
                  icon={Briefcase}
                  label="Experience"
                  value={profile.years_experience ?? 0}
                  hint="years"
                />
              )}
            </div>
          )}

          {/* ── Profile strength ── */}
          {!isEditing && strength < 100 && (
            <section className="an-card pp-sec">
              <div className="pp-strength-head">
                <div>
                  <h3 className="pp-h3">Profile strength</h3>
                  <p className="pp-sub">
                    A complete profile gets better matches and more recruiter views.
                  </p>
                </div>
                <span className="pp-strength-num">
                  {strength}%
                </span>
              </div>
              <div className="pp-bar">
                <div
                  className="pp-bar-fill"
                  style={{ width: `${strength}%` }}
                />
              </div>
              <div className="pp-missing">
                <span className="pp-missing-label">Still to add:</span>
                {missing.map((m) => (
                  <span
                    key={m}
                    className="pp-missing-chip"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* ── Score history ── */}
          {history.length > 0 && (
            <SectionCard
              icon={TrendingUp}
              title="Score history"
              subtitle="How your Antyl Score has changed"
            >
              <ScoreHistoryChart data={history} />
            </SectionCard>
          )}

          {/* ── Tech stack (your own skills) ── */}
          {(isEditing || (profile.tech_stack && profile.tech_stack.length > 0)) && (
            <SectionCard
              icon={Code2}
              title="Tech stack"
              subtitle="Skills shown to recruiters"
              sectionRef={techStackSectionRef}
              highlight={isEditing && !locked && !!techStackError}
              action={
                locked ? (
                  <span className="pp-tag pp-tag-lock">
                    <Lock size={13} strokeWidth={2.4} />
                    Locked · {lockLabel}
                  </span>
                ) : isEditing ? (
                  <span className="pp-tag pp-tag-req">
                    Required
                  </span>
                ) : undefined
              }
            >
              {locked && (
                <div className="pp-note">
                  <div className="pp-note-ico">
                    <Lock size={17} strokeWidth={2.2} />
                  </div>
                  <div className="pp-note-body">
                    <p className="pp-note-t">
                      Your tech stack is locked
                    </p>
                    <p className="pp-note-p">
                      Your Antyl Score is based on the skills you verified, so they can&apos;t change
                      between verifications. You can edit them again in {lockLabel}
                      {unlockDateLabel ? ` (on ${unlockDateLabel})` : ""}, when your next
                      verification opens.
                    </p>
                  </div>
                </div>
              )}

              {windowOpen && (
                <div className="pp-note info">
                  <div className="pp-note-ico">
                    <Info size={17} strokeWidth={2.2} />
                  </div>
                  <div className="pp-note-body">
                    <p className="pp-note-t">
                      Your verification window is open
                    </p>
                    <p className="pp-note-p">
                      Update your skills now, then{" "}
                      <a href="/verification" className="pp-inline-link">
                        complete verification
                      </a>{" "}
                      to apply them and refresh your score. Until you finish, your current score and
                      skills stay as they are, and nothing is lost if you leave halfway.
                    </p>
                  </div>
                </div>
              )}

              <div className="pp-skills">
                {(isEditing ? formData.tech_stack : profile.tech_stack || []).map((tech) => (
                  <span
                    key={tech}
                    className="pp-skill"
                  >
                    {tech}
                    {isEditing && !locked && (
                      <button
                        type="button"
                        onClick={() => removeSkill(tech)}
                        className="pp-skill-x"
                        aria-label={`Remove ${tech}`}
                      >
                        <X size={13} strokeWidth={2.6} />
                      </button>
                    )}
                  </span>
                ))}
                {isEditing && formData.tech_stack.length === 0 && (
                  <p className="pp-muted">No skills added yet.</p>
                )}
              </div>

              {!isEditing && profile.pending_tech_stack && (
                <p className="pp-pending">
                  Pending: {profile.pending_tech_stack.join(", ")}. Applies after you complete
                  verification.
                </p>
              )}

              {isEditing && locked && (
                <div className="pp-add-row">
                  <div className="pp-add-input">
                    <Lock className="pp-lock-ico" />
                    <input
                      disabled
                      className={`${inputCls} pp-input-locked`}
                      placeholder={`Adding skills opens in ${lockLabel}`}
                      aria-label="Adding skills is locked"
                    />
                  </div>
                  <button
                    type="button"
                    disabled
                    className="pp-add-btn"
                  >
                    Add
                  </button>
                </div>
              )}

              {isEditing && !locked && (
                <div className="pp-add-row">
                  {/* Input + autocomplete dropdown */}
                  <div ref={skillBoxRef} className="pp-add-input">
                    <input
                      ref={skillInputRef}
                      value={skillInput}
                      onChange={(e) => {
                        setSkillInput(e.target.value);
                        setSkillActiveIndex(0);
                        setSkillDropdownOpen(true);
                      }}
                      onFocus={() => {
                        if (skillInput.trim()) setSkillDropdownOpen(true);
                      }}
                      onKeyDown={handleSkillKeyDown}
                      className={`${inputCls} ${
                        techStackError ? "pp-input-err" : ""
                      }`}
                      placeholder="Type a skill, e.g. Pyt → Python"
                      autoComplete="off"
                      role="combobox"
                      aria-expanded={skillDropdownOpen && skillOptions.length > 0}
                      aria-controls="skill-suggestions"
                      aria-autocomplete="list"
                      aria-invalid={!!techStackError}
                    />

                    {skillDropdownOpen && skillOptions.length > 0 && (
                      <ul
                        id="skill-suggestions"
                        role="listbox"
                        className="pp-sugg"
                      >
                        {skillOptions.map((opt, i) => {
                          const active = i === skillActiveIndex;
                          return (
                            <li
                              key={`${opt.custom ? "custom" : "skill"}-${opt.value}`}
                              role="option"
                              aria-selected={active}
                              // onMouseDown (not onClick) so the input doesn't blur first
                              onMouseDown={(e) => {
                                e.preventDefault();
                                addSkill(opt.value);
                              }}
                              onMouseEnter={() => setSkillActiveIndex(i)}
                              className={`pp-sugg-item ${
                                active ? "on" : ""
                              } ${opt.custom ? "custom" : ""}`}
                            >
                              {opt.custom ? (
                                <span className="pp-sugg-custom">
                                  <Plus size={15} strokeWidth={2.4} />
                                  <span className="pp-sugg-text">
                                    Add{" "}
                                    <span className="pp-sugg-strong">
                                      &ldquo;{opt.label}&rdquo;
                                    </span>{" "}
                                    as a custom skill
                                  </span>
                                </span>
                              ) : (
                                <span className="pp-sugg-label">
                                  {opt.label}
                                </span>
                              )}
                              {active && !opt.custom && (
                                <span className="pp-kbd">
                                  Enter
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      // If the dropdown has a highlighted suggestion, use it; otherwise add as typed.
                      if (skillOptions.length > 0) {
                        const picked = skillOptions[Math.min(skillActiveIndex, skillOptions.length - 1)];
                        addSkill(picked.value);
                      } else {
                        addSkill();
                      }
                    }}
                    className="pp-add-btn"
                  >
                    Add
                  </button>
                </div>
              )}

              {isEditing && !locked && techStackError && (
                <div
                  role="alert"
                  className="pp-err-row"
                >
                  <AlertCircle size={17} strokeWidth={2.2} />
                  <span>{techStackError}</span>
                </div>
              )}
            </SectionCard>
          )}

          {/* ── Verification ── */}
          <section className="an-card pp-verify">
            <div className="pp-verify-row">
              <div className="pp-verify-ico">
                <Shield size={22} strokeWidth={2.2} />
              </div>
              <div className="pp-verify-txt">
                <p className="pp-verify-t">
                  {profile.trust_score != null
                    ? `Antyl Score: ${profile.trust_score}/100`
                    : "Not verified yet"}
                </p>
                <p className="pp-verify-s">
                  {hasPendingChanges
                    ? "You have changes waiting. Complete verification to apply them."
                    : profile.trust_score != null
                    ? "Re-verify every 7 days to keep your score fresh"
                    : "Verify your skills to unlock matching and the leaderboard"}
                </p>
              </div>
              <div className="pp-verify-act">
                {profile.trust_score != null && (
                  <button
                    type="button"
                    onClick={() => setShareScoreOpen(true)}
                    className="an-btn an-btn-outline an-btn-sm"
                  >
                    <Share2 size={15} strokeWidth={2.2} />
                    Share score
                  </button>
                )}
                <a
                  href="/verification"
                  className="an-btn an-btn-primary an-btn-sm"
                >
                  {profile.trust_score != null ? "Re-verify" : "Start verification"}
                </a>
              </div>
            </div>
          </section>

          {/* ── Auto-apply & match preferences (salary range lives here too) ── */}
          {autoApply && (
            <SectionCard
              icon={Zap}
              title="Auto-apply & match preferences"
              subtitle={`${autoApply.used}/${autoApply.limit} auto-applied today, resets midnight IST`}
              action={
                <Toggle
                  checked={autoApply.is_enabled}
                  onChange={handleToggleAutoApply}
                  disabled={autoApplyToggling}
                  label="Toggle auto-apply"
                />
              }
            >
              <div
                className={`pp-aa-status ${
                  autoApply.is_enabled ? "on" : ""
                }`}
              >
                <span className="pp-aa-dot" />
                <p className="pp-aa-text">
                  {autoApply.is_enabled ? "Actively applying for you" : "Turned off"}
                </p>
              </div>

              {!isEditing ? (
                <>
                  <div className="pp-pills pp-mt16">
                    {/* {matchPrefsSummary && matchPrefsSummary.minScore != null && (
                      <span className="text-xs font-semibold text-gray-500 bg-gray-50 rounded-full px-2.5 py-1">
                        Min match: {matchPrefsSummary.minScore}%
                      </span>
                    )} */}
                    {matchPrefsSummary?.jobTypes.map((t) => (
                      <Pill key={t}>
                        <span className="pp-cap">{t.replace("_", " ")}</span>
                      </Pill>
                    ))}
                    {matchPrefsSummary?.locations.map((loc) => (
                      <Pill key={loc}>
                        <MapPin size={14} strokeWidth={2.2} />
                        {loc}
                      </Pill>
                    ))}
                    {matchPrefsSummary &&
                      matchPrefsSummary.jobTypes.length === 0 &&
                      matchPrefsSummary.locations.length === 0 && (
                        <p className="pp-muted">
                          No job type or location preferences set. Tap Edit profile to add some.
                        </p>
                      )}
                  </div>

                  {matchPrefsSummary && matchPrefsSummary.techStack.length > 0 && (
                    <div className="pp-skills pp-mt8">
                      {matchPrefsSummary.techStack.map((tech) => (
                        <span key={tech} className="pp-skill pp-skill-sm">
                          {tech}
                        </span>
                      ))}
                    </div>
                  )}

                  {salaryRange && (
                    <div className="pp-salary">
                      <p className="pp-salary-l">Salary range</p>
                      <p className="pp-salary-v">
                        {formatSalary(salaryRange.min)} – {formatSalary(salaryRange.max)}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="pp-aa-edit">
                  {/* <div>
                    <EditSectionHeader
                      title={`Minimum match score (${autoApplyForm.min_similarity_score}%)`}
                      subtitle="Only apply to jobs scoring this or higher"
                    />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={autoApplyForm.min_similarity_score}
                      onChange={(e) =>
                        setAutoApplyForm({ ...autoApplyForm, min_similarity_score: Number(e.target.value) })
                      }
                      className="w-full accent-[#F2754A]"
                    />
                  </div> */}

                  {/* <div>
                    <EditSectionHeader title="Preferred tech stack to match" subtitle="Comma-separated — used to score job matches" />
                    <input
                      value={autoApplyForm.preferred_tech_stack}
                      onChange={(e) => setAutoApplyForm({ ...autoApplyForm, preferred_tech_stack: e.target.value })}
                      className={inputCls}
                      placeholder="Python, React, PostgreSQL"
                    />
                  </div> */}

                  <div>
                    <EditSectionHeader
                      title="Job type"
                      subtitle="Leave all unselected to match any job type"
                    />
                    <div className="pp-chips">
                      {JOB_TYPES.map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => toggleJobType(type)}
                          className={`pp-chip pp-cap ${
                            autoApplyForm.job_type.includes(type)
                              ? "on"
                              : ""
                          }`}
                        >
                          {type.replace("_", " ")}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <EditSectionHeader
                      title="Preferred locations"
                      subtitle="Remote jobs always match regardless of location"
                    />
                    <CitySelect
                      mode="multi"
                      value={autoApplyForm.preferred_locations}
                      onChange={(v) =>
                        setAutoApplyForm({ ...autoApplyForm, preferred_locations: v as string[] })
                      }
                      placeholder="Select cities"
                    />
                  </div>

                  <div>
                    <EditSectionHeader
                      title="Salary range"
                      subtitle="Only apply to jobs within this range — eg: ₹15 LPA"
                    />
                    <div className="pp-grid2">
                      <div>
                        <label className="pp-label">
                          Minimum
                        </label>
                        <div className="pp-rupee">
                          <span className="pp-rupee-sign">
                            ₹
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={autoApplyForm.salary_min || ""}
                            onWheel={preventWheelChange}
                            onChange={(e) =>
                              setAutoApplyForm({ ...autoApplyForm, salary_min: Number(e.target.value) })
                            }
                            placeholder="0"
                            className={inputCls + " pp-input-rupee"}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="pp-label">
                          Maximum
                        </label>
                        <div className="pp-rupee">
                          <span className="pp-rupee-sign">
                            ₹
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={autoApplyForm.salary_max || ""}
                            onWheel={preventWheelChange}
                            onChange={(e) =>
                              setAutoApplyForm({ ...autoApplyForm, salary_max: Number(e.target.value) })
                            }
                            placeholder="0"
                            className={inputCls + " pp-input-rupee"}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </SectionCard>
          )}

          {/* ── Streak & Badges ── */}
          {(streak || badges.length > 0) && (
            <SectionCard icon={Award} title="Streak & badges" subtitle="Tap a badge to share it">
              {streak && (
                <div className="pp-streak">
                  <div className="pp-streak-ico">
                    <Flame size={22} strokeWidth={2.2} />
                  </div>
                  <div>
                    <p className="pp-streak-t">
                      {streak.current_streak_days} day{streak.current_streak_days === 1 ? "" : "s"}{" "}
                      streak
                    </p>
                    <p className="pp-streak-s">
                      Longest: {streak.longest_streak_days} days · {streak.days_to_week_bonus} days
                      to next bonus
                    </p>
                  </div>
                </div>
              )}

              {badges.length > 0 ? (
                <div className="pp-badges">
                  {Object.entries(badgeCounts).map(([key, count]) => {
                    const meta = badgeCatalog[key];
                    if (!meta) return null;

                    const badgeRecord = badges.find((b) => b.badge_key === key);
                    const rank = resolveBadgeRank(
                      badgeRecord?.metadata as Record<string, unknown> | undefined
                    );
                    const fieldLabel = resolveBadgeFieldLabel(
                      badgeRecord?.metadata as Record<string, unknown> | undefined
                    );

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          setSharedBadge({
                            badgeKey: key,
                            label: meta.label,
                            description: meta.description,
                            image: meta.image,
                            color: meta.color,
                            rank,
                            fieldLabel,
                          })
                        }
                        className="pp-badge"
                        style={{ backgroundColor: `${meta.color}14` }}
                      >
                        <div className="pp-badge-share">
                          <span>
                            <Share2 size={13} strokeWidth={2.4} />
                          </span>
                        </div>

                        <div className="pp-badge-img">
                          <img src={meta.image} alt={meta.label} className="pp-badge-pic" />
                        </div>
                        <div className="pp-badge-txt">
                          <p className="pp-badge-name">{meta.label}</p>
                          {count > 1 && <p className="pp-badge-count">×{count}</p>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="pp-muted">No badges yet - keep your streak going!</p>
              )}
            </SectionCard>
          )}

          {/* ── Resume ── */}
          <SectionCard
            icon={FileText}
            title="Resume"
            subtitle={profile.resume_url ? "Parsed from your uploaded file" : "PDF or DOCX, up to 100kb"}
            action={
              <div className="pp-actions">
                {profile.resume_url && (
                  <a
                    href={profile.resume_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pp-mini-btn"
                  >
                    <FileText size={15} strokeWidth={2.2} />
                    View
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleResumeClick}
                  disabled={resumeUploading || locked}
                  title={locked ? `Locked for ${lockLabel}` : undefined}
                  className="pp-mini-btn"
                >
                  {locked ? (
                    <Clock size={15} strokeWidth={2.2} />
                  ) : (
                    <Upload size={15} strokeWidth={2.2} />
                  )}
                  {locked
                    ? `Locked · ${lockLabel}`
                    : resumeUploading
                    ? "Uploading…"
                    : profile.resume_url
                    ? "Reupload"
                    : "Upload"}
                </button>
                <input
                  ref={resumeInputRef}
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={handleResumeChange}
                  className="pp-hidden"
                />
              </div>
            }
          >
            {locked && (
              <div className="pp-note">
                <div className="pp-note-ico">
                  <Lock size={17} strokeWidth={2.2} />
                </div>
                <div className="pp-note-body">
                  <p className="pp-note-t">Resume uploads are locked</p>
                  <p className="pp-note-p">
                    Your score is based on the resume you verified with. You can upload a new one in{" "}
                    {lockLabel}
                    {unlockDateLabel ? ` (on ${unlockDateLabel})` : ""}, when your next
                    verification opens.
                  </p>
                </div>
              </div>
            )}

            {windowOpen && !profile.pending_resume_url && (
              <p className="pp-inline-note info">
                <Info size={17} strokeWidth={2.2} />
                <span>
                  A new resume is applied only after you complete verification. Until then your
                  current resume and score stay as they are.
                </span>
              </p>
            )}

            {resumeError && (
              <p className="pp-error">{resumeError}</p>
            )}

            {profile.pending_resume_url && (
              <p className="pp-inline-note amber">
                New resume uploaded. It replaces your current one once you complete verification.
              </p>
            )}

            {profile.resume_parsed_data ? (
              <>
                {profile.resume_parsed_data.work_history &&
                  profile.resume_parsed_data.work_history.length > 0 && (
                    <div className="pp-block">
                      <p className="pp-block-label">Experience</p>
                      <div className="pp-rows">
                        {profile.resume_parsed_data.work_history.map((job, i) => (
                          <div
                            key={i}
                            className="pp-row"
                          >
                            <div className="pp-row-ico">
                              <Briefcase size={17} strokeWidth={2.2} />
                            </div>
                            <div className="pp-row-body">
                              <p className="pp-row-t">{job.role}</p>
                              <p className="pp-row-s">
                                {job.company} · {job.duration}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {profile.resume_parsed_data.education &&
                  profile.resume_parsed_data.education.length > 0 && (
                    <div className="pp-block">
                      <p className="pp-block-label">Education</p>
                      <div className="pp-rows">
                        {profile.resume_parsed_data.education.map((edu, i) => (
                          <div
                            key={i}
                            className="pp-row"
                          >
                            <div className="pp-row-ico">
                              <GraduationCap size={17} strokeWidth={2.2} />
                            </div>
                            <div className="pp-row-body">
                              <p className="pp-row-t">{edu.degree}</p>
                              <p className="pp-row-s">
                                {edu.institution} · {edu.year}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </>
            ) : (
              <p className="pp-muted">No resume uploaded yet.</p>
            )}
          </SectionCard>

          {/* ── Links ── */}
          <SectionCard icon={Link2} title="Links" subtitle="Where recruiters can find you">
            <div className="pp-rows">
              <div className="pp-row pp-row-between">
                <div className="pp-row-left">
                  <div className="pp-row-ico">
                    <GitHubIcon className="pp-brand-ico" />
                  </div>
                  <div className="pp-row-body">
                    <p className="pp-row-k">GitHub</p>
                    <GitHubLink username={profile.github_username || undefined} />
                  </div>
                </div>

                {profile.github_username ? (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirm({
                        open: true,
                        title: "Disconnect GitHub?",
                        description:
                          "Your repositories will no longer be used for verification. Your existing Antyl Score stays as-is until you next re-verify.",
                        cta: "Disconnect",
                        danger: true,
                        onConfirm: handleDisconnectGithub,
                      })
                    }
                    className="pp-danger-soft"
                  >
                    Disconnect
                  </button>
                ) : (
                  <a
                    href="/onboarding/github"
                    className="pp-inline-link"
                  >
                    Connect →
                  </a>
                )}
              </div>

              <div className="pp-row">
                <div className="pp-row-ico">
                  <LinkedInIcon className="pp-brand-ico pp-li" />
                </div>
                <div className="pp-row-body pp-grow">
                  <p className="pp-row-k">LinkedIn</p>
                  {isEditing ? (
                    <input
                      value={formData.linkedin_url}
                      onChange={(e) => setFormData({ ...formData, linkedin_url: e.target.value })}
                      className={inputCls + " pp-input-mt"}
                      placeholder="https://linkedin.com/in/yourname"
                    />
                  ) : (
                    <LinkedInLink url={profile.linkedin_url} />
                  )}
                </div>
              </div>
            </div>
          </SectionCard>

          {/* ── Unified save/cancel bar — appears once, covers every section above ── */}
          {isEditing && (
            <div className="pp-savebar">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="an-btn an-btn-primary pp-save"
              >
                {saving ? (
                  <span className="pp-spin-w" />
                ) : (
                  <Save size={17} strokeWidth={2.2} />
                )}
                {saving ? "Saving…" : "Save changes"}
              </button>
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={saving}
                className="an-btn pp-btn-soft"
              >
                <X size={17} strokeWidth={2.4} />
                Cancel
              </button>
              {saveError && (
                <span className="pp-save-err">{saveError}</span>
              )}
            </div>
          )}

          {/* ── Danger zone (collapsible) ── */}
          <div className="an-card pp-dz">
            <button
              type="button"
              onClick={() => setDangerZoneOpen((v) => !v)}
              aria-expanded={dangerZoneOpen}
              className="pp-dz-head"
            >
              <div className="pp-dz-left">
                <div className="pp-dz-ico">
                  <Shield size={18} strokeWidth={2.2} />
                </div>
                <div>
                  <p className="pp-dz-t">Danger zone</p>
                  <p className="pp-dz-s">Account deletion</p>
                </div>
              </div>
              <ChevronDown
                size={18}
                strokeWidth={2.4}
                className={`pp-dz-chev ${
                  dangerZoneOpen ? "open" : ""
                }`}
              />
            </button>

            <div
              className={`pp-dz-body ${
                dangerZoneOpen ? "open" : ""
              }`}
            >
              <div className="pp-dz-clip">
                <div className="pp-dz-inner">
                  <div className="pp-dz-row">
                    <div>
                      <p className="pp-dz-rt">Delete account</p>
                      <p className="pp-dz-rs">
                        Permanently removes your profile and all data.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirm({
                          open: true,
                          title: "Delete account?",
                          description:
                            "This action cannot be undone. Your profile, score, and all data will be permanently erased.",
                          cta: "Delete account",
                          danger: true,
                          onConfirm: handleDeleteAccount,
                        })
                      }
                      className="pp-danger-soft"
                    >
                      <Trash2 size={15} strokeWidth={2.2} />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}