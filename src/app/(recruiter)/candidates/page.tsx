"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  ChevronRight,
  Plus,
  Briefcase,
  CheckCircle2,
  TrendingUp,
  AlertCircle,
} from "lucide-react";
import { jobSlug } from "@/lib/jobSlug";

interface Job {
  id: string;
  title: string;
  status: string;
  applicant_count: number;
  created_at?: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const GRADIENT = "linear-gradient(90deg, #FF6B4D 0%, #FFB347 100%)";

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  active:  { label: "Active",  color: "cx-c-green",  bg: "cx-b-green"  },
  paused:  { label: "Paused",  color: "cx-c-amber",  bg: "cx-b-amber"  },
  closed:  { label: "Closed",  color: "cx-c-red",    bg: "cx-b-red"    },
  expired: { label: "Expired", color: "cx-c-grey",   bg: "cx-b-grey"   },
  draft:   { label: "Draft",   color: "cx-c-blue",   bg: "cx-b-blue"   },
  filled:  { label: "Filled",  color: "cx-c-violet", bg: "cx-b-violet" },
};

const FALLBACK_STATUS = { label: "", color: "cx-c-grey", bg: "cx-b-grey" };

function StatCard({
  icon: Icon,
  label,
  value,
  tone = "orange",
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  tone?: "orange" | "green" | "violet";
}) {
  const tiles = {
    orange: { bg: "cx-tile-orange", text: "cx-ico-orange" },
    green: { bg: "cx-tile-green", text: "cx-ico-green" },
    violet: { bg: "cx-tile-violet", text: "cx-ico-violet" },
  }[tone];

  return (
    <div className="cx-stat">
      <div className={`cx-stat-ico ${tiles.bg}`}>
        <Icon size={20} strokeWidth={2.2} className={tiles.text} />
      </div>
      <div className="cx-stat-num">
        {value}
      </div>
      <p className="cx-stat-label">{label}</p>
    </div>
  );
}

function CandidatesSkeleton() {
  return (
    <div>
      <div className="cx-stats is-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="cx-sk cx-sk-stat" />
        ))}
      </div>
      <div className="cx-jobs">
        {[0, 1, 2].map((i) => (
          <div key={i} className="cx-sk cx-sk-job" />
        ))}
      </div>
    </div>
  );
}

