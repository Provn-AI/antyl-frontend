"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Users,
  TrendingUp,
  AlertCircle,
  PlusCircle,
  PartyPopper,
  BarChart3,
  Clock3,
  CalendarClock,
  X,
  ChevronRight,
  Video,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { getMatches } from "@/services/match.service";
import { getApplicationsToday, TodayApplication } from "@/services/application.service";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// Shown once per browser session — reset on next login/tab close, so a
// recruiter isn't re-nagged every time they click back to the dashboard,
// but does see it again on their next session while jobs are still expiring.
const EXPIRY_MODAL_SEEN_KEY = "antyl_expiry_modal_seen";

// How many days ahead the "Upcoming interviews" widget looks.
const INTERVIEW_LOOKAHEAD_DAYS = 5;

interface Job {
  id: string;
  title: string;
  status: string;
  applicant_count: number;
  created_at?: string;
  expires_at?: string;
}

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

// Brand-ish palette for chart slices/bars.
const CHART_COLORS = ["#FF6B4D", "#FFB347", "#34D399", "#60A5FA", "#A78BFA", "#F472B6"];

const tooltipStyle = {
  borderRadius: 14,
  border: "0",
  fontSize: 14,
  fontFamily: "Bricolage Grotesque, sans-serif",
  boxShadow: "0 2px 6px rgba(17,17,26,.08), 0 18px 36px -18px rgba(17,17,26,.35)",
};

// First visible letter or digit of each of up to two words, so initials never
// render blank for names with stray spaces or symbols.
function initialsOf(name?: string) {
  const letters = (name ?? "")
    .split(/\s+/)
    .map((w) => w.match(/[\p{L}\p{N}]/u)?.[0] ?? "")
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return letters || "?";
}

function daysLeftFor(expiresAt: string) {
  return Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = "orange",
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  hint?: string;
  tone?: "orange" | "green";
}) {
  return (
    <div className="rd-stat">
      <div
        className={`rd-stat-ico ${
          tone === "green" ? "is-green" : "is-orange"
        }`}
      >
        <Icon size={20} strokeWidth={2.2} />
      </div>
      <div className="rd-stat-num">
        {value}
      </div>
      <p className="rd-stat-label">{label}</p>
      {hint && <p className="rd-stat-hint">{hint}</p>}
    </div>
  );
}

function ChartCard({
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
    <div className="rd-card rd-chart">
      <div className="rd-card-head">
        <div className="rd-card-ico">
          <Icon size={19} strokeWidth={2.2} />
        </div>
        <div className="rd-card-txt">
          <h2 className="rd-card-title">{title}</h2>
          {subtitle && <p className="rd-card-sub">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

function ReminderRow({
  icon: Icon,
  iconClassName,
  iconBg,
  title,
  count,
  children,
}: {
  icon: React.ElementType;
  iconClassName: string;
  iconBg: string;
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div className="rd-rem">
      <div className="rd-rem-head">
        <div className={`rd-rem-ico ${iconBg}`}>
          <Icon size={19} strokeWidth={2.2} className={iconClassName} />
        </div>
        <span className="rd-rem-title">{title}</span>
        <span className="rd-rem-count">
          {count}
        </span>
      </div>
      <div className="rd-rem-chips">
        {children}
      </div>
    </div>
  );
}

// One-time popup on login when jobs are within 7 days of expiring. Lists
// each job with days remaining and a direct link to edit/renew it.
function ExpiryModal({
  jobs,
  onClose,
  onEdit,
}: {
  jobs: Job[];
  onClose: () => void;
  onEdit: (jobId: string) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="rd-modal"
      onClick={onClose}
    >
      <div
        className="rd-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rd-sheet-head">
          <div className="rd-sheet-id">
            <div className="rd-sheet-ico">
              <Clock3 size={21} strokeWidth={2.2} />
            </div>
            <div>
              <h2 className="rd-sheet-title">
                {jobs.length === 1 ? "A job is expiring soon" : "Jobs expiring soon"}
              </h2>
              <p className="rd-sheet-sub">
                Postings run for 30 days — renew before they close.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rd-x"
          >
            <X size={20} strokeWidth={2.4} />
          </button>
        </div>

        <div className="rd-sheet-list">
          {jobs.map((job) => {
            const daysLeft = daysLeftFor(job.expires_at!);
            return (
              <button
                key={job.id}
                type="button"
                onClick={() => onEdit(job.id)}
                className="rd-exp-row"
              >
                <span className="rd-exp-title">{job.title}</span>
                <span className="rd-exp-end">
                  <span className="rd-exp-days">
                    {daysLeft <= 0 ? "Today" : `${daysLeft}d left`}
                  </span>
                  <ChevronRight size={18} strokeWidth={2.4} />
                </span>
              </button>
            );
          })}
        </div>

        <div className="rd-sheet-foot">
          <button
            type="button"
            onClick={onClose}
            className="an-btn an-btn-outline rd-gotit"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="rd-sk-wrap">
      <div className="rd-stats">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rd-sk rd-sk-stat" />
        ))}
      </div>
      <div className="rd-sk rd-sk-row" />
      <div className="rd-charts">
        <div className="rd-sk rd-sk-chart rd-span-2" />
        <div className="rd-sk rd-sk-chart" />
      </div>
    </div>
  );
}

