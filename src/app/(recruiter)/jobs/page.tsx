"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Users,
  PlayCircle,
  PauseCircle,
  XCircle,
  AlertCircle,
  PlusCircle,
  LucideIcon,
  Pencil,
  Eye,
  X,
  MapPin,
  Wifi,
  IndianRupee,
  CheckCircle2,
  ChevronRight,
  RefreshCcw,
  CalendarDays,
  Clock,
  Star,
} from "lucide-react";
import {
  getRecruiterJobs,
  updateJobStatus,
  repostJob,
  getJob,
  submitJobFeedback,
} from "@/services/recruiter-job.service";

interface Job {
  id: string;
  title: string;
  status: string;
  applicant_count: number;
  created_at: string;
  expires_at: string | null;
}

interface JobDetail {
  id: string;
  title: string;
  description: string;
  required_tech_stack: string[];
  experience_level: string;
  min_experience_years: number;
  max_experience_years: number;
  salary_min: number;
  salary_max: number;
  job_type: string;
  location: string;
  is_remote: boolean;
  min_score: number;
  max_score: number;
  status: string;
  applicant_count: number;
  created_at: string;
  expires_at: string | null;
}

interface StatusAction {
  status: string;
  label: string;
  icon: LucideIcon;
  activeColor: string;
}

interface ActionToast {
  type: "success" | "error";
  message: string;
}

interface JobFeedbackPayload {
  ease_rating: number;
  outcome: string;
  comment?: string;
}

const tabs = ["active", "paused", "closed", "expired"];

const statusActions: StatusAction[] = [
  { status: "active", label: "Active", icon: PlayCircle, activeColor: "#047857" },
  { status: "paused", label: "Pause", icon: PauseCircle, activeColor: "#B45309" },
  { status: "closed", label: "Close", icon: XCircle, activeColor: "#C2412D" },
];

// Values must match the outcome check constraint in the job_feedback table
// and the HiringOutcome literal in app/models/job_feedback.py.
const OUTCOME_OPTIONS = [
  { value: "hired_via_antyl", label: "Hired through Antyl" },
  { value: "hired_elsewhere", label: "Hired somewhere else" },
  { value: "role_cancelled", label: "Role cancelled or on hold" },
  { value: "no_suitable_candidate", label: "Couldn't find the right person" },
  { value: "other", label: "Other" },
];

const RATING_LABELS = ["Very hard", "Hard", "Okay", "Easy", "Very easy"];

// ─── Date helpers ─────────────────────────────────────────────────────────────

// Supabase can return timestamps without a timezone suffix. Treat those as
// UTC so the displayed time isn't shifted.
function parseDate(value?: string | null): Date | null {
  if (!value) return null;
  const hasTz = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
  const d = new Date(hasTz ? value : `${value}Z`);
  return isNaN(d.getTime()) ? null : d;
}

// e.g. "29 Sep 2026, 9:42 pm" (shown in the viewer's local timezone)
function formatDateTime(value?: string | null): string | null {
  const d = parseDate(value);
  if (!d) return null;
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function timeAgo(value?: string | null): string | null {
  const d = parseDate(value);
  if (!d) return null;
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs === 1 ? "" : "s"} ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  const months = Math.floor(days / 30);
  return `${months} month${months === 1 ? "" : "s"} ago`;
}

function daysLeft(value?: string | null): number | null {
  const d = parseDate(value);
  if (!d) return null;
  return Math.ceil((d.getTime() - Date.now()) / 86400000);
}

