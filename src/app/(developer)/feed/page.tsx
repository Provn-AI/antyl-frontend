"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
} from "framer-motion";
import {
  X,
  CheckCircle2,
  Clock,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Zap,
  MapPin,
  Briefcase,
  Building2,
} from "lucide-react";

import JobCard from "@/components/jobs/JobCard";
import DeveloperNavbar from "../components/DeveloperNavbar";
import { swipeJob, getSwipeStatus } from "@/services/swipe.service";
import { getJobFeed } from "@/services/job.service";
import { getMyProfile } from "@/services/developer.service";

interface Job {
  id: string;
  title: string;
  location: string;
  job_type: string;
  is_remote: boolean;
  salary_min: number;
  salary_max: number;
  required_tech_stack: string[];
  similarity_score: number;
}

type ToastState = "applied" | "skipped" | "limit_reached" | null;
type ExitDirection = "left" | "right";

// Shared styles for this page (Antyl UI kit + page block)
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

        /* ================= THIS PAGE: job feed ================= */
        @media (min-width: 768px) { .fd { display: flex; } }
        .fd-main { flex: 1; min-width: 0; }
        .fd-wrap { min-height: 100vh; width: 100%; background: var(--gray1); padding: 40px 18px 72px; }
        .fd-col { width: 100%; max-width: 680px; margin: 0 auto; transition: max-width .2s; }
        .fd-col.wide { max-width: 900px; }

        .fd-head { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 20px; }
        .fd-head h1 { font-size: 30px; font-weight: 700; letter-spacing: -.03em; line-height: 1.15; }
        .fd-head p { font-size: 16px; color: var(--gray4); margin-top: 4px; }
        .fd-quota { display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 16px; background: #fff; box-shadow: var(--sh-0); flex-shrink: 0; }
        .fd-quota svg { color: var(--coral-d); flex-shrink: 0; }
        .fd-quota p { font-size: 14.5px; font-weight: 700; white-space: nowrap; }
        .fd-quota.off { background: transparent; box-shadow: inset 0 0 0 1.5px var(--gray2); }
        .fd-quota.off svg { color: var(--gray3); }
        .fd-quota.off p { color: var(--gray4); }
        .fd-qbar { height: 4px; border-radius: 2px; background: var(--gray2); margin-top: 6px; overflow: hidden; }
        .fd-qbar i { display: block; height: 100%; border-radius: 2px; background: var(--grad-90); transition: width .5s var(--ease); }

        .fd-toast { position: fixed; top: 18px; left: 50%; transform: translateX(-50%); z-index: 210; display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 18px;
          border-radius: 999px; font-size: 15px; font-weight: 700; white-space: nowrap; max-width: 92vw; box-shadow: var(--sh-2); }
        @media (min-width: 640px) { .fd-toast { left: auto; right: 24px; top: 24px; transform: none; } }
        .fd-toast.ok { background: #E7F8F0; color: #047857; }
        .fd-toast.skip { background: #FCEDEA; color: #C2412D; }
        .fd-toast.limit { background: #FFF1DC; color: #B45309; }

        .fd-stack { display: flex; flex-direction: column; align-items: center; }
        .fd-note { width: 100%; display: flex; align-items: center; gap: 10px; padding: 12px 16px; border-radius: 16px; font-size: 15px; font-weight: 600; line-height: 1.45; margin-bottom: 12px; }
        .fd-note svg { flex-shrink: 0; }
        .fd-note.warn { background: #FFF1DC; color: #B45309; }
        .fd-note.info { background: #fff; color: var(--gray4); box-shadow: var(--sh-0); justify-content: center; text-align: center; }
        .fd-note.info svg { color: var(--gray3); }
        .fd-prog { width: 100%; height: 6px; border-radius: 3px; background: var(--gray2); margin-bottom: 16px; overflow: hidden; }
        .fd-prog i { display: block; height: 100%; border-radius: 3px; background: var(--ink); transition: width .3s var(--ease); }
        .fd-deck { position: relative; width: 100%; min-height: 420px; }
        .fd-swipe { position: absolute; top: 0; left: 0; right: 0; cursor: grab; }
        .fd-swipe:active { cursor: grabbing; }
        .fd-stamp { position: absolute; top: 22px; z-index: 10; padding: 4px 14px; border: 3px solid; border-radius: 12px; background: rgba(255,255,255,.85);
          backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); font-size: 24px; font-weight: 800; letter-spacing: .04em; pointer-events: none; }
        .fd-stamp.apply { left: 22px; color: #10B981; border-color: #10B981; rotate: -12deg; }
        .fd-stamp.skip { right: 22px; color: #E0533D; border-color: #E0533D; rotate: 12deg; }

        .fd-browse { display: flex; align-items: center; gap: 2px; margin-top: 22px; padding: 4px; border-radius: 999px; background: #fff; box-shadow: var(--sh-0); }
        .fd-browse button, .fd-browse > span.fd-bb { display: inline-flex; align-items: center; gap: 4px; height: 38px; padding: 0 14px; border: 0; border-radius: 999px; background: none;
          font-family: var(--font); font-size: 15px; font-weight: 600; color: var(--gray4); cursor: pointer; transition: background .2s, color .2s; }
        .fd-browse button:hover:not(:disabled) { background: var(--gray1); color: var(--ink); }
        .fd-browse button:disabled { opacity: .35; cursor: not-allowed; }
        .fd-count { padding: 0 10px; font-size: 14px; font-weight: 700; color: var(--gray4); font-variant-numeric: tabular-nums; }
        .fd-acts { display: flex; align-items: center; justify-content: center; gap: 12px; margin-top: 18px; width: 100%; }
        .fd-acts .an-btn { min-width: 160px; }
        .fd-skip:hover:not(:disabled) { background: #FCEDEA; color: #C2412D; box-shadow: inset 0 0 0 1.5px rgba(224,83,61,.35); }
        .fd-acts .an-btn:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; transform: none; }
        .fd-left { font-size: 15px; color: var(--gray4); margin-top: 18px; text-align: center; padding: 0 16px; }

        .fd-done { padding: 56px 24px; text-align: center; border-radius: 28px; }
        .fd-done-ico { width: 64px; height: 64px; border-radius: 20px; display: grid; place-items: center; margin: 0 auto 18px; background: #E7F8F0; color: #047857; }
        .fd-done h2 { font-size: 24px; font-weight: 700; letter-spacing: -.02em; margin-bottom: 8px; }
        .fd-done p { font-size: 16px; color: var(--gray4); line-height: 1.55; max-width: 380px; margin: 0 auto; }
        .fd-link { display: inline-flex; align-items: center; gap: 4px; margin-top: 20px; border: 0; background: none; font-family: var(--font); font-size: 15px; font-weight: 700; color: var(--coral-d); cursor: pointer; }
        .fd-link:hover { text-decoration: underline; }

        .fd-empty { position: relative; overflow: hidden; min-height: 500px; display: flex; align-items: center; justify-content: center; padding: 48px 32px; border-radius: 28px; }
        .fd-empty-in { position: relative; display: flex; align-items: center; justify-content: center; gap: 40px; width: 100%; max-width: 760px; }
        .fd-empty img { width: 260px; height: 260px; object-fit: contain; flex-shrink: 0; user-select: none; }
        .fd-empty h2 { font-size: 26px; font-weight: 700; letter-spacing: -.02em; margin-bottom: 8px; }
        .fd-empty p { font-size: 16.5px; color: var(--gray4); line-height: 1.55; margin-bottom: 24px; max-width: 420px; }
        .fd-empty-acts { display: flex; gap: 10px; flex-wrap: wrap; }
        .fd-soft { background: var(--gray1); color: var(--ink); }
        .fd-soft:hover { background: var(--gray2); }

        .fd-sk-card { min-height: 420px; padding: 28px; }
        .fd-sk { border-radius: 999px; background: linear-gradient(90deg, var(--gray1) 25%, #EFE9E2 50%, var(--gray1) 75%); background-size: 200% 100%; animation: fdShim 1.2s linear infinite; }
        @keyframes fdShim { from { background-position: 200% 0; } to { background-position: -200% 0; } }

        .fd-modal { position: fixed; inset: 0; z-index: 200; display: flex; align-items: flex-end; justify-content: center; padding: 0 12px calc(12px + env(safe-area-inset-bottom)); }
        @media (min-width: 640px) { .fd-modal { align-items: center; padding: 24px; } }
        .fd-scrim { position: absolute; inset: 0; background: rgba(17,17,26,.4); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); }
        .fd-sheet { position: relative; width: 100%; max-width: 400px; max-height: 90vh; overflow-y: auto; padding: 24px; border-radius: 28px; background: #fff; box-shadow: var(--sh-2); text-align: center; }
        .fd-sheet-ico { width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center; margin: 0 auto 16px; }
        .fd-sheet h3 { font-size: 21px; font-weight: 700; letter-spacing: -.02em; }
        .fd-sheet p { font-size: 15.5px; color: var(--gray4); line-height: 1.55; margin: 6px 0 22px; }
        .fd-sheet p span { color: var(--ink); font-weight: 600; }
        .fd-sheet-act { display: flex; gap: 10px; }
        .fd-sheet-act .an-btn { flex: 1; height: 50px; padding: 0 16px; }
        .fd-danger { background: #E0533D; color: #fff; }
        .fd-danger:hover { background: #C9442F; }

        .fd-demo { width: 100%; margin-bottom: 24px; pointer-events: none; user-select: none; }
        .fd-demo-card { overflow: hidden; border-radius: 32px; box-shadow: var(--sh-2); background: #fff; }
        .fd-demo-top { position: relative; padding: 24px 24px 56px; background: linear-gradient(135deg, #FF6B4D 0%, #FFB347 100%); }
        .fd-demo-match { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border-radius: 999px; background: #E7F8F0; color: #047857; font-size: 13.5px; font-weight: 700; }
        .fd-demo-match i { width: 7px; height: 7px; border-radius: 50%; background: #10B981; }
        .fd-demo-tag { position: absolute; top: 22px; right: 22px; height: 30px; padding: 0 12px; display: inline-flex; align-items: center; border-radius: 999px; background: rgba(255,255,255,.22); color: #fff; font-size: 12px; font-weight: 800; letter-spacing: .1em; }
        .fd-demo-logo { position: absolute; left: 24px; bottom: -28px; width: 58px; height: 58px; border-radius: 18px; display: grid; place-items: center; background: #fff; box-shadow: var(--sh-1); font-size: 22px; font-weight: 800; color: var(--coral-d); }
        .fd-demo-body { padding: 42px 24px 22px; }
        .fd-demo-co { display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 600; color: var(--gray4); }
        .fd-demo-body h3 { font-size: 24px; font-weight: 800; letter-spacing: -.02em; margin: 4px 0 12px; }
        .fd-demo-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
        .fd-demo-chips span { display: inline-flex; align-items: center; gap: 5px; height: 30px; padding: 0 12px; border-radius: 999px; background: var(--gray1); font-size: 13.5px; font-weight: 600; color: var(--gray4); }
        .fd-demo-pay { font-size: 26px; font-weight: 800; margin-bottom: 16px; }
        .fd-demo-pay em { font-style: normal; color: var(--gray3); font-weight: 400; margin: 0 4px; }
        .fd-demo-pay small { font-size: 14px; font-weight: 600; color: var(--gray4); margin-left: 4px; }
        .fd-demo-tech { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 18px; }
        .fd-demo-tech span { height: 28px; padding: 0 11px; display: inline-flex; align-items: center; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2); font-size: 13px; font-weight: 600; }
        .fd-demo-foot { padding-top: 14px; border-top: 1px solid var(--gray1); text-align: center; }
        .fd-demo-foot p:first-child { font-size: 13.5px; font-weight: 700; color: var(--gray4); }
        .fd-demo-foot p:last-child { font-size: 13.5px; font-weight: 600; color: var(--coral-d); margin-top: 4px; }
        .fd-demo .fd-browse { margin: 22px auto 0; width: fit-content; }
        .fd-mock { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 52px; min-width: 160px; padding: 0 24px; border-radius: 999px; font-size: 16px; font-weight: 700; }
        .fd-mock.skip { background: #fff; color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--gray2); }
        .fd-mock.apply { background: var(--coral); color: #fff; }

        @media (min-width: 768px) { .fd-wrap { padding: 48px 28px 80px; } }
        @media (max-width: 900px) {
          .fd-empty-in { flex-direction: column; gap: 24px; text-align: center; }
          .fd-empty img { width: 200px; height: 200px; }
          .fd-empty p { margin-left: auto; margin-right: auto; }
          .fd-empty-acts { justify-content: center; }
        }
        @media (max-width: 640px) {
          .fd-wrap { padding: 24px 16px 64px; }
          .fd-head { flex-direction: column; align-items: flex-start; gap: 12px; margin-bottom: 16px; }
          .fd-head h1 { font-size: 26px; }
          .fd-head p { font-size: 15.5px; }
          .fd-acts .an-btn, .fd-mock { flex: 1; min-width: 0; }
          .fd-done { padding: 44px 20px; border-radius: 24px; }
          .fd-empty { min-height: 420px; padding: 36px 20px; border-radius: 24px; }
          .fd-empty img { width: 140px; height: 140px; }
          .fd-empty h2 { font-size: 22px; }
          .fd-empty-acts { flex-direction: column; width: 100%; }
          .fd-empty-acts .an-btn { width: 100%; }
          .fd-sheet-act { flex-direction: column-reverse; }
          .fd-sk-card { padding: 20px; }
          .fd-demo-card { border-radius: 26px; }
        }
`;

// Closes a modal on Escape while it is open.
function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
}

function SwipeCard({
  job,
  onSwipeRight,
  onRequestSkip,
  applyDisabled,
  exitDirection,
}: {
  job: Job;
  onSwipeRight: () => void;
  onRequestSkip: () => void;
  applyDisabled: boolean;
  exitDirection: ExitDirection;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 0, 200], [-8, 0, 8]);
  const applyOpacity = useTransform(x, [0, 120], [0, 1]);
  const skipOpacity = useTransform(x, [-120, 0], [1, 0]);

  return (
    <motion.div
      style={{ x, rotate, touchAction: "pan-y" }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.7}
      whileDrag={{ scale: 1.03 }}
      onDragEnd={(_, info) => {
        if (info.offset.x > 120 && !applyDisabled) onSwipeRight();
        else if (info.offset.x < -120) onRequestSkip();
      }}
      initial={{ scale: 0.95, opacity: 0 }}
      animate={{ scale: 1, opacity: 1, x: 0 }}
      exit={{
        x: exitDirection === "right" ? 400 : -400,
        opacity: 0,
        rotate: exitDirection === "right" ? 15 : -15,
        transition: { duration: 0.25, ease: "easeOut" },
      }}
      className="fd-swipe"
    >
      {!applyDisabled && (
        <motion.div style={{ opacity: applyOpacity }} className="fd-stamp apply">
          APPLY
        </motion.div>
      )}

      <motion.div style={{ opacity: skipOpacity }} className="fd-stamp skip">
        SKIP
      </motion.div>

      <JobCard
        job={job}
        onApply={() => {
          if (!applyDisabled) onSwipeRight();
        }}
      />
    </motion.div>
  );
}

function NotLookingModal({
  open,
  onDismiss,
}: {
  open: boolean;
  onDismiss: () => void;
}) {
  useEscape(open, onDismiss);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          className="fd-modal"
        >
          <div className="fd-scrim" onClick={onDismiss} />
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="fd-sheet"
          >
            <div className="fd-sheet-ico" style={{ background: "var(--gray1)", color: "var(--ink)" }}>
              <EyeOff size={24} strokeWidth={2.1} />
            </div>
            <h3>You&apos;re set to &quot;Not looking&quot;</h3>
            <p>
              Jobs won&apos;t show up in your feed while your status is set to Not Looking,
              update your status in profile by clicking on{" "}
              <span>Edit Profile</span>.
            </p>
            <div className="fd-sheet-act">
              <button type="button" onClick={onDismiss} className="an-btn fd-soft">
                Dismiss
              </button>
              <Link href="/profile" className="an-btn an-btn-primary">
                Update status
              </Link>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SkipConfirmModal({
  open,
  jobTitle,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  jobTitle?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEscape(open, onCancel);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          className="fd-modal"
        >
          <div className="fd-scrim" onClick={onCancel} />
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="fd-sheet"
          >
            <div className="fd-sheet-ico" style={{ background: "#FCEDEA", color: "#C2412D" }}>
              <AlertTriangle size={24} strokeWidth={2.1} />
            </div>
            <h3>Skip this job?</h3>
            <p>
              {jobTitle ? `"${jobTitle}" ` : "This job "}
              will be removed from your feed for good - this can&apos;t be
              undone. If you just want to look at other jobs first, use{" "}
              <span>Next</span> instead.
            </p>
            <div className="fd-sheet-act">
              <button type="button" onClick={onCancel} className="an-btn fd-soft">
                Cancel
              </button>
              <button type="button" onClick={onConfirm} className="an-btn fd-danger">
                Yes, skip
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/* Sample job shown ONLY while the onboarding tour is running and the  */
/* feed has no real current job (empty feed, or all caught up). It     */
/* replaces the empty / caught-up state for the duration of the tour   */
/* and gives the tour something to point at. Purely visual: no clicks, */
/* no API calls, and it disappears the moment the tour ends.           */
/* ------------------------------------------------------------------ */
function TourDemoDeck() {
  return (
    <div className="fd-demo" aria-hidden="true">
      <div data-tour="feed-card" className="fd-demo-card">
        <div className="fd-demo-top">
          <div className="fd-demo-match"><i />92% match</div>
          <span className="fd-demo-tag">SAMPLE JOB</span>
          <div className="fd-demo-logo">A</div>
        </div>

        <div className="fd-demo-body">
          <div className="fd-demo-co">
            <Building2 size={15} strokeWidth={2.1} />
            Acme Labs · Fintech
          </div>
          <h3>Backend Engineer</h3>
          <div className="fd-demo-chips">
            <span><MapPin size={13} strokeWidth={2.2} />Bengaluru</span>
            <span><Briefcase size={13} strokeWidth={2.2} />full time</span>
          </div>
          <p className="fd-demo-pay">
            ₹18L<em>–</em>₹28L<small>/ yr</small>
          </p>
          <div className="fd-demo-tech">
            {["Python", "FastAPI", "PostgreSQL"].map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>

          <div className="fd-demo-foot">
            <p>Swipe right to apply · Swipe left to skip</p>
            <p>Or turn on auto-apply and Antyl swipes for you</p>
          </div>
        </div>
      </div>

      {/* Mock browse control */}
      <div data-tour="feed-browse" className="fd-browse">
        <span className="fd-bb" style={{ opacity: 0.35 }}>
          <ChevronLeft size={17} strokeWidth={2.4} />
          Back
        </span>
        <span className="fd-count">1 / 1</span>
        <span className="fd-bb">
          Next
          <ChevronRight size={17} strokeWidth={2.4} />
        </span>
      </div>

      {/* Mock decision buttons */}
      <div data-tour="feed-actions" className="fd-acts">
        <div className="fd-mock skip">
          <X size={18} strokeWidth={2.4} />
          Skip
        </div>
        <div className="fd-mock apply">
          <CheckCircle2 size={18} strokeWidth={2.4} />
          Apply
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Mascot-driven empty state — used when there are no jobs in the feed */
/* at all. Fully responsive: sizes and spacing scale from mobile to    */
/* tablet to desktop.                                                  */
/* ------------------------------------------------------------------ */
function NoJobsState() {
  return (
    <div className="an-card fd-empty">
      <div className="fd-empty-in">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/no_jobs_pose.png" alt="" draggable={false} />

        <div>
          <h2>No jobs available right now</h2>
          <p>
            Your feed is empty for the moment. Improve your Antyl score,
            widen your preferences, or check back tomorrow, new roles get
            added every day.
          </p>

          <div className="fd-empty-acts">
            <Link href="/profile" className="an-btn an-btn-primary">
              Update preferences
            </Link>
            <Link href="/profile#antyl-score" className="an-btn fd-soft">
              Improve my score
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function DeckSkeleton() {
  return (
    <div className="an-card fd-sk-card">
      <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
        <div className="fd-sk" style={{ width: 56, height: 56, borderRadius: 18, flexShrink: 0 }} />
        <div style={{ flex: 1, paddingTop: 4 }}>
          <div className="fd-sk" style={{ height: 18, width: "66%" }} />
          <div className="fd-sk" style={{ height: 13, width: "34%", marginTop: 12 }} />
        </div>
        <div className="fd-sk" style={{ width: 56, height: 56, borderRadius: "50%" }} />
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 32 }}>
        <div className="fd-sk" style={{ height: 28, width: 96 }} />
        <div className="fd-sk" style={{ height: 28, width: 80 }} />
        <div className="fd-sk" style={{ height: 28, width: 112 }} />
      </div>
      <div style={{ marginTop: 32 }}>
        <div className="fd-sk" style={{ height: 12, width: "100%" }} />
        <div className="fd-sk" style={{ height: 12, width: "92%", marginTop: 12 }} />
        <div className="fd-sk" style={{ height: 12, width: "80%", marginTop: 12 }} />
      </div>
    </div>
  );
}

export default function FeedPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [toast, setToast] = useState<ToastState>(null);
  const [swiping, setSwiping] = useState(false);

  const [applyLimit, setApplyLimit] = useState(10);
  const [applyRemaining, setApplyRemaining] = useState(10);
  const [statusLoaded, setStatusLoaded] = useState(false);

  const [showNotLookingModal, setShowNotLookingModal] = useState(false);

  // Jobs the user has permanently decided on (applied or skipped).
  // Used so Back/Next browsing can't accidentally re-trigger a decision.
  const [decidedIds, setDecidedIds] = useState<Set<string>>(new Set());
  const [pendingSkipJob, setPendingSkipJob] = useState<Job | null>(null);

  // Which way the current card should fly out on its next exit.
  // Defaults to "right" (Apply); Skip/Back explicitly set "left".
  const [exitDirection, setExitDirection] = useState<ExitDirection>("right");

  // True while the onboarding tour (owned by DeveloperNavbar) is running.
  // Used to show a sample job when the feed has nothing to point at.
  const [tourActive, setTourActive] = useState(false);

  useEffect(() => {
    async function loadJobs() {
      try {
        const [jobsData, statusData, profileData] = await Promise.all([
          getJobFeed(),
          getSwipeStatus(),
          getMyProfile(),
        ]);
        setJobs(jobsData);
        setApplyLimit(statusData.limit);
        setApplyRemaining(statusData.remaining);

        if (profileData.job_status === "not_looking") {
          setShowNotLookingModal(true);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
        setStatusLoaded(true);
      }
    }

    loadJobs();
  }, []);

  const showToast = (type: ToastState) => {
    setToast(type);
    setTimeout(() => setToast(null), 1800);
  };

  // Moves the view forward without recording any decision on the current job.
  const handleNext = () => {
    setExitDirection("left");
    setCurrentIndex((prev) => Math.min(prev + 1, jobs.length));
  };

  // Moves the view back to a previously browsed job (only relevant after Next).
  const handleBack = () => {
    setExitDirection("right");
    setCurrentIndex((prev) => Math.max(prev - 1, 0));
  };

  const handleApply = async () => {
    const job = jobs[currentIndex];
    if (!job || swiping) return;

    if (applyRemaining <= 0) {
      showToast("limit_reached");
      return;
    }

    if (decidedIds.has(job.id)) {
      // Already decided on this one while browsing back/forward — just move on.
      handleNext();
      return;
    }

    try {
      setSwiping(true);
      setExitDirection("right");
      await swipeJob(job.id, "right");
      setApplyRemaining((prev) => Math.max(prev - 1, 0));
      setDecidedIds((prev) => new Set(prev).add(job.id));
      showToast("applied");
      setCurrentIndex((prev) => prev + 1);
    } catch (error) {
      const err = error as Error & { status?: number };
      if (err.status === 429) {
        setApplyRemaining(0);
        showToast("limit_reached");
      } else if (err.status === 409) {
        setDecidedIds((prev) => new Set(prev).add(job.id));
        setCurrentIndex((prev) => prev + 1);
      } else {
        console.error(error);
      }
    } finally {
      setSwiping(false);
    }
  };

  // Opens the confirm modal instead of skipping immediately.
  const handleRequestSkip = () => {
    const job = jobs[currentIndex];
    if (!job || swiping) return;

    if (decidedIds.has(job.id)) {
      handleNext();
      return;
    }

    setPendingSkipJob(job);
  };

  const cancelSkip = () => setPendingSkipJob(null);

  const confirmSkip = async () => {
    const job = pendingSkipJob;
    if (!job) return;
    setPendingSkipJob(null);

    try {
      setSwiping(true);
      setExitDirection("left");
      await swipeJob(job.id, "left");
      setDecidedIds((prev) => new Set(prev).add(job.id));
      showToast("skipped");
      setCurrentIndex((prev) => prev + 1);
    } catch (error) {
      const err = error as Error & { status?: number };
      if (err.status === 409) {
        setDecidedIds((prev) => new Set(prev).add(job.id));
        setCurrentIndex((prev) => prev + 1);
      } else {
        console.error(error);
      }
    } finally {
      setSwiping(false);
    }
  };

  const currentJob = jobs[currentIndex];
  const hasFinishedFeed = !loading && jobs.length > 0 && !currentJob;
  const applyDisabled = applyRemaining <= 0;
  const canGoBack = currentIndex > 0;
  const rolesAfter = Math.max(jobs.length - currentIndex - 1, 0);
  const progressPct = jobs.length ? Math.min((currentIndex / jobs.length) * 100, 100) : 0;
  const quotaUsedPct = applyLimit ? Math.min(((applyLimit - applyRemaining) / applyLimit) * 100, 100) : 0;

  // Tour needs something to point at: when there is no real current job
  // (empty feed or all caught up), show ONLY the sample job while it runs.
  const showTourDemo = tourActive && !loading && !currentJob;

  // Only the "no jobs" state gets extra width — the swipe deck, the
  // "all caught up" card and the tour's sample job stay narrower.
  const isEmptyState = !loading && jobs.length === 0 && !showTourDemo;

  return (
    <div className="fd">
      <style>{PAGE_CSS}</style>
      <DeveloperNavbar tourReady={!loading} onTourActiveChange={setTourActive} />

      <main className="fd-main">
        <NotLookingModal
          open={showNotLookingModal}
          onDismiss={() => setShowNotLookingModal(false)}
        />
        <SkipConfirmModal
          open={!!pendingSkipJob}
          jobTitle={pendingSkipJob?.title}
          onCancel={cancelSkip}
          onConfirm={confirmSkip}
        />

        <div className="fd-wrap">
          <div className={`fd-col${isEmptyState ? " wide" : ""}`}>
            <AnimatePresence>
              {toast && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  role="status"
                  className={`fd-toast ${
                    toast === "applied" ? "ok" : toast === "skipped" ? "skip" : "limit"
                  }`}
                >
                  {toast === "applied" && (
                    <>
                      <CheckCircle2 size={18} strokeWidth={2.4} />
                      Applied
                    </>
                  )}
                  {toast === "skipped" && (
                    <>
                      <X size={18} strokeWidth={2.4} />
                      Skipped
                    </>
                  )}
                  {toast === "limit_reached" && (
                    <>
                      <Clock size={18} strokeWidth={2.4} />
                      Daily apply limit reached
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Header */}
            <div className="fd-head">
              <div style={{ minWidth: 0 }}>
                <h1>Find your next role</h1>
                {!isEmptyState && (
                  <p>Swipe right to apply, left to skip, or use the buttons below.</p>
                )}
              </div>

              {statusLoaded && (
                <div data-tour="feed-quota" className={`fd-quota${applyDisabled ? " off" : ""}`}>
                  <Zap size={18} strokeWidth={2.3} />
                  <div>
                    <p>{applyRemaining}/{applyLimit} applies left today</p>
                    <div className="fd-qbar">
                      <i style={{ width: `${quotaUsedPct}%` }} />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {loading ? (
              <DeckSkeleton />
            ) : showTourDemo ? (
              // While the tour runs on an empty / finished feed, show ONLY
              // the sample job. The normal empty state returns when it ends.
              <TourDemoDeck />
            ) : jobs.length === 0 ? (
              <NoJobsState />
            ) : hasFinishedFeed ? (
              <div className="an-card fd-done">
                <div className="fd-done-ico">
                  <CheckCircle2 size={28} strokeWidth={2.2} />
                </div>
                <h2>You are all caught up</h2>
                <p>
                  You have gone through all {jobs.length} role{jobs.length === 1 ? "" : "s"} we
                  have right now. Check back soon for new matches.
                </p>
                {canGoBack && (
                  <button type="button" onClick={handleBack} className="fd-link">
                    <ChevronLeft size={17} strokeWidth={2.4} />
                    Go back to previous roles
                  </button>
                )}
              </div>
            ) : (
              <div className="fd-stack">
                {applyDisabled && (
                  <div className="fd-note warn">
                    <Clock size={18} strokeWidth={2.2} />
                    You have used all {applyLimit} applies today. You can still
                    skip through roles - applying resumes at midnight IST.
                  </div>
                )}

                {decidedIds.has(currentJob.id) && (
                  <div className="fd-note info">
                    <CheckCircle2 size={18} strokeWidth={2.2} />
                    You already decided on this one - use Next to keep browsing.
                  </div>
                )}

                {/* Deck progress */}
                <div
                  className="fd-prog"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={jobs.length}
                  aria-valuenow={currentIndex}
                  aria-label="Roles reviewed"
                >
                  <i style={{ width: `${progressPct}%` }} />
                </div>

                <div data-tour="feed-card" className="fd-deck">
                  <AnimatePresence mode="popLayout">
                    <SwipeCard
                      key={currentJob.id}
                      job={currentJob}
                      onSwipeRight={handleApply}
                      onRequestSkip={handleRequestSkip}
                      applyDisabled={applyDisabled}
                      exitDirection={exitDirection}
                    />
                  </AnimatePresence>
                </div>

                {/* Back / counter / Next browsing control */}
                <div data-tour="feed-browse" className="fd-browse">
                  <button type="button" onClick={handleBack} disabled={!canGoBack || swiping} aria-label="Back">
                    <ChevronLeft size={17} strokeWidth={2.4} />
                    Back
                  </button>
                  <span className="fd-count">
                    {currentIndex + 1} / {jobs.length}
                  </span>
                  <button type="button" onClick={handleNext} disabled={swiping} aria-label="Next">
                    Next
                    <ChevronRight size={17} strokeWidth={2.4} />
                  </button>
                </div>

                {/* Decision buttons */}
                <div data-tour="feed-actions" className="fd-acts">
                  <button
                    type="button"
                    onClick={handleRequestSkip}
                    disabled={swiping}
                    aria-label="Skip"
                    className="an-btn an-btn-outline fd-skip"
                  >
                    <X size={18} strokeWidth={2.4} />
                    Skip
                  </button>

                  <button
                    type="button"
                    onClick={handleApply}
                    disabled={swiping || applyDisabled}
                    aria-label="Apply"
                    className="an-btn an-btn-primary"
                  >
                    <CheckCircle2 size={18} strokeWidth={2.4} />
                    Apply
                  </button>
                </div>

                <p className="fd-left">
                  {rolesAfter === 0
                    ? "This is the last role in your feed"
                    : `${rolesAfter} more role${rolesAfter === 1 ? "" : "s"} after this one`}
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}