export default function RecruiterDashboard() {
  const router = useRouter();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [appsToday, setAppsToday] = useState<TodayApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showExpiryModal, setShowExpiryModal] = useState(false);

  useEffect(() => {
    async function loadDashboard() {
      try {
        setError("");
        const token = localStorage.getItem("access_token");

        const [jobsRes, matchesData, appsTodayData] = await Promise.all([
          fetch(`${API_URL}/recruiter/jobs`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          getMatches(),
          getApplicationsToday(),
        ]);

        if (!jobsRes.ok) {
          throw new Error("Failed to load jobs");
        }

        const jobsData = await jobsRes.json();
        setJobs(jobsData.jobs || []);

        // BUG-FIX: getMatches() isn't guaranteed to come back in the exact
        // snake_case shape the Match interface expects — the pipeline page
        // already accounts for this by normalizing both key styles, but
        // this page previously assigned the raw response straight into
        // state. When the API (or a partial update, like editing an
        // interview's date/link) returned camelCase keys, meeting_link and
        // interview_scheduled_at silently read as undefined here even
        // though Pipeline showed the edit correctly. Normalize the same
        // way Pipeline does so both pages agree on the same data.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const normalizedMatches: Match[] = (matchesData || []).map((m: any) => ({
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
        setMatches(normalizedMatches);

        setAppsToday(appsTodayData || []);
      } catch (err) {
        console.error(err);
        setError("We couldn't load your dashboard. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  const activeJobs = jobs.filter((j) => j.status === "active").length;
  const totalApplicants = jobs.reduce(
    (sum, job) => sum + (job.applicant_count || 0),
    0
  );

  const hiredMatches = matches.filter((m) => m.pipeline_stage === "hired");
  const hiredCount = hiredMatches.length;

  // ── Reminder widgets ────────────────────────────────────────────────

  const expiringJobs = useMemo(() => {
    const now = Date.now();
    const soonThreshold = now + 7 * 24 * 60 * 60 * 1000;
    return jobs
      .filter((j) => j.status === "active" && j.expires_at)
      .filter((j) => new Date(j.expires_at!).getTime() <= soonThreshold)
      .sort(
        (a, b) =>
          new Date(a.expires_at!).getTime() - new Date(b.expires_at!).getTime()
      );
  }, [jobs]);

  // Once loading finishes, decide whether to pop the modal: only if there
  // are jobs expiring soon and this session hasn't seen it yet.
  useEffect(() => {
    if (loading) return;
    if (expiringJobs.length === 0) return;
    if (typeof window === "undefined") return;
    if (sessionStorage.getItem(EXPIRY_MODAL_SEEN_KEY)) return;

    setShowExpiryModal(true);
  }, [loading, expiringJobs]);

  function dismissExpiryModal() {
    setShowExpiryModal(false);
    if (typeof window !== "undefined") {
      sessionStorage.setItem(EXPIRY_MODAL_SEEN_KEY, "1");
    }
  }

  // Interviews scheduled from right now through the next
  // INTERVIEW_LOOKAHEAD_DAYS days.
  const upcomingInterviews = useMemo(() => {
    const start = new Date();
    const end = new Date();
    end.setDate(end.getDate() + INTERVIEW_LOOKAHEAD_DAYS);
    end.setHours(23, 59, 59, 999);

    return matches
      .filter((m) => m.interview_scheduled_at)
      .filter((m) => {
        const t = new Date(m.interview_scheduled_at!).getTime();
        return t >= start.getTime() && t <= end.getTime();
      })
      .sort(
        (a, b) =>
          new Date(a.interview_scheduled_at!).getTime() -
          new Date(b.interview_scheduled_at!).getTime()
      );
  }, [matches]);

  // Human-friendly date/time label for an interview chip — "Today 3:00 PM",
  // "Tomorrow 10:30 AM", or "Thu 3:00 PM" for anything further out.
  function formatInterviewChip(dateStr: string) {
    const d = new Date(dateStr);
    const now = new Date();

    const startOfDay = (x: Date) => {
      const c = new Date(x);
      c.setHours(0, 0, 0, 0);
      return c.getTime();
    };

    const dayDiff = Math.round(
      (startOfDay(d) - startOfDay(now)) / (1000 * 60 * 60 * 24)
    );

    const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    if (dayDiff === 0) return `Today · ${time}`;
    if (dayDiff === 1) return `Tomorrow · ${time}`;
    const weekday = d.toLocaleDateString([], { weekday: "short" });
    return `${weekday} · ${time}`;
  }

  const hasReminders =
    expiringJobs.length > 0 || appsToday.length > 0 || upcomingInterviews.length > 0;

  // ── Chart data ──────────────────────────────────────────────────────

  const applicantsByJobData = useMemo(() => {
    return [...jobs]
      .sort((a, b) => (b.applicant_count || 0) - (a.applicant_count || 0))
      .slice(0, 8)
      .map((j) => ({
        name: j.title.length > 18 ? `${j.title.slice(0, 18)}…` : j.title,
        applicants: j.applicant_count || 0,
      }));
  }, [jobs]);

  const jobStatusData = useMemo(() => {
    const closed = jobs.length - activeJobs;
    return [
      { name: "Active", value: activeJobs },
      { name: "Closed", value: closed },
    ].filter((d) => d.value > 0);
  }, [jobs, activeJobs]);

  const pipelineData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of matches) {
      const stage = m.pipeline_stage || "unknown";
      counts.set(stage, (counts.get(stage) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([stage, count]) => ({
      name: stage.charAt(0).toUpperCase() + stage.slice(1).replace(/_/g, " "),
      count,
    }));
  }, [matches]);

  const avgPerJob = jobs.length ? Math.round((totalApplicants / jobs.length) * 10) / 10 : 0;

  return (
    <div className="rd">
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

        /* ================= THIS PAGE: recruiter dashboard ================= */
        /* One font for every bit of this page, even if a global stylesheet sets another */
        .rd, .rd * { font-family: var(--font); }

        .rd { min-height: 100vh; min-height: 100dvh; width: 100%; padding: 40px 24px 64px; background: var(--gray1); }
        .rd-col { width: 100%; max-width: 1024px; margin: 0 auto; }

        /* Header */
        .rd-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 26px; animation: rdIn .45s var(--ease) backwards; }
        .rd-title { font-size: 32px; font-weight: 700; letter-spacing: -.035em; line-height: 1.15; }
        .rd-sub { margin-top: 4px; font-size: 16.5px; color: var(--gray4); line-height: 1.45; }
        .rd-new { flex-shrink: 0; }

        .rd-card { background: #fff; border-radius: 24px; box-shadow: var(--sh-1); }
        .rd-card-head { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; }
        .rd-card-ico { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--ink); }
        .rd-card-ico.is-green { background: #E7F8F0; color: #047857; }
        .rd-card-txt { min-width: 0; }
        .rd-card-title { font-size: 18px; font-weight: 700; letter-spacing: -.02em; line-height: 1.25; }
        .rd-card-sub { margin-top: 1px; font-size: 14px; color: var(--gray4); line-height: 1.4; }

        /* Stat cards */
        .rd-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-bottom: 26px; }
        .rd-stat { padding: 20px; border-radius: 24px; background: #fff; box-shadow: var(--sh-1); transition: transform .25s var(--ease), box-shadow .25s; animation: rdIn .5s var(--ease) backwards; }
        .rd-stat:nth-child(2) { animation-delay: .05s; }
        .rd-stat:nth-child(3) { animation-delay: .1s; }
        .rd-stat:nth-child(4) { animation-delay: .15s; }
        .rd-stat:hover { transform: translateY(-3px); box-shadow: var(--sh-2); }
        .rd-stat-ico { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; margin-bottom: 16px; }
        .rd-stat-ico.is-orange { background: #FFF0E4; color: var(--coral-d); }
        .rd-stat-ico.is-green { background: #E7F8F0; color: #047857; }
        .rd-stat-num { font-size: 38px; font-weight: 800; letter-spacing: -.04em; line-height: 1; font-variant-numeric: tabular-nums; animation: rdPop .55s cubic-bezier(.34, 1.56, .64, 1) .2s backwards; }
        .rd-stat-label { margin-top: 8px; font-size: 15px; font-weight: 600; color: var(--ink); }
        .rd-stat-hint { margin-top: 2px; font-size: 13.5px; color: var(--gray4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

        /* Needs your attention */
        .rd-att { margin-bottom: 22px; animation: rdIn .5s var(--ease) .12s backwards; }
        .rd-sec-title { margin: 0 2px 12px; font-size: 20px; font-weight: 700; letter-spacing: -.02em; }
        .rd-rems { display: flex; flex-direction: column; gap: 10px; }
        .rd-rem { display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: 22px; background: #fff; box-shadow: var(--sh-1); min-width: 0; }
        .rd-rem-head { display: flex; align-items: center; gap: 10px; width: 260px; flex-shrink: 0; min-width: 0; }
        .rd-rem-ico { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; flex-shrink: 0; }
        .rd-rem-title { min-width: 0; font-size: 15.5px; font-weight: 700; line-height: 1.3; }
        .rd-rem-count { flex-shrink: 0; min-width: 24px; height: 24px; padding: 0 8px; border-radius: 999px; display: grid; place-items: center; background: var(--gray1); color: var(--ink);
          font-size: 12.5px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .rd-rem-chips { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; overflow-x: auto; scrollbar-width: none; padding: 2px; }
        .rd-rem-chips::-webkit-scrollbar { display: none; }
        .rd-ib-amber { background: #FFF1DC; } .rd-ic-amber { color: #B45309; }
        .rd-ib-coral { background: #FFF0E4; } .rd-ic-coral { color: var(--coral-d); }
        .rd-ib-violet { background: #F1ECFE; } .rd-ic-violet { color: #6D28D9; }

        .rd-chip { flex-shrink: 0; display: inline-flex; align-items: center; gap: 8px; height: 38px; padding: 0 6px 0 14px; border: 0; border-radius: 999px; white-space: nowrap;
          font-size: 14px; font-weight: 600; transition: background .2s, transform .15s var(--ease); }
        .rd-chip-exp { background: #FFF1DC; color: #7A3E06; cursor: pointer; }
        .rd-chip-exp:hover { background: #FFE6C2; }
        .rd-chip-exp:active { transform: scale(.97); }
        .rd-chip-app { padding-right: 14px; background: var(--gray1); color: var(--ink); }
        .rd-app-job { font-weight: 500; color: var(--gray4); }
        .rd-chip-iv { background: #F1ECFE; color: #4C1D95; }
        .rd-chip-tag { height: 26px; padding: 0 9px; border-radius: 999px; display: inline-flex; align-items: center; background: #fff; font-size: 12.5px; font-weight: 800; }
        .rd-chip-exp .rd-chip-tag { color: #B45309; }
        .rd-chip-iv .rd-chip-tag { color: #6D28D9; }
        .rd-iv { flex-shrink: 0; display: flex; align-items: center; gap: 6px; }
        .rd-join { display: inline-flex; align-items: center; gap: 5px; height: 38px; padding: 0 14px; border-radius: 999px; background: #6D28D9; color: #fff; text-decoration: none;
          font-size: 13.5px; font-weight: 700; white-space: nowrap; transition: background .2s, transform .15s var(--ease); }
        .rd-join:hover { background: #5B21B6; }
        .rd-join:active { transform: scale(.96); }

        /* Recently hired */
        .rd-hired { padding: 22px; margin-bottom: 22px; animation: rdIn .5s var(--ease) .16s backwards; }
        .rd-hired-list { display: grid; gap: 8px; }
        .rd-hired-row { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 14px; border: 0; border-radius: 18px;
          background: var(--gray1); text-align: left; color: var(--ink); cursor: pointer; transition: background .2s; }
        .rd-hired-row:hover { background: #EEF8F2; }
        .rd-hired-id { min-width: 0; display: flex; align-items: center; gap: 12px; }
        .rd-hired-av { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; flex-shrink: 0; background: #E7F8F0; color: #047857; font-size: 14px; font-weight: 800; }
        .rd-hired-txt { min-width: 0; }
        .rd-hired-name { font-size: 16px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .rd-hired-job { font-size: 14px; color: var(--gray4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .rd-hired-end { display: flex; align-items: center; gap: 6px; flex-shrink: 0; color: var(--gray4); }
        .rd-pill-green { display: inline-flex; align-items: center; height: 26px; padding: 0 10px; border-radius: 999px; background: #E7F8F0; color: #047857; font-size: 13px; font-weight: 700; }

        /* Charts */
        .rd-charts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; animation: rdIn .5s var(--ease) .2s backwards; }
        .rd-span-2 { grid-column: span 2; }
        .rd-span-3 { grid-column: 1 / -1; }
        .rd-chart { height: 100%; padding: 22px; min-width: 0; }
        .rd-donut { position: relative; }
        .rd-donut-mid { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; }
        .rd-donut-num { font-size: 34px; font-weight: 800; letter-spacing: -.04em; line-height: 1; font-variant-numeric: tabular-nums; }
        .rd-donut-lbl { margin-top: 4px; font-size: 13.5px; font-weight: 600; color: var(--gray4); }
        .rd-legend { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 8px 20px; margin-top: 14px; }
        .rd-legend span { display: inline-flex; align-items: center; gap: 7px; font-size: 14px; color: var(--gray4); }
        .rd-legend i { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
        .rd-legend b { font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; }

        /* Empty + error */
        .rd-state { padding: 56px 28px; text-align: center; animation: rdIn .45s var(--ease) backwards; }
        .rd-state-ico { width: 60px; height: 60px; border-radius: 20px; display: grid; place-items: center; margin: 0 auto 16px; background: var(--gray1); color: var(--ink); }
        .rd-state-ico.is-red { border-radius: 50%; background: #FCEDEA; color: #C2412D; }
        .rd-state-title { font-size: 21px; font-weight: 700; letter-spacing: -.02em; }
        .rd-state-text { max-width: 420px; margin: 6px auto 22px; font-size: 16px; color: var(--gray4); line-height: 1.5; }

        /* Expiry pop-up: centred on laptop, rises from the bottom on phones */
        .rd-modal { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; padding: 24px; background: rgba(17,17,26,.42);
          -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: rdFade .2s ease; }
        .rd-sheet { width: 100%; max-width: 460px; max-height: 85vh; overflow-y: auto; border-radius: 28px; background: #fff; box-shadow: var(--sh-2); animation: rdSheet .32s var(--ease); }
        .rd-sheet-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 24px 20px 0 24px; }
        .rd-sheet-id { display: flex; align-items: center; gap: 12px; min-width: 0; }
        .rd-sheet-ico { width: 46px; height: 46px; border-radius: 15px; display: grid; place-items: center; flex-shrink: 0; background: #FFF1DC; color: #B45309; }
        .rd-sheet-title { font-size: 19px; font-weight: 700; letter-spacing: -.02em; line-height: 1.25; }
        .rd-sheet-sub { margin-top: 2px; font-size: 14.5px; color: var(--gray4); line-height: 1.4; }
        .rd-x { width: 36px; height: 36px; border: 0; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; background: none; color: var(--gray4); cursor: pointer; transition: background .2s, color .2s; }
        .rd-x:hover { background: var(--gray1); color: var(--ink); }
        .rd-sheet-list { display: grid; gap: 8px; padding: 18px 24px; }
        .rd-exp-row { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 54px; padding: 0 12px 0 16px; border: 0; border-radius: 16px;
          background: var(--gray1); text-align: left; color: var(--ink); cursor: pointer; transition: background .2s; animation: rdIn .35s var(--ease) backwards; }
        .rd-exp-row:nth-child(2) { animation-delay: .05s; }
        .rd-exp-row:nth-child(n+3) { animation-delay: .1s; }
        .rd-exp-row:hover { background: #FFF6E8; }
        .rd-exp-title { min-width: 0; font-size: 15.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .rd-exp-end { display: flex; align-items: center; gap: 6px; flex-shrink: 0; color: var(--gray4); }
        .rd-exp-days { display: inline-flex; align-items: center; height: 26px; padding: 0 10px; border-radius: 999px; background: #FFF1DC; color: #B45309; font-size: 13px; font-weight: 800; }
        .rd-sheet-foot { padding: 0 24px 24px; }
        .rd-gotit { width: 100%; height: 50px; }

        /* Skeleton */
        .rd-sk { border-radius: 24px; background: linear-gradient(90deg, #fff 25%, #F3EEE8 50%, #fff 75%); background-size: 200% 100%; animation: rdShim 1.3s linear infinite; }
        @keyframes rdShim { from { background-position: 200% 0; } to { background-position: -200% 0; } }
        .rd-sk-stat { height: 160px; }
        .rd-sk-row { height: 74px; margin-bottom: 22px; border-radius: 22px; }
        .rd-sk-chart { height: 380px; }

        @keyframes rdIn { from { opacity: 0; transform: translateY(12px); } }
        @keyframes rdPop { from { opacity: 0; transform: scale(.7); } }
        @keyframes rdSheet { from { opacity: 0; transform: translateY(24px) scale(.98); } }
        @keyframes rdFade { from { opacity: 0; } }

        @media (max-width: 1000px) {
          .rd-charts { grid-template-columns: minmax(0, 1fr); }
          .rd-span-2, .rd-span-3 { grid-column: auto; }
        }
        @media (max-width: 860px) {
          .rd-rem { flex-direction: column; align-items: stretch; gap: 12px; }
          .rd-rem-head { width: auto; }
          .rd-rem-chips { margin: 0 -16px; padding: 2px 16px; }
        }
        @media (max-width: 767px) {
          .rd-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        }
        @media (max-width: 640px) {
          .rd { padding: calc(24px + env(safe-area-inset-top)) 16px calc(40px + env(safe-area-inset-bottom)); }
          .rd-head { flex-direction: column; align-items: stretch; gap: 16px; margin-bottom: 20px; }
          .rd-title { font-size: 28px; }
          .rd-sub { font-size: 15.5px; }
          .rd-new { width: 100%; }
          .rd-stats { gap: 10px; margin-bottom: 22px; }
          .rd-stat { padding: 16px; border-radius: 22px; }
          .rd-stat-ico { width: 40px; height: 40px; border-radius: 13px; margin-bottom: 12px; }
          .rd-stat-num { font-size: 32px; }
          .rd-stat-label { font-size: 14.5px; }
          .rd-stat-hint { font-size: 13px; white-space: normal; }
          .rd-sec-title { font-size: 19px; }
          .rd-rem { padding: 14px; border-radius: 20px; }
          .rd-rem-chips { margin: 0 -14px; padding: 2px 14px; }
          .rd-hired { padding: 18px 14px; border-radius: 22px; }
          .rd-hired-row { padding: 12px; }
          .rd-chart { padding: 18px 14px; border-radius: 22px; }
          .rd-state { padding: 44px 20px; border-radius: 22px; }
          .rd-modal { align-items: flex-end; padding: 0 12px calc(12px + env(safe-area-inset-bottom)); }
          .rd-sheet { border-radius: 26px; }
          .rd-sheet-head { padding: 20px 14px 0 18px; }
          .rd-sheet-list { padding: 16px 18px; }
          .rd-sheet-foot { padding: 0 18px 18px; }
        }
        @media (max-width: 380px) {
          .rd-title { font-size: 26px; }
          .rd-stat-num { font-size: 28px; }
          .rd-stat { padding: 14px; }
        }
      `}</style>
      <div className="rd-col">
        {/* Header */}
        <div className="rd-head">
          <div>
            <h1 className="rd-title">
              Dashboard
            </h1>
            <p className="rd-sub">
              Your hiring at a glance: jobs, applicants and what needs attention.
            </p>
          </div>

          <button
            type="button"
            onClick={() => router.push("/jobs/new")}
            className="an-btn an-btn-primary rd-new"
          >
            <PlusCircle size={18} strokeWidth={2.3} />
            New Job
          </button>
        </div>

        {loading ? (
          <DashboardSkeleton />
        ) : error ? (
          <div className="rd-card rd-state">
            <div className="rd-state-ico is-red">
              <AlertCircle size={26} strokeWidth={2.2} />
            </div>
            <h2 className="rd-state-title">
              Something went wrong
            </h2>
            <p className="rd-state-text">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="an-btn an-btn-primary"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            {/* Stat cards — clean white tiles with a small coloured icon,
                matching the rest of the page's cards. */}
            <div className="rd-stats">
              <StatCard
                icon={Briefcase}
                label="Total jobs"
                value={jobs.length}
                hint={`${jobs.length - activeJobs} closed`}
              />
              <StatCard
                icon={TrendingUp}
                label="Active jobs"
                value={activeJobs}
                hint={jobs.length ? `${Math.round((activeJobs / jobs.length) * 100)}% of all jobs` : undefined}
              />
              <StatCard
                icon={Users}
                label="Applicants"
                value={totalApplicants}
                hint={jobs.length ? `About ${avgPerJob} per job` : undefined}
              />
              <StatCard
                icon={PartyPopper}
                label="Hires"
                value={hiredCount}
                hint={`${matches.length} candidate${matches.length === 1 ? "" : "s"} in pipeline`}
                tone="green"
              />
            </div>

            {/* Reminder rows — expiring jobs, today's applications, upcoming
                interviews. Each is a full-width row so the layout reads
                the same whether one, two, or all three have data. */}
            {hasReminders && (
              <div className="rd-att">
                <h2 className="rd-sec-title">Needs your attention</h2>
                <div className="rd-rems">
                  {expiringJobs.length > 0 && (
                    <ReminderRow
                      title="Jobs expiring soon"
                      count={expiringJobs.length}
                      icon={Clock3}
                      iconClassName="rd-ic-amber"
                      iconBg="rd-ib-amber"
                    >
                      {expiringJobs.map((job) => {
                        const daysLeft = daysLeftFor(job.expires_at!);
                        return (
                          <button
                            key={job.id}
                            type="button"
                            onClick={() => router.push(`/jobs/${job.id}/edit`)}
                            className="rd-chip rd-chip-exp"
                          >
                            <span>
                              {job.title}
                            </span>
                            <span className="rd-chip-tag">
                              {daysLeft <= 0 ? "Today" : `${daysLeft}d`}
                            </span>
                          </button>
                        );
                      })}
                    </ReminderRow>
                  )}

                  {appsToday.length > 0 && (
                    <ReminderRow
                      title="New applications today"
                      count={appsToday.length}
                      icon={Users}
                      iconClassName="rd-ic-coral"
                      iconBg="rd-ib-coral"
                    >
                      {appsToday.map((app) => (
                        <div
                          key={app.application_id}
                          className="rd-chip rd-chip-app"
                        >
                          <span className="rd-app-name">
                            {app.developer_name || "Candidate"}
                          </span>
                          <span className="rd-app-job"> · {app.job_title}</span>
                        </div>
                      ))}
                    </ReminderRow>
                  )}

                  {upcomingInterviews.length > 0 && (
                    <ReminderRow
                      title="Upcoming interviews"
                      count={upcomingInterviews.length}
                      icon={CalendarClock}
                      iconClassName="rd-ic-violet"
                      iconBg="rd-ib-violet"
                    >
                      {upcomingInterviews.map((m) => (
                        <div key={m.match_id} className="rd-iv">
                          <div className="rd-chip rd-chip-iv">
                            <span>
                              {m.name}
                            </span>
                            <span className="rd-chip-tag">
                              {formatInterviewChip(m.interview_scheduled_at!)}
                            </span>
                          </div>
                          {m.meeting_link && (
                            <a
                              href={m.meeting_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rd-join"
                            >
                              <Video size={14} strokeWidth={2.4} />
                              Join
                            </a>
                          )}
                        </div>
                      ))}
                    </ReminderRow>
                  )}
                </div>
              </div>
            )}

            {/* Recently Hired */}
            {hiredCount > 0 && (
              <div className="rd-card rd-hired">
                <div className="rd-card-head">
                  <div className="rd-card-ico is-green">
                    <PartyPopper size={19} strokeWidth={2.2} />
                  </div>
                  <h2 className="rd-card-title">Recently hired</h2>
                </div>
                <div className="rd-hired-list">
                  {hiredMatches.map((m) => (
                    <button
                      key={m.match_id}
                      type="button"
                      onClick={() => router.push("/dashboard/pipeline")}
                      className="rd-hired-row"
                    >
                      <div className="rd-hired-id">
                        <div className="rd-hired-av">
                          <span>{initialsOf(m.name)}</span>
                        </div>
                        <div className="rd-hired-txt">
                          <p className="rd-hired-name">{m.name}</p>
                          <p className="rd-hired-job">{m.job_title}</p>
                        </div>
                      </div>
                      <span className="rd-hired-end">
                        <span className="rd-pill-green">
                          Hired
                        </span>
                        <ChevronRight size={18} strokeWidth={2.4} />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Charts */}
            {jobs.length === 0 ? (
              <div className="rd-card rd-state">
                <div className="rd-state-ico">
                  <Briefcase size={26} strokeWidth={2} />
                </div>
                <h3 className="rd-state-title">
                  No jobs posted yet
                </h3>
                <p className="rd-state-text">
                  Create your first job listing to start receiving
                  applicants - your stats will show up here.
                </p>
                <button
                  type="button"
                  onClick={() => router.push("/jobs/new")}
                  className="an-btn an-btn-primary"
                >
                  Post a Job
                </button>
              </div>
            ) : (
              <div className="rd-charts">
                {/* Applicants by job */}
                <div className="rd-span-2">
                  <ChartCard
                    title="Applicants by job"
                    subtitle="Your top jobs by number of applicants"
                    icon={BarChart3}
                  >
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart
                        data={applicantsByJobData}
                        margin={{ top: 4, right: 8, left: 0, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EFEAE3" />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 12, fill: "#6B6560", fontFamily: "Bricolage Grotesque, sans-serif" }}
                          interval={0}
                          angle={-20}
                          textAnchor="end"
                          height={56}
                        />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#6B6560", fontFamily: "Bricolage Grotesque, sans-serif" }} />
                        <Tooltip
                          cursor={{ fill: "rgba(26,26,26,.04)" }}
                          contentStyle={tooltipStyle}
                          labelStyle={{ color: "#1A1A1A", fontWeight: 700 }}
                        />
                        <Bar dataKey="applicants" radius={[8, 8, 0, 0]}>
                          {applicantsByJobData.map((_, i) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartCard>
                </div>

                {/* Job status split */}
                <ChartCard title="Job status" subtitle="Active versus closed" icon={Briefcase}>
                  <div className="rd-donut">
                    <ResponsiveContainer width="100%" height={220}>
                      <PieChart>
                        <Pie
                          data={jobStatusData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={62}
                          outerRadius={92}
                          paddingAngle={3}
                          stroke="none"
                        >
                          {jobStatusData.map((d, i) => (
                            <Cell key={i} fill={d.name === "Active" ? "#FF6B4D" : "#E8E4DF"} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={tooltipStyle} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="rd-donut-mid">
                      <span className="rd-donut-num">
                        {jobs.length}
                      </span>
                      <span className="rd-donut-lbl">
                        job{jobs.length === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>

                  <div className="rd-legend">
                    <span>
                      <i style={{ background: "#FF6B4D" }} />
                      Active
                      <b>{activeJobs}</b>
                    </span>
                    <span>
                      <i style={{ background: "#E8E4DF" }} />
                      Closed
                      <b>
                        {jobs.length - activeJobs}
                      </b>
                    </span>
                  </div>
                </ChartCard>

                {/* Pipeline funnel */}
                {pipelineData.length > 0 && (
                  <div className="rd-span-3">
                    <ChartCard
                      title="Candidate pipeline"
                      subtitle="Where your candidates are right now"
                      icon={Users}
                    >
                      <ResponsiveContainer width="100%" height={280}>
                        <BarChart
                          data={pipelineData}
                          layout="vertical"
                          margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#EFEAE3" />
                          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#6B6560", fontFamily: "Bricolage Grotesque, sans-serif" }} />
                          <YAxis
                            type="category"
                            dataKey="name"
                            width={100}
                            tick={{ fontSize: 13, fill: "#1A1A1A", fontFamily: "Bricolage Grotesque, sans-serif" }}
                          />
                          <Tooltip
                            cursor={{ fill: "rgba(26,26,26,.04)" }}
                            contentStyle={tooltipStyle}
                          />
                          <Bar dataKey="count" radius={[0, 8, 8, 0]} fill="#FFB347" />
                        </BarChart>
                      </ResponsiveContainer>
                    </ChartCard>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {showExpiryModal && (
        <ExpiryModal
          jobs={expiringJobs}
          onClose={dismissExpiryModal}
          onEdit={(jobId) => {
            dismissExpiryModal();
            router.push(`/jobs/${jobId}/edit`);
          }}
        />
      )}
    </div>
  );
}