export default function JobsPage() {
  const router = useRouter();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [tab, setTab] = useState("active");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [previewJob, setPreviewJob] = useState<JobDetail | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Toast for status-change feedback (success or error)
  const [actionToast, setActionToast] = useState<ActionToast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Job the recruiter is currently closing. While set, the feedback popup is
  // open and the job is NOT closed yet — it closes when they submit or skip.
  const [feedbackJob, setFeedbackJob] = useState<{ id: string; title: string } | null>(null);
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);

  // BUG 005 FIX: snapshot of which jobs are shown in the current tab.
  // This is recomputed only when the tab changes (or jobs first load) —
  // NOT on every status update — so a card doesn't instantly vanish from
  // the list the moment you click a status button on it. The status
  // button itself still reflects the live/current status (see render below),
  // so you actually see the highlight change before the card leaves the list.
  const [visibleJobs, setVisibleJobs] = useState<Job[]>([]);

  useEffect(() => {
    async function load() {
      try {
        setError("");
        const data = await getRecruiterJobs();
        setJobs(data);
        setVisibleJobs(data.filter((job: Job) => job.status === tab));
      } catch (err) {
        console.error(err);
        setError("We couldn't load your jobs. Please try again.");
      } finally {
        setLoading(false);
      }
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function showActionToast(toast: ActionToast) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setActionToast(toast);
    toastTimer.current = setTimeout(() => setActionToast(null), 2200);
  }

  function handleTabChange(status: string) {
    setTab(status);
    setVisibleJobs(jobs.filter((job) => job.status === status));
  }

  // Returns true when the status was changed, so callers (like the close
  // flow) know whether it is safe to continue.
  async function changeStatus(jobId: string, status: string): Promise<boolean> {
    try {
      setUpdatingId(jobId);
      await updateJobStatus(jobId, status);

      setJobs((prev) =>
        prev.map((job) => (job.id === jobId ? { ...job, status } : job))
      );

      showActionToast({
        type: "success",
        message: `Job marked as ${status}.`,
      });

      // Let the user see the status button update + toast first, then
      // drop the card from the current tab's view if it no longer belongs.
      setTimeout(() => {
        setVisibleJobs((prev) =>
          status === tab ? prev : prev.filter((job) => job.id !== jobId)
        );
      }, 700);

      return true;
    } catch (err) {
      console.error(err);
      showActionToast({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Failed to update job status. Please try again.",
      });
      return false;
    } finally {
      setUpdatingId(null);
    }
  }

  // Close flow: close the job first, then save the feedback in a separate
  // call. A feedback failure never stops the job from closing.
  async function closeJobWithFeedback(feedback: JobFeedbackPayload | null) {
    if (!feedbackJob) return;
    const target = feedbackJob;

    setFeedbackSubmitting(true);
    const closed = await changeStatus(target.id, "closed");

    if (closed && feedback) {
      try {
        await submitJobFeedback(target.id, feedback);
        showActionToast({
          type: "success",
          message: "Job closed. Thanks for the feedback.",
        });
      } catch (err) {
        console.error(err);
        showActionToast({
          type: "error",
          message: "Job closed, but we couldn't save your feedback.",
        });
      }
    }

    setFeedbackSubmitting(false);
    setFeedbackJob(null);
  }

  // Repost consumes a credit, unlike changeStatus. On success the job
  // moves from "expired" to "active" — same trailing removal pattern as
  // changeStatus so the recruiter sees the button update before the card
  // leaves the Expired tab.
  async function repost(jobId: string) {
    try {
      setUpdatingId(jobId);
      const updated = await repostJob(jobId);

      // repostJob returns the updated job row, so pick up the new
      // expires_at as well (otherwise the old expiry date would show
      // until the page is reloaded).
      setJobs((prev) =>
        prev.map((job) =>
          job.id === jobId
            ? {
                ...job,
                status: "active",
                expires_at: updated?.expires_at ?? job.expires_at,
                created_at: updated?.created_at ?? job.created_at,
              }
            : job
        )
      );

      showActionToast({
        type: "success",
        message: "Job reposted. 1 credit used.",
      });

      setTimeout(() => {
        setVisibleJobs((prev) => prev.filter((job) => job.id !== jobId));
      }, 700);
    } catch (err) {
      console.error(err);
      showActionToast({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Failed to repost job. Please try again.",
      });
    } finally {
      setUpdatingId(null);
    }
  }

  async function openPreview(jobId: string) {
    setPreviewLoading(true);
    setPreviewJob(null);
    try {
      const data = await getJob(jobId);
      setPreviewJob(data);
    } catch (err) {
      console.error(err);
      showActionToast({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to load job preview.",
      });
    } finally {
      setPreviewLoading(false);
    }
  }

  const countFor = (status: string) =>
    jobs.filter((job) => job.status === status).length;

  return (
    <div className="mj">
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

        /* ================= THIS PAGE: my jobs ================= */
        /* One font for every bit of this page, even if a global stylesheet sets another */
        .mj, .mj * { font-family: var(--font); }

        .mj { min-height: 100vh; min-height: 100dvh; width: 100%; padding: 40px 24px 64px; background: var(--gray1); }
        .mj-col { width: 100%; max-width: 896px; margin: 0 auto; }

        /* Header */
        .mj-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 22px; animation: mjIn .45s var(--ease) backwards; }
        .mj-title { font-size: 32px; font-weight: 700; letter-spacing: -.035em; line-height: 1.15; }
        .mj-new { height: 48px; padding: 0 22px; font-size: 15.5px; flex-shrink: 0; }
        .mj-new svg { flex-shrink: 0; transition: transform .4s cubic-bezier(.34, 1.56, .64, 1); }
        .mj-new:hover svg { transform: rotate(90deg); }

        /* Tabs */
        .mj-tabs { display: inline-flex; max-width: 100%; gap: 4px; padding: 4px; margin-bottom: 18px; border-radius: 999px; background: #fff; box-shadow: var(--sh-0);
          overflow-x: auto; scrollbar-width: none; animation: mjIn .45s var(--ease) .05s backwards; }
        .mj-tabs::-webkit-scrollbar { display: none; }
        .mj-tab { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 40px; padding: 0 16px; border: 0; border-radius: 999px; flex: 1 0 auto;
          background: transparent; font-size: 15px; font-weight: 700; color: var(--gray4); text-transform: capitalize; white-space: nowrap; cursor: pointer;
          transition: background .25s var(--ease), color .2s; }
        @media (hover: hover) { .mj-tab:hover { color: var(--ink); background: var(--gray1); } }
        .mj-tab.on { background: var(--ink); color: #fff; }
        .mj-tab-n { min-width: 22px; height: 22px; padding: 0 7px; border-radius: 999px; display: grid; place-items: center; background: var(--gray1); color: var(--ink);
          font-size: 12.5px; font-weight: 800; font-variant-numeric: tabular-nums; transition: background .2s, color .2s; }
        .mj-tab.on .mj-tab-n { background: rgba(255,255,255,.18); color: #fff; }

        /* Loading / error / empty */
        .mj-state { padding: 56px 28px; border-radius: 24px; background: #fff; box-shadow: var(--sh-1); text-align: center; animation: mjIn .45s var(--ease) .08s backwards; }
        .mj-state-ico { width: 60px; height: 60px; border-radius: 20px; display: grid; place-items: center; margin: 0 auto 16px; background: var(--gray1); color: var(--ink);
          animation: mjPop .5s cubic-bezier(.34, 1.56, .64, 1) .15s backwards; }
        .mj-state-ico.is-red { border-radius: 50%; background: #FCEDEA; color: #C2412D; }
        .mj-state-title { font-size: 21px; font-weight: 700; letter-spacing: -.02em; }
        .mj-state-text { max-width: 400px; margin: 6px auto 22px; font-size: 16px; color: var(--gray4); line-height: 1.5; }
        .mj-state-text.is-last { margin-bottom: 0; }
        .mj-loader { width: 34px; height: 34px; margin: 0 auto; border-radius: 50%; border: 3px solid var(--gray2); border-top-color: var(--ink); animation: mjSpin .8s linear infinite; }
        .mj-loading-text { margin-top: 14px; font-size: 15.5px; font-weight: 500; color: var(--gray4); }

        /* Job cards */
        .mj-list { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
        .mj-card { min-width: 0; padding: 22px 24px; border-radius: 24px; background: #fff; box-shadow: var(--sh-1); transition: box-shadow .25s; animation: mjIn .45s var(--ease) backwards; }
        .mj-card:nth-child(1) { animation-delay: .08s; }
        .mj-card:nth-child(2) { animation-delay: .12s; }
        .mj-card:nth-child(3) { animation-delay: .16s; }
        .mj-card:nth-child(4) { animation-delay: .2s; }
        .mj-card:nth-child(n+5) { animation-delay: .24s; }
        .mj-card:hover { box-shadow: var(--sh-2); }
        .mj-card-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px 20px; flex-wrap: wrap; }
        .mj-main { flex: 1 1 340px; min-width: 0; }
        .mj-title-row { display: flex; align-items: flex-start; gap: 2px 6px; }
        .mj-tools { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
        .mj-job-title { min-width: 0; margin-right: 4px; border: 0; background: none; font-size: 19px; font-weight: 700; letter-spacing: -.02em; line-height: 1.3;
          padding: 4px 0; color: var(--ink); text-align: left; overflow-wrap: anywhere; cursor: pointer; text-decoration: underline; text-decoration-color: transparent;
          text-decoration-thickness: 2px; text-underline-offset: 4px; transition: text-decoration-color .2s; }
        .mj-job-title:hover { text-decoration-color: var(--coral); }
        .mj-ico-btn { width: 34px; height: 34px; border: 0; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--gray4);
          cursor: pointer; transition: background .2s, color .2s, transform .15s var(--ease); }
        .mj-ico-btn:hover { background: var(--gray2); color: var(--ink); }
        .mj-ico-btn:active { transform: scale(.9); }
        .mj-pill { display: inline-flex; align-items: center; flex-shrink: 0; height: 26px; margin-left: 2px; padding: 0 10px; border-radius: 999px; background: #F1EEE9; color: #4A4540; font-size: 12.5px; font-weight: 700; }
        .mj-apps { display: inline-flex; align-items: center; gap: 7px; height: 32px; margin-top: 10px; padding: 0 13px 0 11px; border: 0; border-radius: 999px; background: var(--gray1);
          font-size: 14px; font-weight: 700; color: var(--ink); cursor: pointer; transition: background .2s; }
        .mj-apps svg { flex-shrink: 0; color: var(--gray4); }
        .mj-apps:hover { background: var(--gray2); }
        .mj-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; margin-top: 12px; font-size: 14px; color: var(--gray4); line-height: 1.5; }
        .mj-posted { display: block; }
        .mj-meta svg { display: inline-block; vertical-align: -3px; margin-right: 6px; flex-shrink: 0; }
        .mj-sep { margin: 0 6px; color: var(--gray3); }
        .mj-sep + span { white-space: nowrap; }
        .mj-exp { display: inline-flex; align-items: center; }
        .mj-exp.is-soon { height: 28px; padding: 0 11px; border-radius: 999px; background: #FFF1DC; color: #B45309; font-weight: 700; }
        .mj-exp.is-gone { color: #C2412D; font-weight: 600; }
        .mj-links { display: flex; align-items: center; gap: 4px 20px; flex-wrap: wrap; margin-top: 10px; }
        .mj-link { display: inline-flex; align-items: center; gap: 2px; min-height: 32px; padding: 0; border: 0; background: none; font-size: 14.5px; font-weight: 700; color: var(--gray4);
          cursor: pointer; transition: color .2s; }
        .mj-link svg { flex-shrink: 0; transition: transform .2s var(--ease); }
        .mj-link:hover { color: var(--ink); }
        .mj-link:hover svg { transform: translateX(3px); }
        .mj-link.is-coral { color: var(--coral-d); }
        .mj-link.is-coral:hover { color: #C9441F; }

        /* Status switch (Active / Pause / Close) */
        .mj-acts { display: flex; flex-shrink: 0; gap: 2px; padding: 4px; border-radius: 999px; background: var(--gray1); }
        .mj-acts.is-repost { padding: 0; background: none; }
        .mj-act { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 38px; padding: 0 14px; border: 0; border-radius: 999px; flex: 1 0 auto;
          background: transparent; font-size: 14px; font-weight: 700; color: var(--gray4); white-space: nowrap; cursor: pointer;
          transition: background .25s var(--ease), color .2s, box-shadow .25s; }
        .mj-act svg { flex-shrink: 0; }
        @media (hover: hover) { .mj-act:hover:not(:disabled) { color: var(--ink); background: rgba(255,255,255,.75); } }
        .mj-act.on { background: #fff; color: var(--mj-on, var(--ink)); box-shadow: 0 1px 2px rgba(17,17,26,.08), 0 4px 12px -6px rgba(17,17,26,.25); cursor: default; }
        .mj-act.on svg { animation: mjBounce .45s cubic-bezier(.34, 1.56, .64, 1); }
        .mj-act:disabled:not(.on) { opacity: .55; cursor: default; }
        .mj-repost { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 44px; padding: 0 20px; border: 0; border-radius: 999px; background: var(--ink);
          color: #fff; font-size: 15px; font-weight: 700; white-space: nowrap; cursor: pointer; transition: background .2s, transform .15s var(--ease); }
        .mj-repost svg { flex-shrink: 0; transition: transform .5s var(--ease); }
        .mj-repost:hover:not(:disabled) { background: #333; }
        .mj-repost:hover:not(:disabled) svg { transform: rotate(-180deg); }
        .mj-repost:active:not(:disabled) { transform: scale(.97); }
        .mj-repost:disabled { background: var(--gray2); color: var(--gray4); cursor: default; }
        .mj-repost:disabled svg { animation: mjSpin 1s linear infinite; }

        /* Toast */
        .mj-toast { position: fixed; top: 24px; right: 24px; z-index: 60; display: flex; align-items: center; gap: 10px; max-width: min(420px, calc(100vw - 24px));
          padding: 12px 20px 12px 16px; border-radius: 999px; box-shadow: var(--sh-2); font-size: 15px; font-weight: 600; line-height: 1.35; color: #fff; animation: mjToast .35s var(--ease); }
        .mj-toast svg { flex-shrink: 0; }
        .mj-toast.is-ok { background: var(--ink); }
        .mj-toast.is-ok svg { color: #34D399; }
        .mj-toast.is-err { background: #C2412D; }

        /* Pop-ups: centred on laptop, bottom sheet on phones */
        .mj-modal { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(17,17,26,.42);
          -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: mjFade .2s ease; }
        .mj-sheet { position: relative; width: 100%; max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px); overflow-y: auto; overscroll-behavior: contain;
          border-radius: 30px; background: #fff; box-shadow: var(--sh-2); animation: mjPopIn .34s var(--ease); }
        .mj-x { width: 36px; height: 36px; border: 0; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--ink); cursor: pointer;
          transition: background .2s, transform .15s var(--ease); }
        .mj-x:hover:not(:disabled) { background: var(--gray2); }
        .mj-x:active:not(:disabled) { transform: scale(.9); }
        .mj-x:disabled { opacity: .4; cursor: default; }

        /* Close-job feedback */
        .mj-fb { max-width: 448px; }
        .mj-fb-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 24px 20px 0 24px; }
        .mj-fb-head-l { display: flex; align-items: flex-start; gap: 12px; min-width: 0; }
        .mj-fb-ico { width: 46px; height: 46px; border-radius: 16px; display: grid; place-items: center; flex-shrink: 0; background: #FFF1DC; color: #B45309;
          animation: mjPop .5s cubic-bezier(.34, 1.56, .64, 1) .08s backwards; }
        .mj-fb-head-txt { min-width: 0; padding-top: 1px; }
        .mj-fb-title { font-size: 20px; font-weight: 700; letter-spacing: -.02em; line-height: 1.25; }
        .mj-fb-sub { margin-top: 3px; font-size: 14.5px; color: var(--gray4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .mj-fb-body { display: grid; gap: 18px; padding: 20px 24px 20px; }
        .mj-step { font-size: 13px; font-weight: 700; color: var(--gray4); }
        .mj-rate { padding: 4px 0 2px; text-align: center; animation: mjStepA .35s var(--ease); }
        .mj-stars { display: flex; align-items: center; justify-content: center; gap: 6px; }
        .mj-star { width: 52px; height: 52px; display: grid; place-items: center; border: 0; border-radius: 50%; background: none; cursor: pointer;
          transition: transform .2s cubic-bezier(.34, 1.56, .64, 1), background .2s; }
        .mj-star:hover { transform: scale(1.1); }
        .mj-star:active { transform: scale(.92); }
        .mj-star svg { width: 38px; height: 38px; fill: transparent; color: #D6CFC7; transition: fill .2s, color .2s; }
        .mj-star.on svg { fill: #FFB020; color: #FFB020; animation: mjBounce .4s cubic-bezier(.34, 1.56, .64, 1); }
        .mj-rate-lbl { height: 22px; margin-top: 10px; font-size: 15.5px; font-weight: 600; color: #4A4540; }
        .mj-opts { display: grid; gap: 8px; animation: mjStepB .35s var(--ease); }
        .mj-opt { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 52px; padding: 12px 16px; border: 0; border-radius: 16px; background: #fff;
          box-shadow: inset 0 0 0 1.5px var(--gray2); font-size: 15.5px; font-weight: 600; color: #4A4540; text-align: left; cursor: pointer; transition: box-shadow .2s, background .2s, color .2s; }
        .mj-opt:hover { box-shadow: inset 0 0 0 1.5px var(--gray3); }
        .mj-opt.on { background: var(--gray1); box-shadow: inset 0 0 0 2px var(--ink); color: var(--ink); }
        .mj-radio { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; box-shadow: inset 0 0 0 2px var(--gray3); transition: box-shadow .2s; }
        .mj-opt.on .mj-radio { box-shadow: inset 0 0 0 2px var(--ink); }
        .mj-radio-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--ink); animation: mjPop .3s cubic-bezier(.34, 1.56, .64, 1); }
        .mj-ta { display: block; width: 100%; padding: 14px 16px; border: 0; border-radius: 18px; background: var(--gray1); box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-size: 16px; color: var(--ink); line-height: 1.5; outline: none; resize: none; transition: box-shadow .2s, background .2s; animation: mjFadeUp .4s var(--ease) .05s backwards; }
        .mj-ta::placeholder { color: var(--gray4); opacity: .75; }
        .mj-ta:focus { background: #fff; box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .mj-fb-acts { display: flex; gap: 10px; animation: mjFadeUp .4s var(--ease) .1s backwards; }
        .mj-back { flex: 1; min-width: 0; height: 52px; border: 0; border-radius: 999px; background: var(--gray1); font-size: 15.5px; font-weight: 700; color: var(--ink); cursor: pointer;
          transition: background .2s, transform .15s var(--ease); }
        .mj-back:hover:not(:disabled) { background: var(--gray2); }
        .mj-back:active:not(:disabled) { transform: scale(.97); }
        .mj-fb-main { flex: 1; min-width: 0; }
        .mj-wide { width: 100%; animation: mjFadeUp .4s var(--ease) .05s backwards; }
        .mj-fb-main:disabled, .mj-wide:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; transform: none; }
        .mj-skip-row { text-align: center; }
        .mj-skip { padding: 6px 8px; border: 0; background: none; font-size: 14px; font-weight: 600; color: var(--gray4); text-decoration: underline; text-underline-offset: 4px;
          cursor: pointer; transition: color .2s; }
        .mj-skip:hover:not(:disabled) { color: var(--ink); }
        .mj-skip:disabled, .mj-back:disabled { opacity: .5; cursor: default; }

        /* Job preview */
        .mj-pv { max-width: 672px; max-height: 90vh; }
        .mj-pv-loading { padding: 88px 24px; text-align: center; }
        .mj-pv-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 26px 20px 0 26px; }
        .mj-pv-head-txt { min-width: 0; animation: mjIn .4s var(--ease) backwards; }
        .mj-pv-title { font-size: 26px; font-weight: 700; letter-spacing: -.03em; line-height: 1.2; overflow-wrap: anywhere; }
        .mj-pv-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; }
        .mj-pv-loc { display: inline-flex; align-items: center; gap: 5px; margin-right: 4px; font-size: 15px; font-weight: 600; color: var(--gray4); }
        .mj-pv-loc svg { flex-shrink: 0; }
        .mj-tag { display: inline-flex; align-items: center; gap: 5px; height: 30px; padding: 0 12px; border-radius: 999px; background: var(--gray1); font-size: 13.5px; font-weight: 700;
          color: #4A4540; white-space: nowrap; }
        .mj-tag svg { flex-shrink: 0; }
        .mj-tag.is-blue { background: #EAF2FF; color: #2563EB; }
        .mj-cap { text-transform: capitalize; }
        .mj-pv-body { display: grid; gap: 22px; padding: 22px 26px 0; }
        .mj-pv-body > * { animation: mjIn .4s var(--ease) backwards; }
        .mj-pv-body > :nth-child(2) { animation-delay: .04s; }
        .mj-pv-body > :nth-child(3) { animation-delay: .08s; }
        .mj-pv-body > :nth-child(4) { animation-delay: .12s; }
        .mj-pv-body > :nth-child(5) { animation-delay: .16s; }
        .mj-pv-body > :nth-child(n+6) { animation-delay: .2s; }
        .mj-pv-dates { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 8px; }
        .mj-pv-date { display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 10px 14px; border-radius: 16px; background: var(--gray1); font-size: 14.5px; font-weight: 600; color: #4A4540; }
        .mj-pv-date svg { flex-shrink: 0; color: var(--gray4); }
        .mj-pv-salary { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; font-size: 20px; font-weight: 800; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
        .mj-pv-ico { width: 40px; height: 40px; border-radius: 13px; display: grid; place-items: center; flex-shrink: 0; background: #E7F8F0; color: #047857; }
        .mj-pv-per { font-size: 15px; font-weight: 500; letter-spacing: 0; color: var(--gray4); }
        .mj-pv-lbl { margin-bottom: 10px; font-size: 12.5px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: var(--gray4); }
        .mj-pv-desc { font-size: 15.5px; color: #4A4540; line-height: 1.65; white-space: pre-line; }
        .mj-pv-tech { display: flex; flex-wrap: wrap; gap: 8px; }
        .mj-pv-tech span { display: inline-flex; align-items: center; height: 34px; padding: 0 13px; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-size: 14px; font-weight: 600; }
        .mj-pv-score-row { display: flex; align-items: center; gap: 8px; }
        .mj-pv-score { display: inline-flex; align-items: center; height: 38px; padding: 0 16px; border-radius: 999px; background: #FFF6EE; box-shadow: inset 0 0 0 1px #FDE3CC;
          font-size: 16px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .mj-pv-foot { position: sticky; bottom: 0; z-index: 1; display: flex; gap: 10px; margin: 0 -26px; padding: 14px 26px 20px; background: #fff; box-shadow: 0 -1px 0 var(--gray1); }
        .mj-pv-foot .an-btn { height: 48px; }
        .mj-pv-close { height: 48px; padding: 0 22px; border: 0; border-radius: 999px; background: var(--gray1); font-size: 15px; font-weight: 700; color: var(--ink); cursor: pointer;
          transition: background .2s, transform .15s var(--ease); }
        .mj-pv-close:hover { background: var(--gray2); }
        .mj-pv-close:active { transform: scale(.97); }

        @keyframes mjIn { from { opacity: 0; transform: translateY(12px); } }
        @keyframes mjFadeUp { from { opacity: 0; transform: translateY(8px); } }
        @keyframes mjPop { from { opacity: 0; transform: scale(.6); } }
        @keyframes mjBounce { 0% { transform: scale(.7); } 60% { transform: scale(1.15); } 100% { transform: scale(1); } }
        @keyframes mjPopIn { from { opacity: 0; transform: translateY(16px) scale(.97); } }
        @keyframes mjSheet { from { transform: translateY(100%); } }
        @keyframes mjFade { from { opacity: 0; } }
        @keyframes mjSpin { to { transform: rotate(360deg); } }
        @keyframes mjToast { from { opacity: 0; transform: translateY(-14px) scale(.96); } }
        @keyframes mjStepA { from { opacity: 0; transform: translateX(16px); } }
        @keyframes mjStepB { from { opacity: 0; transform: translateX(16px); } }

        @media (max-width: 640px) {
          .mj { padding: calc(24px + env(safe-area-inset-top)) 16px calc(40px + env(safe-area-inset-bottom)); }
          .mj-head { margin-bottom: 18px; }
          .mj-title { font-size: 28px; }
          .mj-new { height: 44px; padding: 0 16px; font-size: 15px; }
          .mj-tabs { display: flex; width: 100%; }
          .mj-tabs { gap: 2px; }
          .mj-tab { gap: 5px; padding: 0 4px; font-size: 14px; }
          .mj-tab-n { min-width: 20px; height: 20px; padding: 0 5px; font-size: 12px; }
          .mj-state { padding: 44px 20px; border-radius: 22px; }
          .mj-card { padding: 18px 16px; border-radius: 22px; }
          .mj-card-row { gap: 14px; }
          .mj-job-title { font-size: 17.5px; }
          .mj-title-row { flex-wrap: wrap; }
          .mj-meta { font-size: 13.5px; }
          .mj-acts { width: 100%; }
          .mj-acts.is-repost .mj-repost { width: 100%; }
          .mj-toast { top: calc(12px + env(safe-area-inset-top)); left: 12px; right: 12px; width: fit-content; margin: 0 auto; border-radius: 20px; font-size: 14.5px; }
          .mj-modal { align-items: flex-end; padding: 0; }
          .mj-sheet { max-height: calc(100dvh - 16px - env(safe-area-inset-top)); border-radius: 28px 28px 0 0; animation: mjSheet .38s var(--ease); }
          .mj-fb-head { padding: 22px 16px 0 20px; }
          .mj-fb-body { padding: 18px 20px calc(18px + env(safe-area-inset-bottom)); }
          .mj-pv-head { padding: 22px 16px 0 20px; }
          .mj-pv-title { font-size: 22px; }
          .mj-pv-body { gap: 20px; padding: 18px 20px 0; }
          .mj-pv-dates { grid-template-columns: minmax(0, 1fr); }
          .mj-pv-salary { font-size: 18px; }
          .mj-pv-foot { margin: 0 -20px; padding: 12px 20px calc(12px + env(safe-area-inset-bottom)); }
          .mj-pv-foot > * { flex: 1; min-width: 0; }
        }
        @media (max-width: 380px) {
          .mj-title { font-size: 25px; }
          .mj-new { padding: 0 14px; }
          .mj-tabs { padding: 3px; }
          .mj-tab { gap: 4px; padding: 0 5px; font-size: 13px; }
          .mj-tab-n { min-width: 0; height: auto; padding: 0; background: none; color: var(--gray4); font-size: 13px; }
          .mj-tab.on .mj-tab-n { background: none; color: rgba(255,255,255,.7); }
          .mj-links { gap: 2px 14px; }
          .mj-link { font-size: 14px; }
          .mj-act { gap: 5px; padding: 0 10px; font-size: 13.5px; }
          .mj-stars { gap: 2px; }
          .mj-star { width: 48px; height: 48px; }
          .mj-star svg { width: 34px; height: 34px; }
        }
      `}</style>
      <div className="mj-col">
        {/* Action toast */}
        {actionToast && (
          <div
            className={`mj-toast ${
              actionToast.type === "success"
                ? "is-ok"
                : "is-err"
            }`}
          >
            {actionToast.type === "success" ? (
              <CheckCircle2 size={18} strokeWidth={2.4} />
            ) : (
              <AlertCircle size={18} strokeWidth={2.4} />
            )}
            {actionToast.message}
          </div>
        )}

        <div className="mj-head">
          <h1 className="mj-title">My Jobs</h1>
          <button
            type="button"
            onClick={() => router.push("/jobs/new")}
            className="an-btn an-btn-primary mj-new"
          >
            <PlusCircle size={18} strokeWidth={2.3} />
            New Job
          </button>
        </div>

        {/* Tabs */}
        <div className="mj-tabs">
          {tabs.map((status) => (
            <button
              key={status}
              onClick={() => handleTabChange(status)}
              className={`mj-tab${
                tab === status
                  ? " on"
                  : ""
              }`}
            >
              {status}
              <span className="mj-tab-n">
                {countFor(status)}
              </span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="mj-state">
            <div className="mj-loader" />
            <p className="mj-loading-text">Loading your jobs...</p>
          </div>
        ) : error ? (
          <div className="mj-state">
            <div className="mj-state-ico is-red">
              <AlertCircle size={26} strokeWidth={2.2} />
            </div>
            <h2 className="mj-state-title">Something went wrong</h2>
            <p className="mj-state-text">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="an-btn an-btn-primary"
            >
              Try again
            </button>
          </div>
        ) : visibleJobs.length === 0 ? (
          <div className="mj-state">
            <div className="mj-state-ico">
              <Briefcase size={26} strokeWidth={2.2} />
            </div>
            <h2 className="mj-state-title">No {tab} jobs</h2>
            <p className="mj-state-text is-last">
              {tab === "active"
                ? "Jobs you publish will show up here."
                : tab === "expired"
                ? "Jobs that pass their 30-day window will show up here. You can repost them from here."
                : `You don't have any ${tab} jobs right now.`}
            </p>
          </div>
        ) : (
          <div className="mj-list">
            {visibleJobs.map((vJob) => {
              const job = jobs.find((j) => j.id === vJob.id) ?? vJob;
              const isExpired = job.status === "expired";
              const remaining = daysLeft(job.expires_at);

              return (
                <div
                  key={job.id}
                  className="mj-card"
                >
                  <div className="mj-card-row">
                    <div className="mj-main">
                      <div className="mj-title-row">
                        <button
                          type="button"
                          onClick={() => openPreview(job.id)}
                          className="mj-job-title"
                        >
                          {job.title}
                        </button>

                        <span className="mj-tools">
                        {/* Eye — preview */}
                        <button
                          type="button"
                          onClick={() => openPreview(job.id)}
                          className="mj-ico-btn"
                          title="Preview job"
                        >
                          <Eye size={16} strokeWidth={2.3} />
                        </button>

                        {/* Pencil — edit */}
                        <button
                          type="button"
                          onClick={() => router.push(`/jobs/${job.id}/edit`)}
                          className="mj-ico-btn"
                          title="Edit job"
                        >
                          <Pencil size={15} strokeWidth={2.3} />
                        </button>

                        {isExpired && (
                          <span className="mj-pill">
                            Expired
                          </span>
                        )}
                        </span>
                      </div>

                      {/* Applicant count — click through to this job's
                          applications/candidates page */}
                      <button
                        type="button"
                        onClick={() => router.push(`/candidates/${job.id}`)}
                        className="mj-apps"
                        title="View applications"
                      >
                        <Users size={15} strokeWidth={2.3} />
                        {job.applicant_count}{" "}
                        {job.applicant_count === 1 ? "applicant" : "applicants"}
                      </button>

                      {/* Posted date/time + expiry info */}
                      <div className="mj-meta">
                        {formatDateTime(job.created_at) && (
                          <span
                            className="mj-posted"
                            title={formatDateTime(job.created_at) ?? undefined}
                          >
                            <CalendarDays size={15} strokeWidth={2.2} />
                            Posted {formatDateTime(job.created_at)}
                            <span className="mj-sep">•</span>
                            <span>{timeAgo(job.created_at)}</span>
                          </span>
                        )}

                        {isExpired ? (
                          formatDateTime(job.expires_at) && (
                            <span className="mj-exp is-gone">
                              <Clock size={15} strokeWidth={2.2} />
                              Expired on {formatDateTime(job.expires_at)}
                            </span>
                          )
                        ) : job.status === "active" && remaining !== null ? (
                          <span
                            className={`mj-exp${
                              remaining <= 3 ? " is-soon" : ""
                            }`}
                          >
                            <Clock size={15} strokeWidth={2.2} />
                            {remaining > 0
                              ? `Expires in ${remaining} day${
                                  remaining === 1 ? "" : "s"
                                }`
                              : "Expires today"}
                          </span>
                        ) : null}
                      </div>

                      <div className="mj-links">
                        {/* Read more — opens full job preview modal */}
                        <button
                          type="button"
                          onClick={() => openPreview(job.id)}
                          className="mj-link is-coral"
                        >
                          Read more
                          <ChevronRight size={16} strokeWidth={2.5} />
                        </button>

                        {/* View applications — goes to this job's candidates page */}
                        <button
                          type="button"
                          onClick={() => router.push(`/candidates/${job.id}`)}
                          className="mj-link"
                        >
                          View applications
                          <ChevronRight size={16} strokeWidth={2.5} />
                        </button>
                      </div>
                    </div>

                    <div className={`mj-acts${isExpired ? " is-repost" : ""}`}>
                      {isExpired ? (
                        <button
                          onClick={() => repost(job.id)}
                          disabled={updatingId === job.id}
                          className="mj-repost"
                          title="Repost this job (uses 1 credit)"
                        >
                          <RefreshCcw size={16} strokeWidth={2.4} />
                          {updatingId === job.id ? "..." : "Repost"}
                        </button>
                      ) : (
                        statusActions.map((action) => {
                          const Icon = action.icon;
                          const isCurrent = job.status === action.status;
                          const isUpdating = updatingId === job.id;

                          return (
                            <button
                              key={action.status}
                              // Closing opens the feedback popup first; the job
                              // is only closed once they submit or skip it.
                              onClick={() =>
                                action.status === "closed"
                                  ? setFeedbackJob({ id: job.id, title: job.title })
                                  : changeStatus(job.id, action.status)
                              }
                              disabled={isCurrent || isUpdating}
                              className={`mj-act${
                                isCurrent
                                  ? " on"
                                  : ""
                              }`}
                              style={isCurrent ? ({ "--mj-on": action.activeColor } as React.CSSProperties) : undefined}
                            >
                              <Icon size={16} strokeWidth={2.3} />
                              {isUpdating ? "..." : action.label}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Job Preview Modal */}
      {(previewJob || previewLoading) && (
        <JobPreviewModal
          job={previewJob}
          loading={previewLoading}
          onClose={() => setPreviewJob(null)}
          onEdit={(id) => {
            setPreviewJob(null);
            router.push(`/jobs/${id}/edit`);
          }}
        />
      )}

      {/* Close-job feedback popup */}
      {feedbackJob && (
        <JobFeedbackModal
          jobTitle={feedbackJob.title}
          submitting={feedbackSubmitting}
          onCancel={() => setFeedbackJob(null)}
          onSkip={() => closeJobWithFeedback(null)}
          onSubmit={(feedback) => closeJobWithFeedback(feedback)}
        />
      )}
    </div>
  );
}

// ─── Close-job feedback modal ─────────────────────────────────────────────────
// Step 1: star rating for how easy hiring was. Step 2: what the outcome was,
// plus an optional comment. Closing the popup (X, backdrop, Escape) cancels and
// leaves the job open. "Skip" closes the job without saving feedback.

function JobFeedbackModal({
  jobTitle,
  submitting,
  onCancel,
  onSkip,
  onSubmit,
}: {
  jobTitle: string;
  submitting: boolean;
  onCancel: () => void;
  onSkip: () => void;
  onSubmit: (feedback: JobFeedbackPayload) => void;
}) {
  const [step, setStep] = useState<"rating" | "details">("rating");
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [outcome, setOutcome] = useState("");
  const [comment, setComment] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel, submitting]);

  const shownRating = hover || rating;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-feedback-title"
      className="mj-modal"
      onClick={() => {
        if (!submitting) onCancel();
      }}
    >
      <div
        className="mj-sheet mj-fb"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mj-fb-head">
          <div className="mj-fb-head-l">
            <div className="mj-fb-ico">
              <Star size={22} strokeWidth={2.2} />
            </div>
            <div className="mj-fb-head-txt">
              <h2 id="job-feedback-title" className="mj-fb-title">
                {step === "rating" ? "How easy was hiring?" : "What was the outcome?"}
              </h2>
              <p className="mj-fb-sub">
                Closing &ldquo;{jobTitle}&rdquo;
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            aria-label="Cancel and keep the job open"
            className="mj-x"
          >
            <X size={18} strokeWidth={2.4} />
          </button>
        </div>

        <div className="mj-fb-body">
          <p className="mj-step">
            Step {step === "rating" ? 1 : 2} of 2
          </p>

          {step === "rating" ? (
            <>
              <div className="mj-rate">
                <div
                  role="radiogroup"
                  aria-label="How easy was hiring for this role"
                  className="mj-stars"
                  onMouseLeave={() => setHover(0)}
                >
                  {[1, 2, 3, 4, 5].map((n) => {
                    const active = n <= shownRating;
                    return (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={rating === n}
                        aria-label={`${n} star${n === 1 ? "" : "s"}, ${RATING_LABELS[n - 1]}`}
                        onClick={() => setRating(n)}
                        onMouseEnter={() => setHover(n)}
                        className={`mj-star${
                          active ? " on" : ""
                        }`}
                      >
                        <Star strokeWidth={1.8} />
                      </button>
                    );
                  })}
                </div>
                <p className="mj-rate-lbl">
                  {shownRating ? RATING_LABELS[shownRating - 1] : "Tap a star to rate"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep("details")}
                disabled={rating === 0}
                className="an-btn an-btn-primary mj-wide"
              >
                Next
              </button>
            </>
          ) : (
            <>
              <div role="radiogroup" aria-label="Hiring outcome" className="mj-opts">
                {OUTCOME_OPTIONS.map((opt) => {
                  const selected = outcome === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setOutcome(opt.value)}
                      className={`mj-opt${
                        selected
                          ? " on"
                          : ""
                      }`}
                    >
                      <span
                        aria-hidden
                        className="mj-radio"
                      >
                        {selected && <span className="mj-radio-dot" />}
                      </span>
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="Anything else you'd like us to know? (optional)"
                aria-label="Additional comments"
                className="mj-ta"
              />

              <div className="mj-fb-acts">
                <button
                  type="button"
                  onClick={() => setStep("rating")}
                  disabled={submitting}
                  className="mj-back"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSubmit({
                      ease_rating: rating,
                      outcome,
                      comment: comment.trim() || undefined,
                    })
                  }
                  disabled={!outcome || submitting}
                  className="an-btn an-btn-primary mj-fb-main"
                >
                  {submitting ? "Closing..." : "Close job"}
                </button>
              </div>
            </>
          )}

          <div className="mj-skip-row">
            <button
              type="button"
              onClick={onSkip}
              disabled={submitting}
              className="mj-skip"
            >
              Skip feedback and close job
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Job Preview Modal ────────────────────────────────────────────────────────

function JobPreviewModal({
  job,
  loading,
  onClose,
  onEdit,
}: {
  job: JobDetail | null;
  loading: boolean;
  onClose: () => void;
  onEdit: (id: string) => void;
}) {
  return (
    <div
      className="mj-modal"
      onClick={onClose}
    >
      <div
        className="mj-sheet mj-pv"
        onClick={(e) => e.stopPropagation()}
      >
        {loading ? (
          <div className="mj-pv-loading">
            <div className="mj-loader" />
            <p className="mj-loading-text">Loading preview…</p>
          </div>
        ) : job ? (
          <>
            {/* Header */}
            <div className="mj-pv-head">
              <div className="mj-pv-head-txt">
                <h2 className="mj-pv-title">{job.title}</h2>
                <div className="mj-pv-tags">
                  {job.location && (
                    <span className="mj-pv-loc">
                      <MapPin size={16} strokeWidth={2.2} />
                      {job.location}
                    </span>
                  )}
                  {job.is_remote && (
                    <span className="mj-tag is-blue">
                      <Wifi size={14} strokeWidth={2.4} />
                      Remote
                    </span>
                  )}
                  <span className="mj-tag mj-cap">
                    {job.job_type.replace(/_/g, " ")}
                  </span>
                  <span className="mj-tag mj-cap">
                    {job.experience_level}
                  </span>
                  {job.min_experience_years != null &&
                    job.max_experience_years != null && (
                      <span className="mj-tag">
                        {job.min_experience_years}–{job.max_experience_years} yrs
                      </span>
                    )}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="mj-x"
              >
                <X size={18} strokeWidth={2.4} />
              </button>
            </div>

            <div className="mj-pv-body">
              {/* Posted / expiry dates */}
              <div className="mj-pv-dates">
                {formatDateTime(job.created_at) && (
                  <span className="mj-pv-date">
                    <CalendarDays size={18} strokeWidth={2.2} />
                    Posted on {formatDateTime(job.created_at)}
                  </span>
                )}
                {formatDateTime(job.expires_at) && (
                  <span className="mj-pv-date">
                    <Clock size={18} strokeWidth={2.2} />
                    {job.status === "expired" ? "Expired on" : "Expires on"}{" "}
                    {formatDateTime(job.expires_at)}
                  </span>
                )}
              </div>

              {/* Salary */}
              <div className="mj-pv-salary">
                <span className="mj-pv-ico">
                  <IndianRupee size={18} strokeWidth={2.4} />
                </span>
                {job.salary_min.toLocaleString()} – {job.salary_max.toLocaleString()}
                <span className="mj-pv-per">/ year</span>
              </div>

              {/* Description */}
              {job.description && (
                <div>
                  <p className="mj-pv-lbl">
                    Description
                  </p>
                  <p className="mj-pv-desc">
                    {job.description}
                  </p>
                </div>
              )}

              {/* Tech stack */}
              {job.required_tech_stack?.length > 0 && (
                <div>
                  <p className="mj-pv-lbl">
                    Tech Stack
                  </p>
                  <div className="mj-pv-tech">
                    {job.required_tech_stack.map((tech) => (
                      <span
                        key={tech}
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Antyl Score range */}
              <div>
                <p className="mj-pv-lbl">
                  Antyl Score Range
                </p>
                <div className="mj-pv-score-row">
                  <span className="mj-pv-score">
                    {job.min_score} – {job.max_score}
                  </span>
                </div>
              </div>

              {/* Footer actions */}
              <div className="mj-pv-foot">
                <button
                  type="button"
                  onClick={() => onEdit(job.id)}
                  className="an-btn an-btn-primary"
                >
                  <Pencil size={17} strokeWidth={2.3} />
                  Edit Job
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="mj-pv-close"
                >
                  Close
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}