export default function CandidatesIndexPage() {
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadJobs() {
      try {
        setError("");
        const token = localStorage.getItem("access_token");
        const res = await fetch(`${API_URL}/recruiter/jobs`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          throw new Error("Failed to load jobs");
        }
        const data = await res.json();
        setJobs(data.jobs || []);
      } catch (err) {
        console.error(err);
        setError("We couldn't load your jobs. Please try again.");
      } finally {
        setLoading(false);
      }
    }
    loadJobs();
  }, []);

  const totalApplicants = jobs.reduce((sum, j) => sum + (j.applicant_count || 0), 0);
  const activeJobs = jobs.filter((j) => j.status === "active").length;
  const filledJobs = jobs.filter((j) => j.status === "filled").length;

  return (
    <div className="cx">
      <style>{`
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

        /* ================= THIS PAGE: candidates (job picker) ================= */
        /* One font for every bit of this page, even if a global stylesheet sets another */
        .cx, .cx * { font-family: var(--font); }

        .cx { min-height: 100vh; min-height: 100dvh; width: 100%; padding: 40px 24px 64px; background: var(--gray1); }
        .cx-col { width: 100%; max-width: 1024px; margin: 0 auto; }

        /* Header */
        .cx-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 26px; animation: cxIn .45s var(--ease) backwards; }
        .cx-title { font-size: 32px; font-weight: 700; letter-spacing: -.035em; line-height: 1.15; }
        .cx-sub { margin-top: 4px; font-size: 16.5px; color: var(--gray4); line-height: 1.45; }

        /* Status colours */
        .cx-c-green { color: #047857; }  .cx-b-green { background: #E7F8F0; }
        .cx-c-amber { color: #B45309; }  .cx-b-amber { background: #FFF1DC; }
        .cx-c-red { color: #C2412D; }    .cx-b-red { background: #FCEDEA; }
        .cx-c-grey { color: #4A4540; }   .cx-b-grey { background: #F1EEE9; }
        .cx-c-blue { color: #2563EB; }   .cx-b-blue { background: #EAF2FF; }
        .cx-c-violet { color: #6D28D9; } .cx-b-violet { background: #F1ECFE; }

        /* Stat cards */
        .cx-stats { display: grid; gap: 14px; margin-bottom: 26px; }
        .cx-stats.is-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        .cx-stats.is-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .cx-stat { padding: 20px; border-radius: 24px; background: #fff; box-shadow: var(--sh-1); transition: transform .25s var(--ease), box-shadow .25s; animation: cxIn .5s var(--ease) backwards; }
        .cx-stat:nth-child(2) { animation-delay: .05s; }
        .cx-stat:nth-child(3) { animation-delay: .1s; }
        .cx-stat:hover { transform: translateY(-3px); box-shadow: var(--sh-2); }
        .cx-stat-ico { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; margin-bottom: 16px; }
        .cx-tile-orange { background: #FFF0E4; }  .cx-ico-orange { color: var(--coral-d); }
        .cx-tile-green { background: #E7F8F0; }   .cx-ico-green { color: #047857; }
        .cx-tile-violet { background: #F1ECFE; }  .cx-ico-violet { color: #6D28D9; }
        .cx-stat-num { font-size: 38px; font-weight: 800; letter-spacing: -.04em; line-height: 1; font-variant-numeric: tabular-nums; animation: cxPop .55s cubic-bezier(.34, 1.56, .64, 1) .2s backwards; }
        .cx-stat-label { margin-top: 8px; font-size: 15px; font-weight: 600; color: var(--gray4); }

        /* Job list */
        .cx-sec-title { margin: 0 2px 12px; font-size: 20px; font-weight: 700; letter-spacing: -.02em; animation: cxIn .45s var(--ease) .12s backwards; }
        .cx-jobs { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
        .cx-job { width: 100%; min-width: 0; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 20px; border: 0; border-radius: 24px; background: #fff;
          box-shadow: var(--sh-1); text-align: left; color: var(--ink); cursor: pointer; transition: transform .25s var(--ease), box-shadow .25s; animation: cxIn .45s var(--ease) backwards; }
        .cx-job:nth-child(1) { animation-delay: .14s; }
        .cx-job:nth-child(2) { animation-delay: .18s; }
        .cx-job:nth-child(3) { animation-delay: .22s; }
        .cx-job:nth-child(4) { animation-delay: .26s; }
        .cx-job:nth-child(n+5) { animation-delay: .3s; }
        .cx-job:hover { transform: translateY(-3px); box-shadow: var(--sh-2); }
        .cx-job:active { transform: scale(.99); }
        .cx-job-main { flex: 1; min-width: 0; display: flex; align-items: flex-start; gap: 14px; }
        .cx-job-ico { width: 46px; height: 46px; border-radius: 15px; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--ink); }
        .cx-job-txt { flex: 1; min-width: 0; }
        .cx-job-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
        .cx-job-title { min-width: 0; max-width: 100%; font-size: 18px; font-weight: 700; letter-spacing: -.02em; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cx-pill { display: inline-flex; align-items: center; height: 24px; padding: 0 9px; border-radius: 999px; font-size: 12.5px; font-weight: 700; text-transform: capitalize; white-space: nowrap; }
        .cx-job-date { margin-top: 3px; font-size: 14px; color: var(--gray4); }
        .cx-job-apps { display: flex; align-items: center; gap: 8px; margin-top: 12px; }
        .cx-dots { display: flex; }
        .cx-dots i { width: 20px; height: 20px; border-radius: 50%; border: 2px solid #fff; margin-left: -6px; }
        .cx-dots i:first-child { margin-left: 0; }
        .cx-job-count { font-size: 14px; font-weight: 600; color: var(--gray4); }
        .cx-job-count span { font-variant-numeric: tabular-nums; }
        .cx-job-end { display: flex; align-items: center; gap: 10px; flex-shrink: 0; color: var(--gray3); transition: color .2s; }
        .cx-job:hover .cx-job-end { color: var(--ink); }
        .cx-applied { text-align: center; min-width: 56px; }
        .cx-applied-num { font-size: 30px; font-weight: 800; letter-spacing: -.04em; line-height: 1; color: var(--ink); font-variant-numeric: tabular-nums; }
        .cx-applied-lbl { margin-top: 4px; font-size: 11.5px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--gray4); }
        .cx-job-end svg { flex-shrink: 0; transition: transform .2s var(--ease); }
        .cx-job:hover .cx-job-end svg { transform: translateX(2px); }

        /* Empty + error */
        .cx-state { padding: 56px 28px; border-radius: 24px; background: #fff; box-shadow: var(--sh-1); text-align: center; animation: cxIn .45s var(--ease) backwards; }
        .cx-state-ico { width: 60px; height: 60px; border-radius: 20px; display: grid; place-items: center; margin: 0 auto 16px; background: var(--gray1); color: var(--ink); }
        .cx-state-ico.is-red { border-radius: 50%; background: #FCEDEA; color: #C2412D; }
        .cx-state-title { font-size: 21px; font-weight: 700; letter-spacing: -.02em; }
        .cx-state-text { max-width: 380px; margin: 6px auto 22px; font-size: 16px; color: var(--gray4); line-height: 1.5; }

        /* Skeleton */
        .cx-sk { border-radius: 24px; background: linear-gradient(90deg, #fff 25%, #F3EEE8 50%, #fff 75%); background-size: 200% 100%; animation: cxShim 1.3s linear infinite; }
        @keyframes cxShim { from { background-position: 200% 0; } to { background-position: -200% 0; } }
        .cx-sk-stat { height: 150px; }
        .cx-sk-job { height: 116px; }

        @keyframes cxIn { from { opacity: 0; transform: translateY(12px); } }
        @keyframes cxPop { from { opacity: 0; transform: scale(.7); } }

        @media (max-width: 767px) {
          .cx-stats.is-3, .cx-stats.is-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
          .cx-stats.is-3 > :nth-child(3) { grid-column: 1 / -1; }
        }
        @media (max-width: 640px) {
          .cx { padding: calc(24px + env(safe-area-inset-top)) 16px calc(40px + env(safe-area-inset-bottom)); }
          .cx-head { margin-bottom: 20px; }
          .cx-title { font-size: 28px; }
          .cx-sub { font-size: 15.5px; }
          .cx-stats { margin-bottom: 22px; }
          .cx-stat { padding: 16px; border-radius: 22px; }
          .cx-stat-ico { width: 40px; height: 40px; border-radius: 13px; margin-bottom: 12px; }
          .cx-stat-num { font-size: 32px; }
          .cx-stat-label { font-size: 14.5px; }
          .cx-sec-title { font-size: 19px; }
          .cx-job { gap: 10px; padding: 16px 14px; border-radius: 22px; }
          .cx-job-main { gap: 12px; }
          .cx-job-ico { width: 42px; height: 42px; border-radius: 14px; }
          .cx-job-title { font-size: 16.5px; }
          .cx-job-date { font-size: 13.5px; }
          .cx-job-end { gap: 6px; }
          .cx-applied { min-width: 44px; }
          .cx-applied-num { font-size: 24px; }
          .cx-applied-lbl { font-size: 10.5px; letter-spacing: .08em; }
          .cx-state { padding: 44px 20px; border-radius: 22px; }
        }
        @media (max-width: 380px) {
          .cx-title { font-size: 26px; }
          .cx-stat-num { font-size: 28px; }
          .cx-job-ico { display: none; }
        }
      `}</style>
      <div className="cx-col">
        {/* Header */}
        <div className="cx-head">
          <div>
            <h1 className="cx-title">
              Candidates
            </h1>
            <p className="cx-sub">
              Pick a job to review its applicants.
              {!loading && !error && (
                <>
                  {" "}
                  {jobs.length} job{jobs.length !== 1 ? "s" : ""} posted.
                </>
              )}
            </p>
          </div>

          {/* <button
            type="button"
            onClick={() => router.push("/jobs/new")}
            className="flex items-center justify-center gap-2 text-sm font-bold px-5 py-3 sm:py-2.5 rounded-full text-white w-full sm:w-auto shadow-md shadow-orange-100 transition hover:-translate-y-0.5 hover:shadow-lg"
            style={{ background: GRADIENT }}
          >
            <Plus className="w-4 h-4" />
            New job
          </button> */}
        </div>

        {loading ? (
          <CandidatesSkeleton />
        ) : error ? (
          <div className="cx-state">
            <div className="cx-state-ico is-red">
              <AlertCircle size={26} strokeWidth={2.2} />
            </div>
            <h2 className="cx-state-title">Something went wrong</h2>
            <p className="cx-state-text">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="an-btn an-btn-primary"
            >
              Try again
            </button>
          </div>
        ) : jobs.length === 0 ? (
          <div className="cx-state">
            <div className="cx-state-ico">
              <Briefcase size={26} strokeWidth={2} />
            </div>
            <h3 className="cx-state-title">No jobs posted yet</h3>
            <p className="cx-state-text">
              Create your first job posting to start receiving verified candidates.
            </p>
            <button
              type="button"
              onClick={() => router.push("/jobs/new")}
              className="an-btn an-btn-primary"
            >
              <Plus size={18} strokeWidth={2.4} />
              Create job
            </button>
          </div>
        ) : (
          <>
            {/* Stats */}
            <div
              className={`cx-stats ${
                filledJobs > 0 ? "is-3" : "is-2"
              }`}
            >
              <StatCard icon={Users} label="Total applicants" value={totalApplicants} />
              <StatCard icon={TrendingUp} label="Active jobs" value={activeJobs} tone="green" />
              {filledJobs > 0 && (
                <StatCard icon={CheckCircle2} label="Filled jobs" value={filledJobs} tone="violet" />
              )}
            </div>

            {/* Job list */}
            <h2 className="cx-sec-title">Your jobs</h2>
            <div className="cx-jobs">
              {jobs.map((job) => {
                const status =
                  STATUS_CONFIG[job.status] ?? { ...FALLBACK_STATUS, label: job.status };
                const count = job.applicant_count || 0;

                return (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => router.push(`/candidates/${jobSlug(job)}`)}
                    className="cx-job"
                  >
                      <div className="cx-job-main">
                        <div className="cx-job-ico">
                          <Briefcase size={20} strokeWidth={2.2} />
                        </div>

                        <div className="cx-job-txt">
                          {/* Title + status */}
                          <div className="cx-job-top">
                            <p className="cx-job-title">
                              {job.title}
                            </p>
                            <span
                              className={`cx-pill ${status.bg} ${status.color}`}
                            >
                              {status.label}
                            </span>
                          </div>

                          {/* Date */}
                          {job.created_at && (
                            <p className="cx-job-date">
                              Posted{" "}
                              {new Date(job.created_at).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            </p>
                          )}

                          {/* Applicant avatars */}
                          <div className="cx-job-apps">
                            {count > 0 && (
                              <div className="cx-dots">
                                {Array.from({ length: Math.min(count, 4) }).map((_, i) => (
                                  <i
                                    key={i}
                                    style={{ background: GRADIENT }}
                                  />
                                ))}
                              </div>
                            )}
                            <span className="cx-job-count">
                              <span>{count}</span>{" "}
                              applicant{count !== 1 ? "s" : ""}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: count + arrow */}
                      <div className="cx-job-end">
                        <div className="cx-applied">
                          <p className="cx-applied-num">
                            {count}
                          </p>
                          <p className="cx-applied-lbl">
                            Applied
                          </p>
                        </div>
                        <ChevronRight size={20} strokeWidth={2.4} />
                      </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}