"use client";

import { useEffect, useMemo, useState } from "react";
import { getApplications, withdrawApplication } from "@/services/application.service";
import DeveloperNavbar from "../components/DeveloperNavbar";
import {
  AlertTriangle,
  Zap,
  MousePointer,
  Clock,
  Eye,
  CheckCircle2,
  XCircle,
  Calendar,
  Search,
  X,
  Briefcase,
  Send,
  Check,
  Building2,
} from "lucide-react";

interface Application {
  application_id: string;
  job_id: string;
  job_title: string;
  status: string;
  applied_via: string;
  similarity_score: number;
  applied_at: string;
  company_name?: string;
  interview_done?: boolean;
}

// ── Config ────────────────────────────────────────────────────────────────────
// ink = text colour, tint = soft background, hex = bar / accent colour
const STATUS_CONFIG: Record<
  string,
  { label: string; ink: string; tint: string; hex: string; icon: React.ReactNode; hint: string }
> = {
  sent: {
    label: "Sent", ink: "#4B5563", tint: "#F1F2F4", hex: "#C9CDD3",
    icon: <Clock size={13} strokeWidth={2.4} />,
    hint: "Waiting for a recruiter to open your profile.",
  },
  viewed: {
    label: "Viewed", ink: "#2563EB", tint: "#EAF2FF", hex: "#60A5FA",
    icon: <Eye size={13} strokeWidth={2.4} />,
    hint: "A recruiter has looked at your profile.",
  },
  matched: {
    label: "Matched", ink: "#047857", tint: "#E7F8F0", hex: "#10B981",
    icon: <CheckCircle2 size={13} strokeWidth={2.4} />,
    hint: "You have been shortlisted. Keep your profile up to date.",
  },
  interview: {
    label: "Interview", ink: "#6D28D9", tint: "#F1ECFE", hex: "#8B5CF6",
    icon: <Calendar size={13} strokeWidth={2.4} />,
    hint: "You are in the interview stage. Good luck.",
  },
  rejected: {
    label: "Rejected", ink: "#C2412D", tint: "#FCEDEA", hex: "#E0533D",
    icon: <XCircle size={13} strokeWidth={2.4} />,
    hint: "This application is closed. You can apply to similar roles.",
  },
};

const FILTERS = ["all", "active", "matched", "rejected"] as const;
type Filter = typeof FILTERS[number];
type SortKey = "recent" | "match";

const ACTIVE_STATUSES = ["sent", "viewed", "interview"];

const PIPELINE_STAGES = [
  { key: "sent", label: "Sent", Icon: Send },
  { key: "viewed", label: "Viewed", Icon: Eye },
  { key: "matched", label: "Matched", Icon: CheckCircle2 },
  { key: "interview", label: "Interview", Icon: Calendar },
];

const FUNNEL_SEGMENTS = ["sent", "viewed", "matched", "interview", "rejected"] as const;

const EMPTY_COPY: Record<Filter, { title: string; body: string }> = {
  all:      { title: "No applications yet",    body: "Jobs you apply to will show up here with live status updates." },
  active:   { title: "Nothing in progress",    body: "Applications waiting on a recruiter will appear here." },
  matched:  { title: "No matches yet",         body: "When a recruiter shortlists you, the application moves here." },
  rejected: { title: "No closed applications", body: "Applications that did not move forward will appear here." },
};

// ── Helpers ───────────────────────────────────────────────────────────────────
const AVATAR_TINTS = ["#E5542F", "#10b981", "#3b82f6", "#8b5cf6", "#d97706", "#ec4899"];

function tintFor(text: string) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return AVATAR_TINTS[hash % AVATAR_TINTS.length];
}

