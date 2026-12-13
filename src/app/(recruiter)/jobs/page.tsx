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
  { status: "active", label: "Active", icon: PlayCircle, activeColor: "#16A34A" },
  { status: "paused", label: "Pause", icon: PauseCircle, activeColor: "#CA8A04" },
  { status: "closed", label: "Close", icon: XCircle, activeColor: "#DC2626" },
];

const GRADIENT = "linear-gradient(90deg, #F2754A 0%, #F8B36B 100%)";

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
    <div className="min-h-screen w-full bg-[#FAF6F0] px-4 py-10">
      <div className="w-full max-w-4xl mx-auto">
        {/* Action toast */}
        {actionToast && (
          <div
            className={`fixed top-6 right-6 z-[60] flex items-center gap-2 px-5 py-3 rounded-full font-semibold text-sm shadow-sm ${
              actionToast.type === "success"
                ? "bg-green-50 text-green-600"
                : "bg-red-50 text-red-500"
            }`}
          >
            {actionToast.type === "success" ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
            {actionToast.message}
          </div>
        )}

        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-900">My Jobs</h1>
          <button
            type="button"
            onClick={() => router.push("/jobs/new")}
            className="flex items-center gap-2 text-sm font-semibold px-5 py-2.5 rounded-full text-white"
            style={{ background: GRADIENT }}
          >
            <PlusCircle className="w-4 h-4" />
            New Job
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          {tabs.map((status) => (
            <button
              key={status}
              onClick={() => handleTabChange(status)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold capitalize transition-colors ${
                tab === status
                  ? "text-white"
                  : "bg-white text-gray-500 border border-gray-200 hover:border-gray-300"
              }`}
              style={tab === status ? { background: GRADIENT } : undefined}
            >
              {status}
              <span
                className={`text-xs px-1.5 py-0.5 rounded-full ${
                  tab === status
                    ? "bg-white/20 text-white"
                    : "bg-gray-100 text-gray-500"
                }`}
              >
                {countFor(status)}
              </span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="bg-white rounded-[24px] border border-gray-100 shadow-sm py-20 text-center">
            <div
              className="w-8 h-8 rounded-full border-[3px] border-gray-200 mx-auto animate-spin"
              style={{ borderTopColor: "#F2754A" }}
            />
            <p className="text-gray-400 text-sm mt-4">Loading your jobs...</p>
          </div>
        ) : error ? (
          <div className="bg-white rounded-[24px] border border-gray-100 shadow-sm px-8 py-16 text-center">
            <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-5">
              <AlertCircle className="w-6 h-6 text-red-500" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Something went wrong</h2>
            <p className="text-gray-400 mb-6">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 rounded-full font-semibold text-white"
              style={{ background: GRADIENT }}
            >
              Try again
            </button>
          </div>
        ) : visibleJobs.length === 0 ? (
          <div className="bg-white rounded-[24px] border border-gray-100 shadow-sm px-8 py-16 text-center">
            <div className="w-14 h-14 rounded-2xl bg-orange-50 flex items-center justify-center mx-auto mb-4">
              <Briefcase className="w-6 h-6 text-[#F2754A]" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">No {tab} jobs</h2>
            <p className="text-gray-400 text-sm">
              {tab === "active"
                ? "Jobs you publish will show up here."
                : tab === "expired"
                ? "Jobs that pass their 30-day window will show up here. You can repost them from here."
                : `You don't have any ${tab} jobs right now.`}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleJobs.map((vJob) => {
              const job = jobs.find((j) => j.id === vJob.id) ?? vJob;
              const isExpired = job.status === "expired";
              const remaining = daysLeft(job.expires_at);

              return (
                <div
                  key={job.id}
                  className="bg-white rounded-[24px] border border-gray-100 shadow-sm p-5 sm:p-6"
                >
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openPreview(job.id)}
                          className="font-bold text-gray-900 text-lg hover:text-[#F2754A] transition-colors text-left"
                        >
                          {job.title}
                        </button>

                        {/* Eye — preview */}
                        <button
                          type="button"
                          onClick={() => openPreview(job.id)}
                          className="p-1.5 rounded-full text-gray-400 hover:text-[#F2754A] hover:bg-orange-50 transition-colors"
                          title="Preview job"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        {/* Pencil — edit */}
                        <button
                          type="button"
                          onClick={() => router.push(`/jobs/${job.id}/edit`)}
                          className="p-1.5 rounded-full text-gray-400 hover:text-[#F2754A] hover:bg-orange-50 transition-colors"
                          title="Edit job"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        {isExpired && (
                          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-100 text-gray-500">
                            Expired
                          </span>
                        )}
                      </div>

                      {/* Applicant count — click through to this job's
                          applications/candidates page */}
                      <button
                        type="button"
                        onClick={() => router.push(`/candidates/${job.id}`)}
                        className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-[#F2754A] mt-1 transition-colors"
                        title="View applications"
                      >
                        <Users className="w-3.5 h-3.5" />
                        {job.applicant_count}{" "}
                        {job.applicant_count === 1 ? "applicant" : "applicants"}
                      </button>

                      {/* Posted date/time + expiry info */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-gray-400">
                        {formatDateTime(job.created_at) && (
                          <span
                            className="flex items-center gap-1.5"
                            title={formatDateTime(job.created_at) ?? undefined}
                          >
                            <CalendarDays className="w-3.5 h-3.5" />
                            Posted {formatDateTime(job.created_at)}
                            <span className="text-gray-300">•</span>
                            <span>{timeAgo(job.created_at)}</span>
                          </span>
                        )}

                        {isExpired ? (
                          formatDateTime(job.expires_at) && (
                            <span className="flex items-center gap-1.5 text-red-400">
                              <Clock className="w-3.5 h-3.5" />
                              Expired on {formatDateTime(job.expires_at)}
                            </span>
                          )
                        ) : job.status === "active" && remaining !== null ? (
                          <span
                            className={`flex items-center gap-1.5 ${
                              remaining <= 3 ? "text-amber-500 font-semibold" : ""
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5" />
                            {remaining > 0
                              ? `Expires in ${remaining} day${
                                  remaining === 1 ? "" : "s"
                                }`
                              : "Expires today"}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-4 mt-2">
                        {/* Read more — opens full job preview modal */}
                        <button
                          type="button"
                          onClick={() => openPreview(job.id)}
                          className="flex items-center gap-1 text-xs font-semibold text-[#F2754A] hover:underline"
                        >
                          Read more
                          <ChevronRight className="w-3 h-3" />
                        </button>

                        {/* View applications — goes to this job's candidates page */}
                        <button
                          type="button"
                          onClick={() => router.push(`/candidates/${job.id}`)}
                          className="flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-[#F2754A] hover:underline"
                        >
                          View applications
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      {isExpired ? (
                        <button
                          onClick={() => repost(job.id)}
                          disabled={updatingId === job.id}
                          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-full text-white disabled:cursor-default disabled:opacity-60"
                          style={{ background: GRADIENT }}
                          title="Repost this job (uses 1 credit)"
                        >
                          <RefreshCcw className="w-3.5 h-3.5" />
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
                              className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-full border transition-colors disabled:cursor-default ${
                                isCurrent
                                  ? "text-white border-transparent"
                                  : "text-gray-500 border-gray-200 hover:border-gray-300"
                              }`}
                              style={isCurrent ? { background: action.activeColor } : undefined}
                            >
                              <Icon className="w-3.5 h-3.5" />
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.35)", backdropFilter: "blur(2px)" }}
      onClick={() => {
        if (!submitting) onCancel();
      }}
    >
      <div
        className="bg-white rounded-[28px] shadow-2xl w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 p-6 pb-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-orange-50 flex items-center justify-center flex-shrink-0">
              <Star className="w-5 h-5 text-[#F2754A]" />
            </div>
            <div className="min-w-0">
              <h2 id="job-feedback-title" className="text-lg font-bold text-gray-900">
                {step === "rating" ? "How easy was hiring?" : "What was the outcome?"}
              </h2>
              <p className="text-sm text-gray-400 mt-0.5 truncate">
                Closing &ldquo;{jobTitle}&rdquo;
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            aria-label="Cancel and keep the job open"
            className="p-2 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors flex-shrink-0 disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-xs font-semibold text-gray-400">
            Step {step === "rating" ? 1 : 2} of 2
          </p>

          {step === "rating" ? (
            <>
              <div className="text-center">
                <div
                  role="radiogroup"
                  aria-label="How easy was hiring for this role"
                  className="flex items-center justify-center gap-2"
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
                        className="p-1 rounded-full transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                      >
                        <Star
                          className={`w-9 h-9 transition-colors ${
                            active ? "fill-amber-400 text-amber-400" : "text-gray-300"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <p className="h-5 mt-3 text-sm font-semibold text-gray-600">
                  {shownRating ? RATING_LABELS[shownRating - 1] : "Tap a star to rate"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep("details")}
                disabled={rating === 0}
                className="w-full px-6 py-3 rounded-full text-sm font-bold text-white shadow-md shadow-orange-100 transition hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 disabled:cursor-not-allowed"
                style={{ background: GRADIENT }}
              >
                Next
              </button>
            </>
          ) : (
            <>
              <div role="radiogroup" aria-label="Hiring outcome" className="space-y-2">
                {OUTCOME_OPTIONS.map((opt) => {
                  const selected = outcome === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setOutcome(opt.value)}
                      className={`flex items-center gap-3 w-full text-left rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                        selected
                          ? "border-[#F2754A] bg-orange-50 text-gray-900"
                          : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
                          selected ? "border-[#F2754A]" : "border-gray-300"
                        }`}
                      >
                        {selected && <span className="w-2 h-2 rounded-full bg-[#F2754A]" />}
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
                className="w-full border border-gray-200 bg-white rounded-2xl px-4 py-3 text-sm text-gray-800 placeholder:text-gray-300 focus:outline-none focus:border-[#F2754A] focus:ring-4 focus:ring-orange-100 transition resize-none"
              />

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep("rating")}
                  disabled={submitting}
                  className="flex-1 px-6 py-3 rounded-full text-sm font-semibold text-gray-500 border border-gray-200 hover:border-gray-300 transition-colors disabled:opacity-50"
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
                  className="flex-1 px-6 py-3 rounded-full text-sm font-bold text-white shadow-md shadow-orange-100 transition hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 disabled:cursor-not-allowed"
                  style={{ background: GRADIENT }}
                >
                  {submitting ? "Closing..." : "Close job"}
                </button>
              </div>
            </>
          )}

          <div className="text-center">
            <button
              type="button"
              onClick={onSkip}
              disabled={submitting}
              className="text-xs font-semibold text-gray-400 hover:text-gray-600 underline underline-offset-4 transition-colors disabled:opacity-50"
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.35)", backdropFilter: "blur(2px)" }}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-[28px] shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {loading ? (
          <div className="py-24 text-center">
            <div
              className="w-8 h-8 rounded-full border-[3px] border-gray-200 mx-auto animate-spin"
              style={{ borderTopColor: "#F2754A" }}
            />
            <p className="text-gray-400 text-sm mt-4">Loading preview…</p>
          </div>
        ) : job ? (
          <>
            {/* Header */}
            <div className="flex items-start justify-between gap-4 p-6 pb-0">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">{job.title}</h2>
                <div className="flex flex-wrap items-center gap-3 mt-2">
                  {job.location && (
                    <span className="flex items-center gap-1 text-sm text-gray-500">
                      <MapPin className="w-3.5 h-3.5" />
                      {job.location}
                    </span>
                  )}
                  {job.is_remote && (
                    <span className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-600">
                      <Wifi className="w-3 h-3" />
                      Remote
                    </span>
                  )}
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-orange-50 text-[#F2754A] capitalize">
                    {job.job_type.replace(/_/g, " ")}
                  </span>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 capitalize">
                    {job.experience_level}
                  </span>
                  {job.min_experience_years != null &&
                    job.max_experience_years != null && (
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-100 text-gray-600">
                        {job.min_experience_years}–{job.max_experience_years} yrs
                      </span>
                    )}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors flex-shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Posted / expiry dates */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-gray-500">
                {formatDateTime(job.created_at) && (
                  <span className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-[#F2754A]" />
                    Posted on {formatDateTime(job.created_at)}
                  </span>
                )}
                {formatDateTime(job.expires_at) && (
                  <span className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#F2754A]" />
                    {job.status === "expired" ? "Expired on" : "Expires on"}{" "}
                    {formatDateTime(job.expires_at)}
                  </span>
                )}
              </div>

              {/* Salary */}
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                <IndianRupee className="w-4 h-4 text-[#F2754A]" />
                {job.salary_min.toLocaleString()} – {job.salary_max.toLocaleString()}
                <span className="font-normal text-gray-400">/ year</span>
              </div>

              {/* Description */}
              {job.description && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                    Description
                  </p>
                  <p className="text-sm text-gray-600 whitespace-pre-line leading-relaxed">
                    {job.description}
                  </p>
                </div>
              )}

              {/* Tech stack */}
              {job.required_tech_stack?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                    Tech Stack
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {job.required_tech_stack.map((tech) => (
                      <span
                        key={tech}
                        className="text-xs font-semibold px-3 py-1.5 rounded-full bg-[#FAF6F0] text-gray-700 border border-gray-100"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Antyl Score range */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                  Antyl Score Range
                </p>
                <div className="flex items-center gap-2">
                  <span
                    className="text-sm font-bold px-3 py-1.5 rounded-full text-white"
                    style={{ background: GRADIENT }}
                  >
                    {job.min_score} – {job.max_score}
                  </span>
                </div>
              </div>

              {/* Footer actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onEdit(job.id)}
                  className="flex items-center gap-2 text-sm font-semibold px-5 py-2.5 rounded-full text-white"
                  style={{ background: GRADIENT }}
                >
                  <Pencil className="w-4 h-4" />
                  Edit Job
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-sm font-semibold px-5 py-2.5 rounded-full text-gray-500 border border-gray-200 hover:border-gray-300 transition-colors"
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