"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Gift,
  Globe,
  Info,
  MapPin,
  Pencil,
  Rocket,
  Shield,
  Target,
  Trash2,
  Users,
  Wifi,
  X,
} from "lucide-react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const CURRENT_YEAR = new Date().getFullYear();

interface RecruiterProfile {
  company_name: string;
  industry: string;
  company_size: string;
  website: string;
  about: string;
  location: string;
  remote_policy: string;
  logo_url?: string;
  company_vision: string;
  founded_year: string;
  funding_stage: string;
  linkedin_url: string;
  perks_benefits: string;
}

const emptyProfile: RecruiterProfile = {
  company_name: "",
  industry: "",
  company_size: "",
  website: "",
  about: "",
  location: "",
  remote_policy: "",
  logo_url: "",
  company_vision: "",
  founded_year: "",
  funding_stage: "",
  linkedin_url: "",
  perks_benefits: "",
};

// Ensures every field is a safe string ("" instead of null/undefined) so
// that .trim() calls on form fields never crash, regardless of what the
// backend returns.
function sanitizeProfile(raw: Partial<RecruiterProfile>): RecruiterProfile {
  const merged: RecruiterProfile = { ...emptyProfile, ...raw };
  const result = { ...emptyProfile };
  (Object.keys(emptyProfile) as (keyof RecruiterProfile)[]).forEach((key) => {
    const value = merged[key];
    result[key] = value === null || value === undefined ? "" : value;
  });
  return result;
}

const remotePolicyLabels: Record<string, string> = {
  onsite: "Onsite",
  hybrid: "Hybrid",
  remote: "Remote",
};

const fundingStageLabels: Record<string, string> = {
  bootstrapped: "Bootstrapped",
  "pre-seed": "Pre-seed",
  seed: "Seed",
  "series-a": "Series A",
  "series-b-plus": "Series B+",
  public: "Public",
};

const inputClass = "cp-input";

const textareaClass = "cp-input cp-area";

const MAX_LOGO_SIZE = 0.2 * 1024 * 1024; // 200kb
const ALLOWED_LOGO_TYPES = ["image/jpeg", "image/png", "image/webp"];

const URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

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

        /* ================= THIS PAGE: recruiter company profile ================= */
        /* One font for every bit of this page, even if a global stylesheet sets another */
        .cp, .cp * { font-family: var(--font); }

        .cp { min-height: 100vh; min-height: 100dvh; width: 100%; padding: 40px 18px 72px; background: var(--gray1); }
        .cp-col { width: 100%; max-width: 1024px; margin: 0 auto; }

        /* Hero */
        .cp-hero { position: relative; overflow: hidden; margin-bottom: 16px; animation: cpIn .5s var(--ease) backwards; }
        .cp-banner { position: relative; height: 116px; overflow: hidden; background: linear-gradient(120deg, #FFDCCB 0%, #FFEBDD 48%, #FFE4BC 100%); }
        .cp-blob { position: absolute; border-radius: 50%; background: rgba(255,255,255,.45); }
        .cp-blob-1 { right: -36px; top: -44px; width: 176px; height: 176px; }
        .cp-blob-2 { right: 110px; bottom: -56px; width: 128px; height: 128px; background: rgba(255,255,255,.3); }
        .cp-hero-body { padding: 0 28px 26px; }
        .cp-logo { position: relative; width: 96px; height: 96px; margin-top: -48px; border-radius: 28px; border: 4px solid #fff; background: var(--gray1); color: var(--gray4);
          display: grid; place-items: center; overflow: hidden; cursor: pointer; box-shadow: var(--sh-1); animation: cpPop .55s cubic-bezier(.34, 1.56, .64, 1) .12s backwards; }
        .cp-logo-img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .cp-logo-busy { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(17,17,26,.4); color: #fff; }
        .cp-logo-hover { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(17,17,26,.35); color: #fff; opacity: 0; transition: opacity .2s; }
        .cp-logo:hover .cp-logo-hover { opacity: 1; }
        @media (hover: none) {
          .cp-logo-hover { inset: auto 5px 5px auto; width: 28px; height: 28px; border-radius: 50%; background: rgba(17,17,26,.62); opacity: 1; }
          .cp-logo-hover svg { width: 14px; height: 14px; }
        }
        .cp-file { display: none; }
        .cp-spin-w { width: 20px; height: 20px; border-radius: 50%; border: 2.5px solid currentColor; border-top-color: transparent; animation: cpSpin .7s linear infinite; }
        @keyframes cpSpin { to { transform: rotate(360deg); } }
        .cp-id { min-width: 0; margin-top: 14px; }
        .cp-name { font-size: 30px; font-weight: 700; letter-spacing: -.035em; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cp-tag { margin-top: 4px; font-size: 16.5px; color: var(--gray4); }
        .cp-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
        .cp-chip { display: inline-flex; align-items: center; height: 32px; padding: 0 12px; border-radius: 999px; background: var(--gray1); color: var(--ink); font-size: 14px; font-weight: 600; white-space: nowrap; }
        .cp-logo-err { margin-top: 10px; font-size: 14px; font-weight: 600; color: #C2412D; }
        .cp-edit-btn { position: absolute; top: 16px; right: 16px; display: inline-flex; align-items: center; gap: 7px; height: 40px; padding: 0 16px; border: 0; border-radius: 999px;
          background: #fff; color: var(--ink); font-size: 14.5px; font-weight: 700; cursor: pointer; box-shadow: 0 6px 16px -8px rgba(17,17,26,.35);
          transition: transform .18s var(--ease), box-shadow .2s; }
        .cp-edit-btn:hover { box-shadow: 0 10px 22px -10px rgba(17,17,26,.45); }
        .cp-edit-btn:active { transform: scale(.96); }
        .cp-edit-btn svg { flex-shrink: 0; }

        /* Banners */
        .cp-alert { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 16px; padding: 13px 16px; border-radius: 18px; font-size: 15px; font-weight: 600; line-height: 1.45;
          animation: cpIn .35s var(--ease) backwards; }
        .cp-alert svg { flex-shrink: 0; margin-top: 2px; }
        .cp-alert-err { background: #FCEDEA; color: #C2412D; }
        .cp-alert-ok { background: #E7F8F0; color: #047857; }

        /* Layout */
        .cp-grid { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 16px; align-items: start; }
        .cp-main { display: grid; gap: 16px; min-width: 0; }
        .cp-side { min-width: 0; }
        .cp-grid .an-card, .cp-edit > .an-card { animation: cpIn .5s var(--ease) backwards; }
        .cp-main > :nth-child(1) { animation-delay: .06s; }
        .cp-main > :nth-child(2) { animation-delay: .12s; }
        .cp-main > :nth-child(3) { animation-delay: .18s; }
        .cp-side .an-card { animation-delay: .1s; }
        .cp-edit > :nth-child(1) { animation-delay: .04s; }
        .cp-edit > :nth-child(2) { animation-delay: .09s; }
        .cp-edit > :nth-child(3) { animation-delay: .14s; }
        .cp-edit > :nth-child(4) { animation-delay: .19s; }

        /* Section cards */
        .cp-sec { padding: 24px; }
        .cp-sec-head { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; }
        .cp-sec-ico { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--ink); }
        .cp-sec-txt { min-width: 0; }
        .cp-sec-title { font-size: 18px; font-weight: 700; letter-spacing: -.02em; line-height: 1.25; }
        .cp-sec-sub { margin-top: 1px; font-size: 14px; color: var(--gray4); line-height: 1.4; }
        .cp-text { font-size: 16px; color: #4A4540; line-height: 1.65; white-space: pre-line; overflow-wrap: anywhere; }
        .cp-text.is-empty { color: var(--gray4); }

        /* Company details list */
        .cp-infos { display: grid; }
        .cp-info { display: flex; align-items: center; gap: 12px; min-width: 0; padding: 12px 0; }
        .cp-info:first-child { padding-top: 0; }
        .cp-info:last-child { padding-bottom: 0; }
        .cp-info + .cp-info { border-top: 1px solid var(--gray1); }
        .cp-info-ico { width: 40px; height: 40px; border-radius: 13px; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--gray4); }
        .cp-info-svg { width: 18px; height: 18px; }
        .cp-info-txt { min-width: 0; }
        .cp-info-label { font-size: 12px; font-weight: 700; letter-spacing: .07em; text-transform: uppercase; color: var(--gray4); }
        .cp-info-val, .cp-info-link, .cp-info-none { display: block; margin-top: 1px; font-size: 15.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cp-info-link { color: var(--coral-d); text-decoration: none; }
        .cp-info-link:hover { text-decoration: underline; }
        .cp-info-none { font-weight: 500; color: var(--gray4); }

        /* Danger zone */
        .cp-dz { margin-top: 16px; overflow: hidden; animation: cpIn .5s var(--ease) .22s backwards; }
        .cp-dz-head { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 22px 24px; border: 0; background: none; text-align: left; cursor: pointer; }
        .cp-dz-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
        .cp-dz-ico { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; flex-shrink: 0; background: #FCEDEA; color: #C2412D; }
        .cp-dz-t { font-size: 17px; font-weight: 700; color: #C2412D; }
        .cp-dz-s { margin-top: 1px; font-size: 14px; color: var(--gray4); }
        .cp-dz-chev { flex-shrink: 0; color: #C2412D; transition: transform .22s var(--ease); }
        .cp-dz-chev.open { transform: rotate(180deg); }
        .cp-dz-body { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .25s var(--ease); }
        .cp-dz-body.open { grid-template-rows: 1fr; }
        .cp-dz-clip { overflow: hidden; min-height: 0; }
        .cp-dz-inner { margin: 0 24px; padding: 18px 0 22px; border-top: 1px solid #F6E1DC; }
        .cp-dz-row { display: flex; align-items: center; justify-content: space-between; gap: 12px 16px; flex-wrap: wrap; }
        .cp-dz-txt { flex: 1 1 240px; min-width: 0; }
        .cp-dz-rt { font-size: 16px; font-weight: 700; }
        .cp-dz-rs { margin-top: 2px; font-size: 14px; color: var(--gray4); line-height: 1.45; }
        .cp-dz-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 42px; padding: 0 18px; border: 0; border-radius: 999px; flex-shrink: 0;
          background: #FCEDEA; color: #C2412D; font-size: 14.5px; font-weight: 700; cursor: pointer; transition: background .2s, transform .18s var(--ease); }
        .cp-dz-btn:hover { background: #F9DCD6; }
        .cp-dz-btn:active { transform: scale(.96); }

        /* Edit form */
        .cp-edit { display: grid; gap: 16px; }
        .cp-stack { display: grid; gap: 18px; }
        .cp-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
        .cp-field { min-width: 0; }
        .cp-label { display: block; margin-bottom: 8px; font-size: 15px; font-weight: 700; }
        .cp-req { color: var(--coral-d); }
        .cp-input { display: block; width: 100%; height: 52px; padding: 0 16px; border: 0; border-radius: 16px; background: var(--gray1); box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-size: 16px; font-weight: 500; color: var(--ink); outline: none; text-overflow: ellipsis; -webkit-appearance: none; appearance: none; transition: box-shadow .2s, background .2s; }
        .cp-input::placeholder { color: var(--gray4); opacity: .7; font-weight: 400; }
        .cp-input:hover { box-shadow: inset 0 0 0 1.5px var(--gray3); }
        .cp-input:focus { background: #fff; box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .cp-input::-webkit-inner-spin-button, .cp-input::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        .cp-input[type="number"] { -moz-appearance: textfield; }
        select.cp-input { padding-right: 42px; cursor: pointer;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236B6560' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
          background-repeat: no-repeat; background-position: right 16px center; }
        .cp-area { height: auto; min-height: 124px; padding: 14px 16px; line-height: 1.55; resize: none; }
        .cp-field.has-err .cp-input { background: #FFFBFA; box-shadow: inset 0 0 0 2px #E0533D, 0 0 0 4px rgba(224,83,61,.1); }
        .cp-err-text { margin: 7px 0 0 2px; font-size: 14px; font-weight: 600; color: #C2412D; }

        .cp-actbar { position: sticky; bottom: 12px; z-index: 5; padding: 16px; box-shadow: var(--sh-2); }
        .cp-acts { display: flex; gap: 10px; }
        .cp-acts .an-btn { flex: 1; min-width: 0; }
        .cp-save:disabled, .cp-cancel:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; }
        .cp-req-note { margin-top: 10px; text-align: center; font-size: 14px; color: var(--gray4); }

        /* Confirm pop-up: centred on laptop, rises from the bottom on phones */
        .cp-modal { position: fixed; inset: 0; z-index: 200; display: flex; align-items: center; justify-content: center; padding: 24px; }
        .cp-scrim { position: absolute; inset: 0; background: rgba(17,17,26,.42); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: cpFade .2s ease; }
        .cp-sheet { position: relative; width: 100%; max-width: 420px; max-height: 90vh; overflow-y: auto; padding: 26px; border-radius: 28px; background: #fff; box-shadow: var(--sh-2); animation: cpSheet .32s var(--ease); }
        .cp-sheet-title { font-size: 21px; font-weight: 700; letter-spacing: -.02em; }
        .cp-sheet-desc { margin: 8px 0 22px; font-size: 15.5px; color: var(--gray4); line-height: 1.55; }
        .cp-sheet-act { display: flex; gap: 10px; }
        .cp-sheet-act .an-btn { flex: 1; height: 50px; padding: 0 16px; }
        .cp-btn-danger { background: #C2412D; color: #fff; box-shadow: 0 10px 22px -12px rgba(194,65,45,.8); }
        .cp-btn-danger:hover { background: #A9361F; }
        .cp-sheet-act .an-btn:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; }

        /* Loading skeleton */
        .cp-sk { border-radius: 999px; background: linear-gradient(90deg, var(--gray1) 25%, #EFE9E2 50%, var(--gray1) 75%); background-size: 200% 100%; animation: cpShim 1.2s linear infinite; }
        @keyframes cpShim { from { background-position: 200% 0; } to { background-position: -200% 0; } }
        .cp-sk-hero { overflow: hidden; margin-bottom: 16px; }
        .cp-sk-banner { height: 116px; border-radius: 0; background: linear-gradient(90deg, #FBE7DB 25%, #FDF0E6 50%, #FBE7DB 75%); background-size: 200% 100%; }
        .cp-sk-hero-body { padding: 0 28px 26px; }
        .cp-sk-logo { width: 96px; height: 96px; margin-top: -48px; border-radius: 28px; border: 4px solid #fff; }
        .cp-sk-card { padding: 24px; display: grid; gap: 12px; align-content: start; min-height: 190px; }
        .cp-sk-tall { min-height: 360px; }
        .cp-sk-l1 { width: 42%; height: 16px; margin-top: 16px; }
        .cp-sk-card .cp-sk-l1 { margin: 0 0 8px; }
        .cp-sk-l2 { width: 28%; height: 12px; margin-top: 10px; }
        .cp-sk-l3 { width: 100%; height: 12px; }
        .cp-sk-l3:last-child { width: 72%; }

        @keyframes cpIn { from { opacity: 0; transform: translateY(14px); } }
        @keyframes cpPop { from { opacity: 0; transform: scale(.6); } }
        @keyframes cpSheet { from { opacity: 0; transform: translateY(24px) scale(.98); } }
        @keyframes cpFade { from { opacity: 0; } }

        @media (max-width: 999px) {
          .cp-grid { grid-template-columns: minmax(0, 1fr); }
        }
        @media (max-width: 640px) {
          .cp { padding: calc(20px + env(safe-area-inset-top)) 16px calc(40px + env(safe-area-inset-bottom)); }
          .cp-hero { border-radius: 22px; }
          .cp-banner, .cp-sk-banner { height: 96px; }
          .cp-hero-body, .cp-sk-hero-body { padding: 0 18px 20px; }
          .cp-logo, .cp-sk-logo { width: 84px; height: 84px; margin-top: -42px; border-radius: 24px; }
          .cp-name { font-size: 25px; }
          .cp-tag { font-size: 15.5px; }
          .cp-edit-btn { top: 12px; right: 12px; height: 38px; padding: 0 14px; font-size: 14px; }
          .cp-sec { padding: 20px 16px; border-radius: 22px; }
          .cp-two { grid-template-columns: minmax(0, 1fr); }
          .cp-dz { border-radius: 22px; }
          .cp-dz-head { padding: 18px 16px; }
          .cp-dz-inner { margin: 0 16px; padding: 16px 0 18px; }
          .cp-dz-btn { width: 100%; }
          .cp-actbar { bottom: calc(10px + env(safe-area-inset-bottom)); padding: 12px; border-radius: 22px; }
          .cp-acts { gap: 8px; }
          .cp-acts .an-btn { height: 48px; padding: 0 12px; }
          .cp-acts .cp-save { flex: 1.35; }
          .cp-modal { align-items: flex-end; padding: 0 12px calc(12px + env(safe-area-inset-bottom)); }
          .cp-sheet { padding: 22px 20px 20px; border-radius: 26px; }
          .cp-sheet-act { flex-direction: column-reverse; }
          .cp-sheet-act .an-btn { flex: none; width: 100%; }
          .cp-sk-card { padding: 20px 16px; border-radius: 22px; }
        }
        @media (max-width: 380px) {
          .cp-name { font-size: 23px; }
          .cp-chip { height: 30px; padding: 0 11px; font-size: 13.5px; }
          .cp-acts .an-btn { font-size: 15px; }
        }
`;

// lucide-react no longer ships brand icons, so LinkedIn's logo is inlined.
function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  );
}

// ─── Confirm dialog ───────────────────────────────────────────────────

interface ConfirmState {
  open: boolean;
  title: string;
  description: string;
  cta: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
}

const closedConfirm: ConfirmState = {
  open: false,
  title: "",
  description: "",
  cta: "",
  onConfirm: () => {},
};

function ConfirmDialog({
  state,
  loading,
  onCancel,
}: {
  state: ConfirmState;
  loading: boolean;
  onCancel: () => void;
}) {
  if (!state.open) return null;

  return (
    <div className="cp-modal">
      <div
        className="cp-scrim"
        onClick={loading ? undefined : onCancel}
      />
      <div
        role="dialog"
        aria-modal="true"
        className="cp-sheet"
      >
        <h3 className="cp-sheet-title">{state.title}</h3>
        <p className="cp-sheet-desc">
          {state.description}
        </p>
        <div className="cp-sheet-act">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="an-btn an-btn-outline"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={state.onConfirm}
            disabled={loading}
            className={`an-btn ${
              state.danger ? "cp-btn-danger" : "an-btn-primary"
            }`}
          >
            {loading ? "Deleting..." : state.cta}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Small building blocks ────────────────────────────────────────────

function SectionCard({
  title,
  subtitle,
  icon: Icon,
  children,
}: {
  title: string;
  subtitle?: string;
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <div className="an-card cp-sec">
      <div className="cp-sec-head">
        <div className="cp-sec-ico">
          <Icon size={19} strokeWidth={2.2} />
        </div>
        <div className="cp-sec-txt">
          <h2 className="cp-sec-title">{title}</h2>
          {subtitle && <p className="cp-sec-sub">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

// Long-form text block (vision, about, perks) in view mode.
function TextBlock({ value, emptyText }: { value: string; emptyText: string }) {
  return value ? (
    <p className="cp-text">{value}</p>
  ) : (
    <p className="cp-text is-empty">{emptyText}</p>
  );
}

// Label + value row with an icon tile. Renders as a link when href is given.
function InfoRow({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  href?: string;
}) {
  return (
    <div className="cp-info">
      <div className="cp-info-ico">
        <Icon className="cp-info-svg" />
      </div>
      <div className="cp-info-txt">
        <p className="cp-info-label">{label}</p>
        {value ? (
          href ? (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="cp-info-link"
            >
              {value}
            </a>
          ) : (
            <p className="cp-info-val">{value}</p>
          )
        ) : (
          <p className="cp-info-none">Not set</p>
        )}
      </div>
    </div>
  );
}

function FormField({
  label,
  required,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`cp-field${error ? " has-err" : ""}`}>
      <label className="cp-label">
        {label} {required && <span className="cp-req">*</span>}
      </label>
      {children}
      {error && <p className="cp-err-text">{error}</p>}
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="cp-chip">
      {children}
    </span>
  );
}

function ProfileSkeleton() {
  return (
    <div className="cp">
      <style>{PAGE_CSS}</style>
      <div className="cp-col">
        <div className="an-card cp-sk-hero">
          <div className="cp-sk cp-sk-banner" />
          <div className="cp-sk-hero-body">
            <div className="cp-sk cp-sk-logo" />
            <div className="cp-sk cp-sk-l1" />
            <div className="cp-sk cp-sk-l2" />
          </div>
        </div>
        <div className="cp-grid">
          <div className="cp-main">
            <div className="an-card cp-sk-card">
              <div className="cp-sk cp-sk-l1" />
              <div className="cp-sk cp-sk-l3" />
              <div className="cp-sk cp-sk-l3" />
            </div>
            <div className="an-card cp-sk-card">
              <div className="cp-sk cp-sk-l1" />
              <div className="cp-sk cp-sk-l3" />
              <div className="cp-sk cp-sk-l3" />
            </div>
          </div>
          <div className="an-card cp-sk-card cp-sk-tall">
            <div className="cp-sk cp-sk-l1" />
            <div className="cp-sk cp-sk-l3" />
            <div className="cp-sk cp-sk-l3" />
            <div className="cp-sk cp-sk-l3" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────

export default function RecruiterProfilePage() {
  const router = useRouter();

  const [initialLoading, setInitialLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [savedProfile, setSavedProfile] =
    useState<RecruiterProfile>(emptyProfile);
  const [form, setForm] = useState<RecruiterProfile>(emptyProfile);

  const [logoUploading, setLogoUploading] = useState(false);
  const [logoError, setLogoError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [dangerZoneOpen, setDangerZoneOpen] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState>(closedConfirm);
  const [deleting, setDeleting] = useState(false);

  const websiteValid =
    form.website.trim() === "" || URL_REGEX.test(form.website.trim());
  const linkedinValid =
    form.linkedin_url.trim() === "" || URL_REGEX.test(form.linkedin_url.trim());
  const foundedYearValid =
    form.founded_year.trim() === "" ||
    (Number(form.founded_year) >= 1900 && Number(form.founded_year) <= CURRENT_YEAR);

  const isValid =
    form.company_name.trim() !== "" &&
    form.industry.trim() !== "" &&
    form.company_size.trim() !== "" &&
    websiteValid &&
    linkedinValid &&
    foundedYearValid;

  useEffect(() => {
    async function loadProfile() {
      try {
        const token = localStorage.getItem("access_token");

        const res = await fetch(`${API_URL}/recruiter/profile`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (res.status === 404) {
          // No profile yet — send them through onboarding instead.
          router.push("/recruiter/onboarding");
          return;
        }

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.detail || "Failed to load profile");
        }

        const merged = sanitizeProfile({
          ...data.profile,
          founded_year: data.profile.founded_year
            ? String(data.profile.founded_year)
            : "",
        });
        setSavedProfile(merged);
        setForm(merged);
      } catch (err) {
        console.error(err);
        setError("We couldn't load your profile. Please refresh.");
      } finally {
        setInitialLoading(false);
      }
    }

    loadProfile();
  }, [router]);

  function handleStartEdit() {
    setForm(savedProfile);
    setError("");
    setIsEditing(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleCancelEdit() {
    setForm(savedProfile);
    setError("");
    setIsEditing(false);
  }

  function handleLogoClick() {
    if (logoUploading) return;
    fileInputRef.current?.click();
  }

  async function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setLogoError("");

    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      setLogoError("Use a JPEG, PNG, or WEBP image");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_LOGO_SIZE) {
      setLogoError("Image must be under 200kb");
      e.target.value = "";
      return;
    }

    setLogoUploading(true);

    try {
      const token = localStorage.getItem("access_token");
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`${API_URL}/recruiter/profile/logo`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!res.ok) {
        throw new Error("Failed to upload logo");
      }

      const data = await res.json();
      const newLogoUrl = (data.profile.logo_url as string) || "";

      setSavedProfile((prev) => ({ ...prev, logo_url: newLogoUrl }));
      setForm((prev) => ({ ...prev, logo_url: newLogoUrl }));
    } catch (err) {
      console.error(err);
      setLogoError("Upload failed. Please try again.");
    } finally {
      setLogoUploading(false);
      e.target.value = "";
    }
  }

  async function handleSave() {
    if (!isValid) return;

    try {
      setSaving(true);
      setError("");
      setSaved(false);

      const token = localStorage.getItem("access_token");

      const payload = {
        ...form,
        company_name: form.company_name.trim(),
        industry: form.industry.trim(),
        website: form.website.trim() || null,
        about: form.about.trim() || null,
        location: form.location.trim() || null,
        remote_policy: form.remote_policy || null,
        company_vision: form.company_vision.trim() || null,
        founded_year: form.founded_year.trim()
          ? parseInt(form.founded_year, 10)
          : null,
        funding_stage: form.funding_stage || null,
        linkedin_url: form.linkedin_url.trim() || null,
        perks_benefits: form.perks_benefits.trim() || null,
      };

      const res = await fetch(`${API_URL}/recruiter/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        const message = Array.isArray(data.detail)
          ? data.detail[0]?.msg || "Please check your inputs."
          : data.detail || "We couldn't save your profile. Please try again.";
        throw new Error(message);
      }

      const merged = sanitizeProfile({
        ...form,
        founded_year: form.founded_year ? String(form.founded_year) : "",
      });
      setSavedProfile(merged);
      setIsEditing(false);
      setSaved(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "We couldn't save your profile. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    try {
      setDeleting(true);
      setError("");

      const token = localStorage.getItem("access_token");

      const res = await fetch(`${API_URL}/recruiter/profile`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(
          data.detail || "We couldn't delete your account. Please try again."
        );
      }

      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      // Stay in the "Deleting..." state until the redirect completes.
      router.push("/");
    } catch (err) {
      console.error(err);
      setDeleting(false);
      setConfirm(closedConfirm);
      setError(
        err instanceof Error
          ? err.message
          : "We couldn't delete your account. Please try again."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  if (initialLoading) {
    return <ProfileSkeleton />;
  }

  const p = savedProfile;
  const companySizeLabel = p.company_size
    ? p.company_size === "500+"
      ? "500+ employees"
      : `${p.company_size} employees`
    : "";
  const remoteLabel = p.remote_policy
    ? remotePolicyLabels[p.remote_policy] ?? p.remote_policy
    : "";
  const fundingLabel = p.funding_stage
    ? fundingStageLabels[p.funding_stage] ?? p.funding_stage
    : "";

  return (
    <div className="cp">
      <style>{PAGE_CSS}</style>
      <ConfirmDialog
        state={confirm}
        loading={deleting}
        onCancel={() => setConfirm(closedConfirm)}
      />

      <div className="cp-col">
        {/* Hero card */}
        <div className="an-card cp-hero">
          <div className="cp-banner" aria-hidden="true">
            <span className="cp-blob cp-blob-1" />
            <span className="cp-blob cp-blob-2" />
          </div>

          <div className="cp-hero-body">
            {/* Logo */}
            <div
              className="cp-logo"
              onClick={handleLogoClick}
              title="Change company logo"
            >
              {p.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={p.logo_url}
                  alt="Company logo"
                  className="cp-logo-img"
                />
              ) : (
                <Building2 size={34} strokeWidth={2} />
              )}

              {logoUploading ? (
                <div className="cp-logo-busy">
                  <div className="cp-spin-w" />
                </div>
              ) : (
                <div className="cp-logo-hover">
                  <Pencil size={16} strokeWidth={2.4} />
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleLogoChange}
                className="cp-file"
              />
            </div>

            {/* Title + chips */}
            <div className="cp-id">
              <h1 className="cp-name">
                {p.company_name || "Company Profile"}
              </h1>
              <p className="cp-tag">
                {isEditing
                  ? "Update your company details"
                  : "Your company details, visible to developers"}
              </p>
              {!isEditing && (p.industry || companySizeLabel || fundingLabel || remoteLabel) && (
                <div className="cp-chips">
                  {p.industry && <Chip>{p.industry}</Chip>}
                  {companySizeLabel && <Chip>{companySizeLabel}</Chip>}
                  {fundingLabel && <Chip>{fundingLabel}</Chip>}
                  {remoteLabel && <Chip>{remoteLabel}</Chip>}
                </div>
              )}
              {logoError && (
                <p className="cp-logo-err">{logoError}</p>
              )}
            </div>

            {!isEditing && (
              <button
                type="button"
                onClick={handleStartEdit}
                className="cp-edit-btn"
              >
                <Pencil size={15} strokeWidth={2.4} />
                Edit profile
              </button>
            )}
          </div>
        </div>

        {/* Banners */}
        {error && (
          <div className="cp-alert cp-alert-err">
            <AlertCircle size={17} strokeWidth={2.2} />
            <span>{error}</span>
          </div>
        )}
        {saved && !isEditing && (
          <div className="cp-alert cp-alert-ok">
            <CheckCircle2 size={17} strokeWidth={2.2} />
            <span>Profile saved.</span>
          </div>
        )}

        {!isEditing ? (
          /* ── View mode ─────────────────────────────────────────── */
          <>
            <div className="cp-grid">
              <div className="cp-main">
                <SectionCard title="About company" subtitle="Who you are and what makes you unique" icon={Info}>
                  <TextBlock value={p.about} emptyText="Add a short description so developers know who you are." />
                </SectionCard>

                <SectionCard title="Company vision" subtitle="What you're building towards" icon={Target}>
                  <TextBlock value={p.company_vision} emptyText="Share your mission and where the company is headed." />
                </SectionCard>

                <SectionCard title="Perks & benefits" subtitle="Why developers will want to join" icon={Gift}>
                  <TextBlock value={p.perks_benefits} emptyText="List the perks that set you apart." />
                </SectionCard>
              </div>

              <div className="cp-side">
                <SectionCard title="Company details" icon={Building2}>
                  <div className="cp-infos">
                    <InfoRow icon={Users} label="Company size" value={companySizeLabel} />
                    <InfoRow icon={CalendarDays} label="Founded" value={p.founded_year} />
                    <InfoRow icon={Rocket} label="Funding stage" value={fundingLabel} />
                    <InfoRow icon={MapPin} label="Location" value={p.location} />
                    <InfoRow icon={Wifi} label="Remote policy" value={remoteLabel} />
                    <InfoRow icon={Globe} label="Website" value={p.website} href={p.website || undefined} />
                    <InfoRow
                      icon={LinkedInIcon}
                      label="LinkedIn"
                      value={p.linkedin_url}
                      href={p.linkedin_url || undefined}
                    />
                  </div>
                </SectionCard>
              </div>
            </div>

            {/* ── Danger zone (collapsible) ── */}
            <div className="an-card cp-dz">
              <button
                type="button"
                onClick={() => setDangerZoneOpen((v) => !v)}
                aria-expanded={dangerZoneOpen}
                className="cp-dz-head"
              >
                <div className="cp-dz-left">
                  <div className="cp-dz-ico">
                    <Shield size={19} strokeWidth={2.2} />
                  </div>
                  <div>
                    <p className="cp-dz-t">Danger zone</p>
                    <p className="cp-dz-s">Account deletion</p>
                  </div>
                </div>
                <ChevronDown
                  size={20}
                  strokeWidth={2.4}
                  className={`cp-dz-chev${
                    dangerZoneOpen ? " open" : ""
                  }`}
                />
              </button>

              <div
                className={`cp-dz-body${
                  dangerZoneOpen ? " open" : ""
                }`}
              >
                <div className="cp-dz-clip">
                  <div className="cp-dz-inner">
                    <div className="cp-dz-row">
                      <div className="cp-dz-txt">
                        <p className="cp-dz-rt">Delete account</p>
                        <p className="cp-dz-rs">
                          Permanently deletes your account, company profile, jobs, and all related data.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirm({
                            open: true,
                            title: "Delete account?",
                            description:
                              "This action cannot be undone. Your account, company profile, job postings, applications received, credits, and all related data will be permanently erased. You can sign up again afterwards with a fresh account.",
                            cta: "Delete account",
                            danger: true,
                            onConfirm: handleDeleteAccount,
                          })
                        }
                        className="cp-dz-btn"
                      >
                        <Trash2 size={15} strokeWidth={2.4} />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* ── Edit mode ─────────────────────────────────────────── */
          <div className="cp-edit">
            <SectionCard title="Basics" subtitle="The essentials developers see first" icon={Building2}>
              <div className="cp-stack">
                <FormField label="Company Name" required>
                  <input
                    className={inputClass}
                    value={form.company_name}
                    onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                    placeholder="Acme Inc."
                  />
                </FormField>

                <div className="cp-two">
                  <FormField label="Industry" required>
                    <input
                      className={inputClass}
                      value={form.industry}
                      onChange={(e) => setForm({ ...form, industry: e.target.value })}
                      placeholder="Fintech"
                    />
                  </FormField>

                  <FormField label="Company Size" required>
                    <select
                      className={inputClass}
                      value={form.company_size}
                      onChange={(e) => setForm({ ...form, company_size: e.target.value })}
                    >
                      <option value="">Select</option>
                      <option value="1-10">1-10 Employees</option>
                      <option value="11-50">11-50 Employees</option>
                      <option value="51-200">51-200 Employees</option>
                      <option value="201-500">201-500 Employees</option>
                      <option value="500+">500+</option>
                    </select>
                  </FormField>

                  <FormField label="Founded Year" error={!foundedYearValid ? "Enter a valid year" : undefined}>
                    <input
                      type="number"
                      className={inputClass}
                      value={form.founded_year}
                      onChange={(e) => setForm({ ...form, founded_year: e.target.value })}
                      placeholder="2021"
                      min={1900}
                      max={CURRENT_YEAR}
                    />
                  </FormField>

                  <FormField label="Funding Stage">
                    <select
                      className={inputClass}
                      value={form.funding_stage}
                      onChange={(e) => setForm({ ...form, funding_stage: e.target.value })}
                    >
                      <option value="">Select</option>
                      <option value="bootstrapped">Bootstrapped</option>
                      <option value="pre-seed">Pre-seed</option>
                      <option value="seed">Seed</option>
                      <option value="series-a">Series A</option>
                      <option value="series-b-plus">Series B+</option>
                      <option value="public">Public</option>
                    </select>
                  </FormField>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Location & links" subtitle="Where you work and where to find you" icon={MapPin}>
              <div className="cp-two">
                <FormField label="Location">
                  <input
                    className={inputClass}
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Bangalore, India"
                  />
                </FormField>

                <FormField label="Remote Policy">
                  <select
                    className={inputClass}
                    value={form.remote_policy}
                    onChange={(e) => setForm({ ...form, remote_policy: e.target.value })}
                  >
                    <option value="">Select</option>
                    <option value="onsite">Onsite</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="remote">Remote</option>
                  </select>
                </FormField>

                <FormField
                  label="Website"
                  error={!websiteValid ? "Enter a valid URL starting with http:// or https://" : undefined}
                >
                  <input
                    className={inputClass}
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                    placeholder="https://company.com"
                  />
                </FormField>

                <FormField
                  label="LinkedIn URL"
                  error={!linkedinValid ? "Enter a valid URL starting with http:// or https://" : undefined}
                >
                  <input
                    className={inputClass}
                    value={form.linkedin_url}
                    onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })}
                    placeholder="https://linkedin.com/company/acme"
                  />
                </FormField>
              </div>
            </SectionCard>

            <SectionCard title="Your story" subtitle="Help developers get excited about joining" icon={Info}>
              <div className="cp-stack">
                <FormField label="About Company">
                  <textarea
                    className={textareaClass}
                    value={form.about}
                    onChange={(e) => setForm({ ...form, about: e.target.value })}
                    placeholder="Tell developers about your company, culture, mission and what makes it unique..."
                    maxLength={2000}
                  />
                </FormField>

                <FormField label="Company Vision">
                  <textarea
                    className={textareaClass}
                    value={form.company_vision}
                    onChange={(e) => setForm({ ...form, company_vision: e.target.value })}
                    placeholder="What is your company building towards? What's the mission?"
                    maxLength={2000}
                  />
                </FormField>

                <FormField label="Perks & Benefits">
                  <textarea
                    className={textareaClass}
                    value={form.perks_benefits}
                    onChange={(e) => setForm({ ...form, perks_benefits: e.target.value })}
                    placeholder="Health insurance, equity, remote stipend, learning budget..."
                    maxLength={2000}
                  />
                </FormField>
              </div>
            </SectionCard>

            {/* Action bar */}
            <div className="an-card cp-actbar">
              <div className="cp-acts">
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  disabled={saving}
                  className="an-btn an-btn-outline cp-cancel"
                >
                  <X size={17} strokeWidth={2.4} />
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!isValid || saving}
                  className="an-btn an-btn-primary cp-save"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>

              {!isValid && (
                <p className="cp-req-note">
                  Company name, industry, and company size are required.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}