// First visible letter or digit of the title; skips spaces and stray symbols
// so the avatar never renders blank. Returns null if there is none.
function initialOf(title?: string) {
  const match = title?.match(/[\p{L}\p{N}]/u);
  return match ? match[0].toUpperCase() : null;
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

function scoreColor(score: number) {
  return score >= 80 ? "#10b981" : score >= 60 ? "#FF6B4D" : score >= 40 ? "#f59e0b" : "#E0533D";
}

function fitLabel(score: number) {
  return score >= 80 ? "Strong fit" : score >= 60 ? "Good fit" : score >= 40 ? "Fair fit" : "Low fit";
}

// ── Confirm modal ─────────────────────────────────────────────────────────────
function ConfirmModal({
  open,
  jobTitle,
  onConfirm,
  onClose,
}: {
  open: boolean;
  jobTitle?: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="withdraw-title" className="ap-modal">
      <div className="ap-scrim" onClick={onClose} />
      <div className="ap-sheet">
        <div className="ap-sheet-ico">
          <AlertTriangle size={22} strokeWidth={2.2} />
        </div>
        <h3 id="withdraw-title">Withdraw application?</h3>
        <p>
          {jobTitle ? (
            <>
              Your application for <strong>{jobTitle}</strong>{" "}
              will be removed from the recruiter view. You can re-apply later.
            </>
          ) : (
            "This will remove your application from the recruiter view. You can re-apply later."
          )}
        </p>
        <div className="ap-sheet-act">
          <button type="button" onClick={onClose} className="an-btn ap-btn-soft">
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
              } finally {
                setBusy(false);
                onClose();
              }
            }}
            className="an-btn ap-btn-danger"
          >
            {busy ? "Withdrawing…" : "Withdraw"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Toast ─────────────────────────────────────────────────────────────────────
function Toast({
  toast,
  onDone,
}: {
  toast: { message: string; tone: "ok" | "error" } | null;
  onDone: () => void;
}) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDone, 3200);
    return () => clearTimeout(t);
  }, [toast, onDone]);

  if (!toast) return null;

  return (
    <div role="status" className="ap-toast">
      {toast.tone === "ok" ? (
        <Check size={17} strokeWidth={2.6} color="#34D399" />
      ) : (
        <AlertTriangle size={17} strokeWidth={2.4} color="#F87171" />
      )}
      {toast.message}
    </div>
  );
}

