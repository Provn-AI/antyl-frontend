"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import {
  X, MapPin, Briefcase, IndianRupee, Code2,
  Building2, Globe, CheckCircle2,
} from "lucide-react";
import type { Job } from "@/services/job.service";

interface JobDetailModalProps {
  job: Job | null;
  open: boolean;
  onClose: () => void;
  onApply?: (jobId: string) => Promise<void> | void;
}

// Looks for the job details popup. Colours and font come from the Antyl UI kit,
// with fallbacks. Centred on laptop; slides up from the bottom on phones.
// It matches the job card, so tapping a card feels like the card opening up.
const JOB_DETAIL_CSS = `
  .jdm, .jdm * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
  .jdm p, .jdm h2 { margin: 0; }
  .jdm { position: fixed; inset: 0; z-index: 999; display: flex; align-items: center; justify-content: center; padding: 24px;
    cursor: default; color: var(--ink, #1A1A1A); }
  .jdm-scrim { position: absolute; inset: 0; cursor: pointer; background: rgba(26,20,16,.42);
    -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); animation: jdmFade .25s ease; }

  .jdm-sheet { position: relative; display: flex; flex-direction: column; width: 100%; max-width: 576px; max-height: 88vh; max-height: 88dvh;
    overflow: hidden; border-radius: 32px; background: #fff;
    box-shadow: 0 0 0 1px rgba(17,17,26,.04), 0 40px 80px -24px rgba(17,17,26,.45);
    animation: jdmIn .34s var(--ease, cubic-bezier(.22, 1, .36, 1)); }

  /* Header */
  .jdm-top { position: relative; flex: none; height: 104px; background: linear-gradient(135deg, #FF6B4D 0%, #FFB347 100%); isolation: isolate; }
  .jdm-top::before { content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none;
    background: radial-gradient(90% 140% at 100% 0%, rgba(255,255,255,.28), transparent 60%); }
  .jdm-top::after { content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none; opacity: .5;
    background-image: radial-gradient(rgba(255,255,255,.5) 1px, transparent 1.4px); background-size: 14px 14px;
    -webkit-mask-image: linear-gradient(200deg, #000 0%, transparent 60%); mask-image: linear-gradient(200deg, #000 0%, transparent 60%); }

  /* Pinned to the sheet (outside the scroll area), so it is always in reach */
  .jdm-x { position: absolute; z-index: 3; top: 16px; right: 16px; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 50%;
    display: grid; place-items: center; cursor: pointer; color: var(--ink, #1A1A1A); background: #fff;
    box-shadow: 0 1px 2px rgba(17,17,26,.08), 0 8px 20px -8px rgba(17,17,26,.35);
    transition: background .2s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1)); }
  .jdm-x svg { width: 18px; height: 18px; }
  .jdm-x:active { transform: scale(.9); }
  .jdm-x:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 3px; }

  .jdm-logo { position: absolute; left: 24px; bottom: -28px; width: 58px; height: 58px; border-radius: 18px; display: grid; place-items: center;
    overflow: hidden; background: #fff; box-shadow: var(--sh-1, 0 1px 3px rgba(17,17,26,.06), 0 12px 26px -14px rgba(17,17,26,.3)); }
  .jdm-logo img { width: 40px; height: 40px; object-fit: contain; border-radius: 12px; }
  .jdm-logo span { font-size: 22px; font-weight: 800; color: var(--coral-d, #E5542F); }

  /* Scrolling area: the header scrolls away with the content, the footer stays */
  .jdm-scroll { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
  .jdm-body { display: flex; flex-direction: column; gap: 24px; padding: 42px 24px 24px; }
  .jdm-body > * { animation: jdmUp .42s var(--ease, cubic-bezier(.22, 1, .36, 1)) backwards; }
  .jdm-body > :nth-child(2) { animation-delay: .04s; }
  .jdm-body > :nth-child(3) { animation-delay: .08s; }
  .jdm-body > :nth-child(4) { animation-delay: .12s; }
  .jdm-body > :nth-child(n+5) { animation-delay: .16s; }

  .jdm-title { font-size: 26px; font-weight: 800; line-height: 1.2; letter-spacing: -.025em; overflow-wrap: anywhere; }
  .jdm-meta { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  .jdm-chip { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; min-height: 32px; padding: 6px 13px; border-radius: 999px;
    background: var(--gray1, #F8F5F0); font-size: 14px; font-weight: 600; line-height: 1.3; color: var(--gray4, #6B6560); overflow-wrap: anywhere; }
  .jdm-chip svg { width: 14px; height: 14px; flex: none; }

  .jdm-co { padding: 16px 18px; border-radius: 20px; background: var(--gray1, #F8F5F0); box-shadow: inset 0 0 0 1px #F1ECE6; }
  .jdm-co-name { font-size: 17px; font-weight: 700; line-height: 1.3; overflow-wrap: anywhere; }
  .jdm-co-ind { margin-top: 2px; font-size: 14px; font-weight: 600; color: var(--gray4, #6B6560); overflow-wrap: anywhere; }
  .jdm-co-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; margin-top: 12px; }
  .jdm-co-row:empty { display: none; }
  .jdm-co-item { display: inline-flex; align-items: center; gap: 6px; min-width: 0; font-size: 14px; font-weight: 600; line-height: 1.35; color: var(--gray4, #6B6560); overflow-wrap: anywhere; }
  .jdm-co-item svg { width: 14px; height: 14px; flex: none; color: var(--gray3, #B0A89E); }
  .jdm-web { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 13px; border-radius: 999px; background: #fff;
    box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF); font-size: 14px; font-weight: 700; color: #B8401C; text-decoration: none;
    transition: box-shadow .2s ease, background .2s ease; }
  .jdm-web svg { width: 14px; height: 14px; flex: none; }
  .jdm-web:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 3px; }

  .jdm-sec-head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
  .jdm-sec-ico { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 10px; flex: none; background: #FFF1EC; color: var(--coral, #FF6B4D); }
  .jdm-sec-ico svg { width: 16px; height: 16px; }
  .jdm-sec-t { font-size: 12.5px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: var(--gray4, #6B6560); }

  .jdm-pay { font-size: 28px; font-weight: 800; line-height: 1.2; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
  .jdm-pay em { font-style: normal; font-weight: 400; color: var(--gray3, #B0A89E); margin: 0 6px; }
  .jdm-pay small { font-size: 15px; font-weight: 600; letter-spacing: 0; color: var(--gray4, #6B6560); margin-left: 4px; }

  .jdm-tech { display: flex; flex-wrap: wrap; gap: 8px; }
  .jdm-tag { display: inline-flex; align-items: center; max-width: 100%; min-height: 32px; padding: 5px 13px; border-radius: 999px; background: #fff;
    box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF); font-size: 14px; font-weight: 600; line-height: 1.3; color: #3D3935; overflow-wrap: anywhere; }

  .jdm-text { font-size: 16px; line-height: 1.65; color: var(--gray4, #6B6560); white-space: pre-line; overflow-wrap: anywhere; }

  /* Footer */
  .jdm-foot { flex: none; display: flex; gap: 12px; padding: 16px 24px; border-top: 1px solid #F1ECE6; background: #fff; }
  .jdm-btn { flex: 1; min-width: 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 52px; padding: 0 18px;
    border: 0; border-radius: 999px; cursor: pointer; font-size: 16px; font-weight: 700; letter-spacing: -.01em; white-space: nowrap;
    transition: transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1)), background .2s ease, box-shadow .2s ease, color .2s ease; }
  .jdm-btn svg { width: 18px; height: 18px; flex: none; }
  .jdm-btn:active:not(:disabled) { transform: scale(.97); }
  .jdm-btn:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 3px; }
  .jdm-close { background: var(--gray1, #F8F5F0); color: var(--ink, #1A1A1A); box-shadow: inset 0 0 0 1px var(--gray2, #E8E4DF); }
  .jdm-apply { background: var(--coral, #FF6B4D); color: #fff; box-shadow: 0 10px 22px -10px rgba(229,84,47,.8); }
  .jdm-apply:disabled { cursor: default; }
  .jdm-apply.done { background: #E7F8F0; color: #047857; box-shadow: inset 0 0 0 1px #C9EEDD; }
  .jdm-apply.done svg { animation: jdmPop .42s var(--ease, cubic-bezier(.22, 1, .36, 1)); }
  .jdm-spin { width: 18px; height: 18px; flex: none; border-radius: 50%; border: 2px solid rgba(255,255,255,.4); border-top-color: #fff; animation: jdmSpin .7s linear infinite; }

  @keyframes jdmFade { from { opacity: 0; } }
  @keyframes jdmIn { from { opacity: 0; transform: translateY(16px) scale(.97); } }
  @keyframes jdmSlide { from { transform: translateY(100%); } }
  @keyframes jdmUp { from { opacity: 0; transform: translateY(8px); } }
  @keyframes jdmPop { 0% { transform: scale(.5); } 60% { transform: scale(1.2); } 100% { transform: scale(1); } }
  @keyframes jdmSpin { to { transform: rotate(360deg); } }

  @media (hover: hover) {
    .jdm-x:hover { background: var(--gray1, #F8F5F0); }
    .jdm-web:hover { background: #FFF6EE; box-shadow: inset 0 0 0 1.5px #F8CDB9; }
    .jdm-close:hover { background: #F1ECE6; }
    .jdm-apply:not(:disabled):hover { background: var(--coral-d, #E5542F); }
  }

  /* Phones: a sheet that slides up from the bottom */
  @media (max-width: 640px) {
    .jdm { align-items: flex-end; padding: 0; }
    .jdm-sheet { max-width: none; max-height: 92vh; max-height: 92dvh; border-radius: 28px 28px 0 0; animation: jdmSlide .36s var(--ease, cubic-bezier(.22, 1, .36, 1)); }
    .jdm-top { height: 96px; }
    .jdm-body { padding: 40px 20px 22px; gap: 22px; }
    .jdm-logo { left: 20px; }
    .jdm-title { font-size: 24px; }
    .jdm-foot { padding: 14px 20px; padding-bottom: max(14px, env(safe-area-inset-bottom)); }
  }
  @media (max-width: 360px) {
    .jdm-pay { font-size: 25px; }
    .jdm-foot { gap: 10px; }
    .jdm-btn { padding: 0 12px; font-size: 15px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .jdm, .jdm * { animation: none !important; transition: none !important; }
    .jdm-spin { animation: jdmSpin 1.4s linear infinite !important; }
  }
`;

