"use client";

import { useState } from "react";
import { Heart, MapPin, Briefcase, X, Check, Building2, AlignCenter } from "lucide-react";

import JobDetailModal from "./JobDetailModal";
import { bookmarkJob, unbookmarkJob } from "@/services/bookmark.service";

interface JobCardProps {
  job: {
    id: string;
    title: string;
    location: string;
    job_type: string;
    is_remote: boolean;
    salary_min: number;
    salary_max: number;
    required_tech_stack: string[];
    similarity_score: number;
    company_name?: string;
    industry?: string;
    company_logo?: string;
    company_website?: string;
    company_about?: string;
    company_location?: string;
    remote_policy?: string;
  };
  onApply?: () => void;
}

// Looks for the job card. Colours and font come from the Antyl UI kit, with
// fallbacks. It matches the sample job card on the feed page, and keeps the
// same height as before (about 420px) so it still fits the feed's swipe deck.
const JOB_CARD_CSS = `
  .jc, .jc * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
  .jc { position: relative; overflow: hidden; border-radius: 32px; background: #fff; color: var(--ink, #1A1A1A); cursor: pointer;
    user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent;
    box-shadow: var(--sh-2, 0 2px 6px rgba(17,17,26,.08), 0 28px 56px -22px rgba(17,17,26,.38));
    transition: transform .2s var(--ease, cubic-bezier(.22, 1, .36, 1)), box-shadow .25s ease; }
  .jc:active { transform: scale(.98); }

  /* Header */
  .jc-top { position: relative; padding: 22px 24px 52px; background: linear-gradient(135deg, #FF6B4D 0%, #FFB347 100%); isolation: isolate; }
  .jc-top::before { content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none;
    background: radial-gradient(90% 120% at 100% 0%, rgba(255,255,255,.26), transparent 60%); }
  .jc-top::after { content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none; opacity: .5;
    background-image: radial-gradient(rgba(255,255,255,.5) 1px, transparent 1.4px); background-size: 14px 14px;
    -webkit-mask-image: linear-gradient(200deg, #000 0%, transparent 55%); mask-image: linear-gradient(200deg, #000 0%, transparent 55%); }

  .jc-match { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border-radius: 999px;
    font-size: 13.5px; font-weight: 700; font-variant-numeric: tabular-nums; box-shadow: 0 6px 14px -8px rgba(120,40,10,.45); }
  .jc-match i { width: 7px; height: 7px; border-radius: 50%; flex: none; }
  .jc-match.good { background: #E7F8F0; color: #047857; }
  .jc-match.mid { background: #FFF1EC; color: #B8401C; }
  .jc-match.low { background: #F8F5F0; color: #6B6560; }

  .jc-save { position: absolute; top: 20px; right: 20px; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 50%;
    display: grid; place-items: center; cursor: pointer; color: #fff; background: rgba(255,255,255,.22);
    -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); box-shadow: inset 0 0 0 1px rgba(255,255,255,.4);
    transition: background .2s ease, color .2s ease, box-shadow .2s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1)); }
  .jc-save svg { width: 18px; height: 18px; }
  .jc-save:active { transform: scale(.9); }
  .jc-save.on { background: #fff; color: var(--coral, #FF6B4D); box-shadow: 0 8px 18px -8px rgba(120,40,10,.55); }
  .jc-save.on svg { animation: jcPop .42s var(--ease, cubic-bezier(.22, 1, .36, 1)); }
  .jc-save:disabled { cursor: default; opacity: .6; }
  .jc-save:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }

  .jc-logo { position: absolute; left: 24px; bottom: -28px; width: 58px; height: 58px; border-radius: 18px; display: grid; place-items: center;
    overflow: hidden; background: #fff; box-shadow: var(--sh-1, 0 1px 3px rgba(17,17,26,.06), 0 12px 26px -14px rgba(17,17,26,.3)); }
  .jc-logo img { width: 40px; height: 40px; object-fit: contain; border-radius: 12px; }
  .jc-logo span { font-size: 22px; font-weight: 800; color: var(--coral-d, #E5542F); }

  /* Body */
  .jc-body { padding: 40px 24px 18px; }
  /* A grid (not flex) so a long company name can never stretch the card wider */
  .jc-co { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 6px; margin-bottom: 2px; }
  .jc-co svg { width: 15px; height: 15px; flex: none; color: var(--gray3, #B0A89E); }
  .jc-co p { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; font-weight: 600; color: var(--gray4, #6B6560); }
  .jc-title { margin: 0 0 10px; font-size: 24px; font-weight: 800; line-height: 1.2; letter-spacing: -.02em; overflow-wrap: anywhere; }

  .jc-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
  .jc-chip { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; min-height: 30px; padding: 5px 12px; border-radius: 999px;
    background: var(--gray1, #F8F5F0); font-size: 13.5px; font-weight: 600; line-height: 1.3; color: var(--gray4, #6B6560); overflow-wrap: anywhere; }
  .jc-chip svg { width: 13px; height: 13px; flex: none; }

  .jc-pay { font-size: 26px; font-weight: 800; line-height: 1.2; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
  .jc-pay em { font-style: normal; font-weight: 400; color: var(--gray3, #B0A89E); margin: 0 4px; }
  .jc-pay small { font-size: 14px; font-weight: 600; letter-spacing: 0; color: var(--gray4, #6B6560); margin-left: 4px; }

  .jc-meter { display: flex; align-items: center; gap: 10px; margin: 12px 0 16px; }
  .jc-track { flex: 1; height: 6px; border-radius: 99px; overflow: hidden; background: #F1ECE6; }
  .jc-fill { height: 100%; border-radius: 99px; transform-origin: left center; animation: jcGrow .9s var(--ease, cubic-bezier(.22, 1, .36, 1)) .15s backwards; }
  .jc-pct { font-size: 13.5px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .jc-pct.good { color: #047857; }
  .jc-pct.mid { color: #B8401C; }
  .jc-pct.low { color: #6B6560; }

  .jc-tech { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 16px; }
  .jc-tag { display: inline-flex; align-items: center; max-width: 100%; min-height: 28px; padding: 4px 11px; border-radius: 999px; background: #fff;
    box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF); font-size: 13px; font-weight: 600; line-height: 1.3; color: #3D3935; overflow-wrap: anywhere; }
  .jc-tag.more { background: #FFF1EC; box-shadow: none; color: #B8401C; }

  .jc-foot { padding-top: 12px; border-top: 1px solid #F1ECE6; text-align: center; }
  .jc-foot p { font-size: 13.5px; font-weight: 600; line-height: 1.3; color: var(--gray4, #6B6560); }

  @keyframes jcGrow { from { transform: scaleX(0); } }
  @keyframes jcPop { 0% { transform: scale(.6); } 55% { transform: scale(1.22); } 100% { transform: scale(1); } }

  @media (hover: hover) {
    .jc:hover { box-shadow: 0 4px 10px rgba(17,17,26,.08), 0 34px 64px -24px rgba(17,17,26,.45); }
    .jc-save:not(.on):not(:disabled):hover { background: rgba(255,255,255,.34); }
  }
  @media (max-width: 640px) {
    .jc { border-radius: 26px; }
  }
  @media (max-width: 360px) {
    .jc-top { padding: 20px 20px 50px; }
    .jc-save { top: 16px; right: 16px; }
    .jc-logo { left: 20px; }
    .jc-body { padding: 38px 20px 16px; }
    .jc-title { font-size: 22px; }
    .jc-pay { font-size: 24px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .jc, .jc * { animation: none !important; transition: none !important; }
  }
`;