// ── Overview card: key numbers + stage distribution bar ───────────────────────
function Overview({
  applications,
  counts,
}: {
  applications: Application[];
  counts: Record<string, number>;
}) {
  const total = applications.length;
  const active = applications.filter((a) => ACTIVE_STATUSES.includes(a.status)).length;
  const seen = applications.filter((a) => a.status !== "sent").length;
  const seenPct = total ? Math.round((seen / total) * 100) : 0;
  const avgMatch = total
    ? Math.round(applications.reduce((sum, a) => sum + a.similarity_score, 0) / total)
    : 0;

  const metrics = [
    { label: "In progress", value: String(active) },
    { label: "Seen by recruiters", value: `${seenPct}%` },
    { label: "Average match", value: `${avgMatch}%` },
  ];

  return (
    <div className="an-card ap-ov">
      <div className="ap-metrics">
        {metrics.map((m) => (
          <div key={m.label} className="ap-metric">
            <b>{m.value}</b>
            <span>{m.label}</span>
          </div>
        ))}
      </div>

      {/* Stage distribution */}
      <div className="ap-bar" role="img" aria-label="Applications by stage">
        {FUNNEL_SEGMENTS.filter((k) => counts[k] > 0).map((k) => (
          <i key={k} style={{ flexGrow: counts[k], background: STATUS_CONFIG[k].hex }} />
        ))}
      </div>
      <div className="ap-legend">
        {FUNNEL_SEGMENTS.map((k) => (
          <span key={k}>
            <i style={{ background: STATUS_CONFIG[k].hex }} />
            {STATUS_CONFIG[k].label}
            <b>{counts[k]}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Score ring ────────────────────────────────────────────────────────────────
function ScoreRing({ score, muted }: { score: number; muted?: boolean }) {
  const size = 56;
  const stroke = 5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const color = muted ? "#d1d5db" : scoreColor(clamped);

  return (
    <div className="ap-ring">
      <div className="ap-ring-in">
        <svg width={size} height={size}>
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#F1ECE6" strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - clamped / 100)}
            style={{ transition: "stroke-dashoffset .7s var(--ease)" }}
          />
        </svg>
        <span className="ap-ring-num" style={{ color: muted ? "#9ca3af" : "var(--ink)" }}>
          {clamped}<small>%</small>
        </span>
      </div>
      <span className="ap-fit" style={{ color: muted ? "#9ca3af" : color }}>
        {fitLabel(clamped)}
      </span>
    </div>
  );
}

// ── Pipeline stepper ──────────────────────────────────────────────────────────
function Pipeline({ status, interviewDone }: { status: string; interviewDone?: boolean }) {
  const current = Math.max(0, PIPELINE_STAGES.findIndex((s) => s.key === status));

  return (
    <div className="ap-pipe" aria-label={`Stage: ${status}`}>
      {PIPELINE_STAGES.map((stage, i) => {
        const done = i < current || (interviewDone && i === current);
        const isCurrent = i === current && !done;
        const isLast = i === PIPELINE_STAGES.length - 1;
        const Icon = stage.Icon;
        const state = done ? "done" : isCurrent ? "now" : "";

        return (
          <div key={stage.key} className={`ap-stage${isLast ? "" : " grow"}`}>
            <div className="ap-step">
              <span className={`ap-dot ${state}`}>
                {done ? <Check size={15} strokeWidth={3} /> : <Icon size={15} strokeWidth={2.2} />}
              </span>
              <span className={`ap-step-label ${state}`}>{stage.label}</span>
            </div>
            {!isLast && <span className={`ap-line${i < current ? " done" : ""}`} />}
          </div>
        );
      })}
    </div>
  );
}

// ── Skeleton ──────────────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="an-card ap-card">
      <div className="ap-top">
        <div className="ap-sk" style={{ width: 48, height: 48, borderRadius: 15 }} />
        <div className="ap-info" style={{ paddingTop: 4 }}>
          <div className="ap-sk" style={{ height: 14, width: "66%" }} />
          <div className="ap-sk" style={{ height: 12, width: "34%", marginTop: 10 }} />
        </div>
        <div className="ap-sk" style={{ width: 56, height: 56, borderRadius: "50%" }} />
      </div>
      <div className="ap-sk" style={{ height: 30, width: "100%", marginTop: 22 }} />
      <div className="ap-sk" style={{ height: 30, width: 110, marginTop: 18 }} />
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function ApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<SortKey>("recent");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [withdrawId, setWithdrawId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: "ok" | "error" } | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await getApplications();
        if (mounted) setApplications(data);
      } catch (error) {
        console.error(error);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleWithdraw = async () => {
    if (!withdrawId) return;
    try {
      await withdrawApplication(withdrawId);
      setApplications((prev) => prev.filter((app) => app.application_id !== withdrawId));
      setToast({ message: "Application withdrawn", tone: "ok" });
    } catch (error) {
      console.error(error);
      setToast({ message: "Could not withdraw. Please try again.", tone: "error" });
    }
  };

  const filteredApplications = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...applications]
      .sort((a, b) =>
        sort === "match"
          ? b.similarity_score - a.similarity_score
          : new Date(b.applied_at).getTime() - new Date(a.applied_at).getTime()
      )
      .filter((app) => {
        if (q && !app.job_title.toLowerCase().includes(q)) return false;
        if (filter === "all")      return true;
        if (filter === "active")   return ACTIVE_STATUSES.includes(app.status);
        if (filter === "matched")  return app.status === "matched";
        if (filter === "rejected") return app.status === "rejected";
        return true;
      })
      // On the "All" tab, rejected applications sink to the bottom — they're
      // closed out, so they shouldn't compete for attention at the top.
      .sort((a, b) => {
        if (filter !== "all") return 0;
        const aRejected = a.status === "rejected" ? 1 : 0;
        const bRejected = b.status === "rejected" ? 1 : 0;
        return aRejected - bRejected;
      });
  }, [applications, filter, sort, query]);

  // Per-status counts (drive the overview card) and tab counts. Both ignore the search box.
  const statusCounts: Record<string, number> = {};
  FUNNEL_SEGMENTS.forEach((k) => {
    statusCounts[k] = applications.filter((a) => a.status === k).length;
  });

  const counts: Record<Filter, number> = {
    all:      applications.length,
    active:   applications.filter((a) => ACTIVE_STATUSES.includes(a.status)).length,
    matched:  statusCounts.matched,
    rejected: statusCounts.rejected,
  };

  const withdrawTarget = applications.find((a) => a.application_id === withdrawId);

  return (
    <div className="ap">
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

        /* ================= THIS PAGE: applications ================= */
        .ap { min-height: 100vh; width: 100%; background: var(--gray1); }
        .ap-main { padding: 40px 18px 72px; }
        @media (min-width: 768px) { .ap-main { margin-left: 224px; padding: 48px 28px 80px; } }
        .ap-col { width: 100%; max-width: 720px; margin: 0 auto; }
        .ap-head h1 { font-size: 30px; font-weight: 700; letter-spacing: -.03em; line-height: 1.15; }
        .ap-head p { font-size: 16px; color: var(--gray4); margin-top: 4px; }

        .ap-search { position: relative; margin: 22px 0 16px; }
        .ap-search > svg { position: absolute; left: 18px; top: 50%; transform: translateY(-50%); color: var(--gray4); pointer-events: none; }
        .ap-search input { width: 100%; height: 56px; padding: 0 52px; border: 0; border-radius: 18px; background: #fff; box-shadow: var(--sh-0);
          font-family: var(--font); font-size: 16px; font-weight: 500; color: var(--ink); outline: none; transition: box-shadow .2s; }
        .ap-search input::placeholder { color: var(--gray3); font-weight: 400; }
        .ap-search input:focus { box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .ap-clear { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); width: 32px; height: 32px; border-radius: 50%; border: 0;
          background: var(--gray1); color: var(--gray4); display: grid; place-items: center; cursor: pointer; }
        .ap-clear:hover { background: var(--gray2); color: var(--ink); }

        .ap-ov { padding: 22px; margin-bottom: 16px; }
        .ap-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
        .ap-metric + .ap-metric { padding-left: 20px; border-left: 1px solid var(--gray2); }
        .ap-metric b { display: block; font-size: 32px; font-weight: 800; letter-spacing: -.03em; line-height: 1.1; font-variant-numeric: tabular-nums; }
        .ap-metric span { display: block; font-size: 14px; font-weight: 600; color: var(--gray4); margin-top: 4px; }
        .ap-bar { display: flex; gap: 4px; height: 10px; margin-top: 22px; }
        .ap-bar i { border-radius: 999px; transition: flex-grow .5s var(--ease); }
        .ap-legend { display: flex; flex-wrap: wrap; gap: 8px 18px; margin-top: 14px; font-size: 14px; color: var(--gray4); }
        .ap-legend span { display: inline-flex; align-items: center; gap: 6px; }
        .ap-legend i { width: 8px; height: 8px; border-radius: 50%; }
        .ap-legend b { color: var(--ink); font-weight: 800; font-variant-numeric: tabular-nums; }

        .ap-tabs { display: flex; gap: 8px; margin-bottom: 16px; }
        .ap-tab { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 42px; padding: 0 16px; border: 0; border-radius: 999px;
          background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2); font-family: var(--font); font-size: 15px; font-weight: 600; color: var(--ink);
          text-transform: capitalize; cursor: pointer; white-space: nowrap; transition: background .2s, color .2s; }
        .ap-tab:hover { box-shadow: inset 0 0 0 1.5px var(--gray3); }
        .ap-tab em { font-style: normal; display: inline-grid; place-items: center; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 999px;
          background: var(--gray1); color: var(--gray4); font-size: 12.5px; font-weight: 800; }
        .ap-tab.on { background: var(--ink); color: #fff; box-shadow: none; }
        .ap-tab.on em { background: rgba(255,255,255,.18); color: #fff; }

        .ap-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 2px 12px; }
        .ap-row p { font-size: 14px; font-weight: 600; color: var(--gray4); }
        .ap-seg { display: flex; gap: 2px; padding: 3px; border-radius: 999px; background: #fff; box-shadow: var(--sh-0); }
        .ap-seg button { height: 32px; padding: 0 12px; border: 0; border-radius: 999px; background: none; font-family: var(--font); font-size: 13.5px; font-weight: 700; color: var(--gray4); cursor: pointer; }
        .ap-seg button.on { background: var(--ink); color: #fff; }

        .ap-list { display: flex; flex-direction: column; gap: 12px; }
        .ap-item { animation: apUp .4s var(--ease) both; }
        @keyframes apUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
        .ap-card { position: relative; overflow: hidden; padding: 20px 20px 18px; transition: box-shadow .2s, transform .2s var(--ease); }
        .ap-card:hover { transform: translateY(-1px); box-shadow: var(--sh-2); }
        .ap-card.closed { opacity: .62; box-shadow: var(--sh-0); }
        .ap-card.closed:hover { transform: none; box-shadow: var(--sh-0); }
        .ap-accent { position: absolute; left: 0; top: 22px; bottom: 22px; width: 4px; border-radius: 0 4px 4px 0; }
        .ap-top { display: flex; align-items: flex-start; gap: 14px; }
        .ap-av { width: 48px; height: 48px; border-radius: 15px; display: grid; place-items: center; flex-shrink: 0; font-size: 18px; font-weight: 800; }
        .ap-info { flex: 1; min-width: 0; }
        .ap-title { font-size: 17px; font-weight: 700; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ap-co { display: flex; align-items: center; gap: 5px; font-size: 14px; color: var(--gray4); margin-top: 2px; min-width: 0; }
        .ap-co svg { flex-shrink: 0; }
        .ap-co span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ap-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 8px; }
        .ap-status { display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 10px; border-radius: 8px; font-size: 13px; font-weight: 700; }
        .ap-when { font-size: 13.5px; color: var(--gray4); }

        .ap-ring { display: flex; flex-direction: column; align-items: center; flex-shrink: 0; }
        .ap-ring-in { position: relative; width: 56px; height: 56px; }
        .ap-ring-in svg { transform: rotate(-90deg); }
        .ap-ring-num { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 15px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .ap-ring-num small { font-size: 10px; font-weight: 700; color: var(--gray4); margin: 3px 0 0 1px; }
        .ap-fit { font-size: 12px; font-weight: 700; margin-top: 5px; white-space: nowrap; }

        .ap-pipe { display: flex; align-items: flex-start; margin-top: 20px; }
        .ap-stage { display: flex; align-items: flex-start; }
        .ap-stage.grow { flex: 1; }
        .ap-step { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; width: 60px; }
        .ap-dot { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: var(--gray1); color: var(--gray3); box-shadow: inset 0 0 0 1.5px var(--gray2); }
        .ap-dot.done { background: var(--ink); color: #fff; box-shadow: none; }
        .ap-dot.now { background: var(--coral); color: #fff; box-shadow: 0 0 0 5px rgba(255,107,77,.16); }
        .ap-step-label { font-size: 12.5px; font-weight: 600; color: var(--gray3); }
        .ap-step-label.done { color: var(--gray4); }
        .ap-step-label.now { color: var(--ink); font-weight: 700; }
        .ap-line { flex: 1; height: 2px; margin: 14px -15px 0; border-radius: 2px; background: var(--gray2); }
        .ap-line.done { background: var(--ink); }

        .ap-hint { font-size: 14px; line-height: 1.45; border-radius: 14px; padding: 11px 14px; margin-top: 18px; }
        .ap-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 14px; }
        .ap-via { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border-radius: 999px; background: var(--gray1); font-size: 13px; font-weight: 600; color: var(--gray4); }
        .ap-withdraw { height: 34px; padding: 0 14px; border: 0; border-radius: 999px; background: #FCEDEA; color: #C2412D; font-family: var(--font); font-size: 13.5px; font-weight: 700; cursor: pointer; transition: background .2s; }
        .ap-withdraw:hover { background: #F9DCD6; }
        .ap-div { display: flex; align-items: center; gap: 12px; padding: 8px 2px 12px; font-size: 13px; font-weight: 700; color: var(--gray4); white-space: nowrap; }
        .ap-div::after { content: ''; flex: 1; height: 1px; background: var(--gray2); }

        .ap-empty { padding: 48px 24px; text-align: center; }
        .ap-empty-ico { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; margin: 0 auto 16px; background: var(--gray1); color: var(--ink); }
        .ap-empty b { display: block; font-size: 17px; font-weight: 700; }
        .ap-empty p { font-size: 15px; color: var(--gray4); margin-top: 4px; }

        .ap-sk { border-radius: 999px; background: linear-gradient(90deg, var(--gray1) 25%, #EFE9E2 50%, var(--gray1) 75%); background-size: 200% 100%; animation: apShim 1.2s linear infinite; }
        @keyframes apShim { from { background-position: 200% 0; } to { background-position: -200% 0; } }

        .ap-modal { position: fixed; inset: 0; z-index: 200; display: flex; align-items: flex-end; justify-content: center; padding: 0 12px calc(12px + env(safe-area-inset-bottom)); }
        .ap-scrim { position: absolute; inset: 0; background: rgba(17,17,26,.4); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); }
        .ap-sheet { position: relative; width: 100%; max-width: 400px; padding: 24px; border-radius: 28px; background: #fff; box-shadow: var(--sh-2); animation: apUp .3s var(--ease); }
        .ap-sheet-ico { width: 48px; height: 48px; border-radius: 15px; display: grid; place-items: center; background: #FCEDEA; color: #C2412D; margin-bottom: 16px; }
        .ap-sheet h3 { font-size: 21px; font-weight: 700; letter-spacing: -.02em; }
        .ap-sheet p { font-size: 15.5px; color: var(--gray4); line-height: 1.5; margin: 6px 0 22px; }
        .ap-sheet p strong { color: var(--ink); }
        .ap-sheet-act { display: flex; gap: 10px; }
        .ap-sheet-act .an-btn { flex: 1; height: 50px; padding: 0 16px; }
        .ap-btn-soft { background: var(--gray1); color: var(--ink); }
        .ap-btn-soft:hover { background: var(--gray2); }
        .ap-btn-danger { background: #E0533D; color: #fff; }
        .ap-btn-danger:hover { background: #C9442F; }
        .ap-btn-danger:disabled { opacity: .6; cursor: not-allowed; }
        @media (min-width: 640px) { .ap-modal { align-items: center; padding: 24px; } }

        .ap-toast { position: fixed; left: 50%; bottom: calc(24px + env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 210; display: flex; align-items: center; gap: 8px;
          height: 46px; padding: 0 18px; border-radius: 999px; background: var(--ink); color: #fff; font-size: 15px; font-weight: 600; white-space: nowrap; box-shadow: var(--sh-2); }

        @media (max-width: 640px) {
          .ap-main { padding: 24px 16px 64px; }
          .ap-head h1 { font-size: 26px; }
          .ap-head p { font-size: 15.5px; }
          .ap-search input { height: 52px; border-radius: 16px; font-size: 16px; }
          .ap-ov { padding: 18px 16px; border-radius: 20px; }
          .ap-metric + .ap-metric { padding-left: 12px; }
          .ap-metric b { font-size: 24px; }
          .ap-metric span { font-size: 13px; line-height: 1.3; }
          .ap-legend { gap: 6px 14px; font-size: 13.5px; }
          .ap-tabs { gap: 6px; }
          .ap-tab { flex: 1; padding: 0 6px; gap: 5px; height: 40px; font-size: 14px; }
          .ap-tab em { min-width: 20px; height: 20px; font-size: 11.5px; padding: 0 5px; }
          .ap-card { padding: 16px 16px 14px; border-radius: 20px; }
          .ap-top { gap: 12px; }
          .ap-av { width: 44px; height: 44px; border-radius: 13px; font-size: 17px; }
          .ap-title { font-size: 16px; }
          .ap-step { width: 52px; }
          .ap-step-label { font-size: 12px; }
          .ap-line { margin: 14px -11px 0; }
          .ap-hint { font-size: 13.5px; }
          .ap-seg button { white-space: nowrap; }
        }
        @media (max-width: 380px) {
          .ap-tabs { overflow-x: auto; scrollbar-width: none; margin: 0 -16px 16px; padding: 0 16px; }
          .ap-tabs::-webkit-scrollbar { display: none; }
          .ap-tab { flex: 0 0 auto; padding: 0 12px; }
          .ap-row p { font-size: 13px; }
          .ap-seg button { padding: 0 10px; font-size: 13px; }
          .ap-step { width: 46px; }
          .ap-step-label { font-size: 11.5px; }
          .ap-line { margin: 14px -8px 0; }
        }
      `}</style>

      <DeveloperNavbar />

      <ConfirmModal
        open={withdrawId !== null}
        jobTitle={withdrawTarget?.job_title}
        onConfirm={handleWithdraw}
        onClose={() => setWithdrawId(null)}
      />
      <Toast toast={toast} onDone={() => setToast(null)} />

      <main className="ap-main">
        <div className="ap-col">
          {/* Header */}
          <div className="ap-head">
            <h1>Applications</h1>
            <p>Track every job you have applied to, from sent to interview.</p>
          </div>

          {/* Search — sits right under the header so it stays prominent */}
          <div className="ap-search">
            <Search size={20} strokeWidth={2.2} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your applications by job title"
              aria-label="Search applications by job title"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="ap-clear">
                <X size={16} strokeWidth={2.4} />
              </button>
            )}
          </div>

          {/* Overview */}
          {!loading && applications.length > 0 && (
            <Overview applications={applications} counts={statusCounts} />
          )}

          {/* Filter tabs — equal-width on mobile so all 4 fit in one row */}
          <div className="ap-tabs">
            {FILTERS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`ap-tab${filter === tab ? " on" : ""}`}
              >
                {tab}
                <em>{loading ? "–" : counts[tab]}</em>
              </button>
            ))}
          </div>

          {/* Result count + sort */}
          {!loading && applications.length > 0 && (
            <div className="ap-row">
              <p>
                {filteredApplications.length} application{filteredApplications.length !== 1 ? "s" : ""}
              </p>
              <div className="ap-seg">
                {([
                  { key: "recent", label: "Newest" },
                  { key: "match", label: "Best match" },
                ] as const).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSort(opt.key)}
                    aria-pressed={sort === opt.key}
                    className={sort === opt.key ? "on" : ""}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* List */}
          {loading ? (
            <div className="ap-list">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : filteredApplications.length === 0 ? (
            <div className="an-card ap-empty">
              <div className="ap-empty-ico">
                <Briefcase size={24} strokeWidth={2.1} />
              </div>
              {query ? (
                <>
                  <b>No matching applications</b>
                  <p>Nothing in this tab matches &ldquo;{query}&rdquo;.</p>
                </>
              ) : (
                <>
                  <b>{EMPTY_COPY[filter].title}</b>
                  <p>{EMPTY_COPY[filter].body}</p>
                </>
              )}
            </div>
          ) : (
            <div className="ap-list">
              {filteredApplications.map((app, index) => {
                const status = STATUS_CONFIG[app.status] ?? STATUS_CONFIG.sent;
                const canWithdraw = app.status === "sent" || app.status === "viewed";
                const isRejected = app.status === "rejected";
                const tint = isRejected ? "#9ca3af" : tintFor(app.job_title);

                // Divider before the first rejected card when they trail
                // behind active/matched ones on the "All" tab.
                const prevApp = filteredApplications[index - 1];
                const showRejectedDivider =
                  filter === "all" && isRejected && (!prevApp || prevApp.status !== "rejected");

                return (
                  <div
                    key={app.application_id}
                    className="ap-item"
                    style={{ animationDelay: `${Math.min(index, 6) * 45}ms` }}
                  >
                    {showRejectedDivider && <div className="ap-div">Not moving forward</div>}

                    <div className={`an-card ap-card${isRejected ? " closed" : ""}`}>
                      {/* Status accent along the left edge */}
                      <span aria-hidden className="ap-accent" style={{ background: status.hex }} />

                      <div className="ap-top">
                        {/* Initial avatar */}
                        <div className="ap-av" style={{ background: `${tint}1A`, color: tint }}>
                          {initialOf(app.job_title) ?? <Briefcase size={20} strokeWidth={2.1} />}
                        </div>

                        <div className="ap-info">
                          <p className="ap-title" style={{ color: isRejected ? "var(--gray4)" : "var(--ink)" }}>
                            {app.job_title}
                          </p>
                          {app.company_name && (
                            <p className="ap-co">
                              <Building2 size={15} strokeWidth={2.1} />
                              <span>{app.company_name}</span>
                            </p>
                          )}
                          <div className="ap-meta">
                            <span className="ap-status" style={{ background: status.tint, color: status.ink }}>
                              {status.icon}
                              {status.label}
                            </span>
                            <span
                              className="ap-when"
                              title={new Date(app.applied_at).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            >
                              Applied {timeAgo(app.applied_at)}
                            </span>
                          </div>
                        </div>

                        <ScoreRing score={app.similarity_score} muted={isRejected} />
                      </div>

                      {/* Stage tracker (hidden for closed applications) */}
                      {!isRejected && <Pipeline status={app.status} interviewDone={app.interview_done} />}

                      {/* Next-step hint */}
                      <p
                        className="ap-hint"
                        style={
                          isRejected
                            ? { background: "var(--gray1)", color: "var(--gray4)" }
                            : { background: status.tint, color: status.ink }
                        }
                      >
                        {app.interview_done && !isRejected ? "Your interview is complete." : status.hint}
                      </p>

                      <div className="ap-foot">
                        {/* Via pill */}
                        <span className="ap-via">
                          {app.applied_via === "manual" ? (
                            <MousePointer size={13} strokeWidth={2.2} />
                          ) : (
                            <Zap size={13} strokeWidth={2.2} color={isRejected ? "#B0A89E" : "#FF6B4D"} />
                          )}
                          {app.applied_via === "manual" ? "Manual" : "Auto Apply"}
                        </span>

                        {/* Withdraw */}
                        {canWithdraw && (
                          <button type="button" onClick={() => setWithdrawId(app.application_id)} className="ap-withdraw">
                            Withdraw
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}