function formatSalary(n: number) {
  if (n >= 100000) return `${(n / 100000).toFixed(n % 100000 === 0 ? 0 : 1)}L`;
  if (n >= 1000)   return `${(n / 1000).toFixed(0)}K`;
  return String(n);
}

function getInitial(name: string) {
  return (name || "?").trim().charAt(0).toUpperCase();
}

function Section({ title, icon, children }: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="jdm-sec-head">
        <div className="jdm-sec-ico">
          {icon}
        </div>
        <p className="jdm-sec-t">{title}</p>
      </div>
      {children}
    </div>
  );
}

export default function JobDetailModal({ job, open, onClose, onApply }: JobDetailModalProps) {
  const [applying, setApplying] = useState(false);
  const [applied,  setApplied]  = useState(false);

  if (!open || !job) return null;
  if (typeof document === "undefined") return null;

  const handleApply = async () => {
    if (applying || applied) return;
    try {
      setApplying(true);
      await onApply?.(job.id);
      setApplied(true);
      setTimeout(onClose, 900);
    } catch (err) {
      console.error(err);
    } finally {
      setApplying(false);
    }
  };

  // Shown at page level (in <body>), not inside the job card. In the feed the
  // card can be swiped, so this stops a sideways drag inside the popup from
  // moving the card behind it or applying to the job by accident.
  return createPortal(
    <div
      className="jdm"
      onClick={onClose}
    >
      <style>{JOB_DETAIL_CSS}</style>

      {/* Backdrop */}
      <div className="jdm-scrim" />

      {/* Sheet */}
      <div
        className="jdm-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={job.title}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="jdm-x"
        >
          <X strokeWidth={2.4} />
        </button>

        {/* ── Scrolling area: header and body scroll together ── */}
        <div className="jdm-scroll">
          {/* ── Gradient header ── */}
          <div className="jdm-top">
            {/* Company avatar floating */}
            <div className="jdm-logo">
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
          <div className="jdm-body">

            {/* Title (moved below the header so it reads clearly on white) */}
            <div>
              <h2 className="jdm-title">
                {job.title}
              </h2>

              <div className="jdm-meta">
                <span className="jdm-chip">
                  <MapPin strokeWidth={2.2} />
                  {job.is_remote ? "Remote" : job.location}
                </span>
                <span className="jdm-chip">
                  <Briefcase strokeWidth={2.2} />
                  {job.job_type?.replace("_", " ")}
                </span>
              </div>
            </div>

            {/* Company card */}
            <div className="jdm-co">
              <p className="jdm-co-name">{job.company_name || "Company"}</p>
              {job.industry && (
                <p className="jdm-co-ind">{job.industry}</p>
              )}
              <div className="jdm-co-row">
                {job.company_location && (
                  <span className="jdm-co-item">
                    <MapPin strokeWidth={2.2} />{job.company_location}
                  </span>
                )}
                {job.remote_policy && (
                  <span className="jdm-co-item">
                    <Globe strokeWidth={2.2} />{job.remote_policy}
                  </span>
                )}
                {job.company_website && (
                  <a
                    href={job.company_website}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="jdm-web"
                  >
                    <Globe strokeWidth={2.2} />
                    Website
                  </a>
                )}
              </div>
            </div>

            {/* Salary */}
            <Section title="Salary" icon={<IndianRupee strokeWidth={2.3} />}>
              <p className="jdm-pay">
                ₹{formatSalary(job.salary_min)}
                <em>–</em>
                ₹{formatSalary(job.salary_max)}
                <small>/ yr</small>
              </p>
            </Section>

            {/* Tech stack */}
            {job.required_tech_stack?.length > 0 && (
              <Section title="Tech stack" icon={<Code2 strokeWidth={2.3} />}>
                <div className="jdm-tech">
                  {job.required_tech_stack.map((tech: string) => (
                    <span
                      key={tech}
                      className="jdm-tag"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </Section>
            )}

            {/* Description */}
            {job.description && (
              <Section title="About the role" icon={<Briefcase strokeWidth={2.3} />}>
                <p className="jdm-text">{job.description}</p>
              </Section>
            )}

            {/* About company */}
            {job.company_about && (
              <Section title="About the company" icon={<Building2 strokeWidth={2.3} />}>
                <p className="jdm-text">{job.company_about}</p>
              </Section>
            )}
          </div>
        </div>

        {/* ── Sticky footer ── */}
        <div className="jdm-foot">
          <button
            type="button"
            onClick={onClose}
            className="jdm-btn jdm-close"
          >
            Close
          </button>

          <button
            type="button"
            onClick={handleApply}
            disabled={applying || applied}
            className={`jdm-btn jdm-apply${applied ? " done" : ""}`}
          >
            {applied ? (
              <>
                <CheckCircle2 strokeWidth={2.4} />
                Applied
              </>
            ) : applying ? (
              <>
                <div className="jdm-spin" />
                Applying…
              </>
            ) : (
              "Apply now"
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