function getMatchConfig(score: number) {
  if (score >= 80) return { tone: "good", bar: "#10B981" };
  if (score >= 60) return { tone: "mid",  bar: "#FF6B4D" };
  return               { tone: "low",  bar: "#B0A89E" };
}

function getInitial(name: string) {
  return (name || "?").trim().charAt(0).toUpperCase();
}

function formatSalary(n: number) {
  if (n >= 100000) return `${(n / 100000).toFixed(n % 100000 === 0 ? 0 : 1)}L`;
  if (n >= 1000)   return `${(n / 1000).toFixed(0)}K`;
  return String(n);
}

export default function JobCard({ job, onApply }: JobCardProps) {
  const [isOpen,      setIsOpen]      = useState(false);
  const [saved,       setSaved]       = useState(false);
  const [bookmarking, setBookmarking] = useState(false);

  if (!job) return null;

  const match = getMatchConfig(job.similarity_score);

  const handleBookmarkToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (bookmarking) return;
    try {
      setBookmarking(true);
      if (saved) { await unbookmarkJob(job.id); setSaved(false); }
      else       { await bookmarkJob(job.id);   setSaved(true);  }
    } catch (err) {
      console.error(err);
    } finally {
      setBookmarking(false);
    }
  };

  return (
    <>
      <style>{JOB_CARD_CSS}</style>
      <div
        onClick={() => setIsOpen(true)}
        className="jc"
      >
        {/* ── Header gradient ── */}
        <div className="jc-top">
          {/* Match badge — top left */}
          <div className={`jc-match ${match.tone}`}>
            <i style={{ background: match.bar }} />
            {job.similarity_score}% match
          </div>

          {/* Bookmark — top right */}
          <button
            type="button"
            onClick={handleBookmarkToggle}
            disabled={bookmarking}
            aria-label={saved ? "Remove bookmark" : "Save job"}
            className={`jc-save${saved ? " on" : ""}`}
          >
            <Heart
              strokeWidth={2.2}
              fill={saved ? "currentColor" : "none"}
              stroke="currentColor"
            />
          </button>

          {/* Company avatar */}
          <div className="jc-logo">
            {job.company_logo ? (
              <img src={job.company_logo} alt={job.company_name} />
            ) : (
              <span>
                {getInitial(job.company_name || job.title)}
              </span>
            )}
          </div>
        </div>

        {/* ── Body ── */}
        <div className="jc-body">

          {/* Company info */}
          <div className="jc-co">
            <Building2 strokeWidth={2.1} />
            <p>
              {job.company_name || "Company"}{job.industry ? ` · ${job.industry}` : ""}
            </p>
          </div>

          {/* Title */}
          <h3 className="jc-title">
            {job.title}
          </h3>

          {/* Meta pills */}
          <div className="jc-chips">
            <span className="jc-chip">
              <MapPin strokeWidth={2.2} />
              {job.is_remote ? "Remote" : job.location || "TBD"}
            </span>
            <span className="jc-chip">
              <Briefcase strokeWidth={2.2} />
              {job.job_type.replace("_", " ")}
            </span>
          </div>

          {/* Salary */}
          <p className="jc-pay">
            ₹{formatSalary(job.salary_min)}
            <em>–</em>
            ₹{formatSalary(job.salary_max)}
            <small>/ yr</small>
          </p>

          {/* Match bar */}
          <div className="jc-meter">
            <div className="jc-track">
              <div
                className="jc-fill"
                style={{ width: `${job.similarity_score}%`, background: match.bar }}
              />
            </div>
            <span className={`jc-pct ${match.tone}`}>
              {job.similarity_score}%
            </span>
          </div>

          {/* Tech tags — max 4, then +N */}
          <div className="jc-tech">
            {job.required_tech_stack.slice(0, 4).map((tech) => (
              <span
                key={tech}
                className="jc-tag"
              >
                {tech}
              </span>
            ))}
            {job.required_tech_stack.length > 4 && (
              <span className="jc-tag more">
                +{job.required_tech_stack.length - 4}
              </span>
            )}
          </div>

          {/* Swipe hint footer */}
          <div className="jc-foot">
            <p>
              Tap card for details
            </p>
          </div>
        </div>
      </div>

      <JobDetailModal
        job={job}
        open={isOpen}
        onClose={() => setIsOpen(false)}
        onApply={async () => { onApply?.(); }}
      />
    </>
  );
}
