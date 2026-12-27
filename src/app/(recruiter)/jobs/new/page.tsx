"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Eye,
  FileText,
  IndianRupee,
  MapPin,
  Briefcase,
  Plus,
  Sparkles,
  Target,
  X,
  Zap,
} from "lucide-react";
import { createJob, autofillJob } from "@/services/recruiter-job.service";
import { getBalance } from "@/services/billing.service";
import TrustScoreSlider from "@/components/jobs/TrustScoreSlider";
import { normalizeCity } from "@/lib/cities";
import CitySelect from "@/components/citySelect";
import OnboardingTour from "@/components/OnboardingTour";
import { jobFormTourSteps, JOB_FORM_TOUR_KEY } from "@/lib/tourSteps";
import {
  findCatalogSkill,
  getSkillSuggestions,
  normalizeSkillList,
} from "@/lib/skills";

interface JobForm {
  title: string;
  description: string;
  required_tech_stack: string;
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
  max_notice_period_days: number;
}

const DRAFT_KEY = "antyl_new_job_draft";

const RUPEES_PER_LPA = 100000;

function lpaToRupees(lpa: number): number {
  if (Number.isNaN(lpa)) return 0;
  return Math.round(lpa * RUPEES_PER_LPA);
}

function rupeesToLpaString(rupees: number): string {
  if (!rupees) return "";
  const lpa = rupees / RUPEES_PER_LPA;
  return String(Number(lpa.toFixed(2)));
}

const EMPTY_FORM: JobForm = {
  title: "",
  description: "",
  required_tech_stack: "",
  experience_level: "entry",
  min_experience_years: 0,
  max_experience_years: 0,
  salary_min: 0,
  salary_max: 0,
  job_type: "full_time",
  location: "",
  is_remote: false,
  min_score: 0,
  max_score: 100,
  max_notice_period_days: 0,
};

const inputClass =
  "nj-input";

// The description field is a bordered box that also holds the checklist row,
// so the border/focus styles live on the wrapper and the textarea itself is bare.
const descriptionBoxClass =
  "nj-desc";

const descriptionTextareaClass =
  "nj-desc-ta";

const summaryTextareaClass =
  "nj-input nj-ta";

function mapExperienceLevel(years: number): string {
  if (years <= 1) return "entry";
  if (years <= 4) return "mid";
  if (years <= 8) return "senior";
  return "lead";
}

function toTechStackString(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "string") return value;
  return "";
}

// Splits the comma-separated tech stack string into trimmed, non-empty tokens.
function splitTechStack(value: string): string[] {
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

type SkillOption = { label: string; value: string; custom?: boolean };

const preventWheelChange = (e: React.WheelEvent<HTMLInputElement>) => {
  e.currentTarget.blur();
};

// ─── Description checklist (Location / Job Title / Experience / Industry / Salary) ───
// Shows which key details have been covered, either typed into the description
// or already filled in elsewhere on the form. Purely a visual hint; nothing here
// is sent to the backend.

type DetectedFields = {
  location: boolean;
  title: boolean;
  experience: boolean;
  industry: boolean;
  salary: boolean;
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const KNOWN_CITIES = [
  "bangalore", "bengaluru", "mumbai", "delhi", "new delhi", "gurgaon",
  "gurugram", "noida", "pune", "hyderabad", "chennai", "kolkata",
  "ahmedabad", "jaipur", "kochi", "coimbatore", "indore", "chandigarh",
  "remote", "hybrid", "work from home",
];

const TITLE_KEYWORDS = [
  "engineer", "developer", "designer", "manager", "analyst", "scientist",
  "architect", "lead", "intern", "consultant", "administrator", "devops",
  "sre", "tester", "qa", "recruiter", "specialist", "officer", "executive",
  "director", "programmer", "researcher", "strategist", "writer", "marketer",
];

const INDUSTRIES = [
  "fintech", "saas", "healthcare", "healthtech", "edtech", "ecommerce",
  "e-commerce", "banking", "insurance", "logistics", "gaming", "telecom",
  "retail", "manufacturing", "automotive", "media", "cybersecurity",
  "startup", "travel", "real estate", "proptech", "agritech", "crypto",
  "blockchain", "pharma", "energy", "consulting",
];

const CITY_RE = new RegExp(
  `\\b(?:${KNOWN_CITIES.map(escapeRe).join("|")})\\b`,
  "i"
);
const TITLE_RE = new RegExp(`\\b(?:${TITLE_KEYWORDS.join("|")})s?\\b`, "i");
const INDUSTRY_RE = new RegExp(
  `\\b(?:${INDUSTRIES.map(escapeRe).join("|")})\\b`,
  "i"
);
const EXPERIENCE_RE =
  /\b\d+(?:\.\d+)?\s*(?:\+|-|–|to)?\s*(?:\d+(?:\.\d+)?)?\s*(?:years?|yrs?|yoe)\b|\b(?:fresher|freshers|entry[- ]level)\b/i;
const SALARY_RE =
  /(?:₹|\brs\.?|\binr)\s*\d|\d+(?:\.\d+)?\s*(?:lpa|lakhs?|lacs?|ctc|cr|crores?|k)\b|\b(?:salary|ctc|budget|compensation|package)\b/i;

function detectJobFields(form: JobForm): DetectedFields {
  const text = form.description || "";
  return {
    location:
      !!form.location.trim() || form.is_remote || CITY_RE.test(text),
    title: !!form.title.trim() || TITLE_RE.test(text),
    experience:
      form.min_experience_years > 0 ||
      form.max_experience_years > 0 ||
      EXPERIENCE_RE.test(text),
    industry: INDUSTRY_RE.test(text),
    salary:
      form.salary_min > 0 || form.salary_max > 0 || SALARY_RE.test(text),
  };
}

const CHECKLIST: { key: keyof DetectedFields; label: string }[] = [
  { key: "location", label: "Location" },
  { key: "title", label: "Job Title" },
  { key: "experience", label: "Years of Experience" },
  { key: "industry", label: "Industry" },
  { key: "salary", label: "Salary" },
];

function DetectionChecklist({ detected }: { detected: DetectedFields }) {
  return (
    <ul
      aria-label="Details covered in this job"
      className="nj-chks"
    >
      {CHECKLIST.map(({ key, label }) => {
        const done = detected[key];
        return (
          <li
            key={key}
            className={`nj-chk${
              done ? " is-done" : ""
            }`}
          >
            {done ? (
              <CheckCircle2 size={16} strokeWidth={2.4} aria-hidden />
            ) : (
              <span
                aria-hidden
                className="nj-chk-dot"
              />
            )}
            {label}
            <span className="nj-sr">{done ? " covered" : " not covered yet"}</span>
          </li>
        );
      })}
    </ul>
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
    <div className="an-card nj-sec">
      <div className="nj-sec-head">
        <div className="nj-sec-ico">
          <Icon size={19} strokeWidth={2.2} />
        </div>
        <div className="nj-sec-txt">
          <h2 className="nj-sec-title">{title}</h2>
          {subtitle && <p className="nj-sec-sub">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="nj-label">{children}</label>;
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="nj-hint">{children}</p>;
}

function FieldError({ children }: { children: React.ReactNode }) {
  return <p className="nj-err">{children}</p>;
}

function PreviewModal({
  form,
  techTags,
  onClose,
}: {
  form: JobForm;
  techTags: string[];
  onClose: () => void;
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
      className="nj-modal"
      onClick={onClose}
    >
      <div
        className="nj-sheet nj-pv"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="nj-pv-head">
          <div className="nj-pv-head-l">
            <div className="nj-pv-ico">
              <Briefcase size={22} strokeWidth={2.2} />
            </div>
            <div className="nj-pv-head-txt">
              <h2 className="nj-pv-title">
                {form.title || "Untitled role"}
              </h2>
              <div className="nj-pv-tags">
                {(form.location || form.is_remote) && (
                  <span className="nj-pv-loc">
                    <MapPin size={16} strokeWidth={2.2} />
                    {form.is_remote ? "Remote" : form.location}
                  </span>
                )}
                {form.is_remote && (
                  <span className="nj-tag is-blue">
                    Remote
                  </span>
                )}
                <span className="nj-tag nj-cap">
                  {form.job_type.replace(/_/g, " ")}
                </span>
                <span className="nj-tag nj-cap">
                  {form.experience_level}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="nj-x"
          >
            <X size={18} strokeWidth={2.4} />
          </button>
        </div>

        <div className="nj-pv-body">
          <div className="nj-pv-salary">
            <div className="nj-pv-rs">
              <IndianRupee size={18} strokeWidth={2.4} />
            </div>
            <span className="nj-num">
              {rupeesToLpaString(form.salary_min) || "0"} –{" "}
              {rupeesToLpaString(form.salary_max) || "0"} LPA
            </span>
            <span className="nj-pv-per">/ year</span>
          </div>

          {form.description && (
            <div>
              <p className="nj-pv-lbl">
                Description
              </p>
              <p className="nj-pv-desc">
                {form.description}
              </p>
            </div>
          )}

          {techTags.length > 0 && (
            <div>
              <p className="nj-pv-lbl">
                Tech Stack
              </p>
              <div className="nj-pv-tech">
                {techTags.map((tech) => (
                  <span
                    key={tech}
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="nj-pv-lbl">
              Antyl Score Range
            </p>
            <span className="nj-pv-score">
              {form.min_score} – {form.max_score}
            </span>
          </div>

          {(form.min_experience_years > 0 || form.max_experience_years > 0) && (
            <div className="nj-pv-row">
              <Briefcase size={17} strokeWidth={2.2} />
              {form.min_experience_years}–{form.max_experience_years} years ·{" "}
              <span className="nj-cap">{form.experience_level} level</span>
            </div>
          )}

          {form.max_notice_period_days > 0 && (
            <div className="nj-pv-row">
              <Clock3 size={17} strokeWidth={2.2} />
              Needs to join within {form.max_notice_period_days} day
              {form.max_notice_period_days !== 1 ? "s" : ""}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="nj-pv-close"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────

export default function NewJobPage() {
  const router = useRouter();

  const [saving, setSaving] = useState(false);
  const [autofilling, setAutofilling] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const [balance, setBalance] = useState<number | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(true);

  const [showAutofillModal, setShowAutofillModal] = useState(false);
  const [autofillSummary, setAutofillSummary] = useState("");
  const [autofillSummaryError, setAutofillSummaryError] = useState("");

  const [tourActive, setTourActive] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return !localStorage.getItem(JOB_FORM_TOUR_KEY);
  });

  useEffect(() => {
    async function loadBalance() {
      try {
        const bal = await getBalance();
        setBalance(bal);
      } catch (err) {
        console.error(err);
      } finally {
        setBalanceLoading(false);
      }
    }
    loadBalance();
  }, []);

  const outOfCredits = balance !== null && balance <= 0;

  const [form, setForm] = useState<JobForm>(() => {
    if (typeof window === "undefined") return EMPTY_FORM;
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (!saved) return EMPTY_FORM;
      const parsed = JSON.parse(saved).form ?? EMPTY_FORM;
      return {
        ...EMPTY_FORM,
        ...parsed,
        required_tech_stack: toTechStackString(parsed.required_tech_stack),
        location: normalizeCity(
          typeof parsed.location === "string" ? parsed.location : ""
        ),
      };
    } catch {
      return EMPTY_FORM;
    }
  });

  // Raw strings backing the min/max experience inputs so they can be
  // temporarily empty while typing, same pattern as the salary inputs below.
  const [minExpInput, setMinExpInput] = useState<string>(() =>
    form.min_experience_years ? String(form.min_experience_years) : ""
  );
  const [maxExpInput, setMaxExpInput] = useState<string>(() =>
    form.max_experience_years ? String(form.max_experience_years) : ""
  );

  const [noticePeriodInput, setNoticePeriodInput] = useState<string>(() =>
    form.max_notice_period_days ? String(form.max_notice_period_days) : ""
  );

  const [salaryMinInput, setSalaryMinInput] = useState<string>(() =>
    rupeesToLpaString(form.salary_min)
  );
  const [salaryMaxInput, setSalaryMaxInput] = useState<string>(() =>
    rupeesToLpaString(form.salary_max)
  );

  // Autocomplete state for the Required Tech Stack input.
  const [techDropdownOpen, setTechDropdownOpen] = useState(false);
  const [techActiveIndex, setTechActiveIndex] = useState(0);
  const techBoxRef = useRef<HTMLDivElement>(null);

  const hasDraft = JSON.stringify(form) !== JSON.stringify(EMPTY_FORM);

  // Which of Location / Job Title / Experience / Industry / Salary are covered.
  const detected = useMemo(() => detectJobFields(form), [form]);

  useEffect(() => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ form }));
  }, [form]);

  // Close the skill suggestions when clicking outside the input box.
  useEffect(() => {
    if (!techDropdownOpen) return;
    const onDown = (e: MouseEvent) => {
      if (techBoxRef.current && !techBoxRef.current.contains(e.target as Node)) {
        setTechDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [techDropdownOpen]);

  // Tags shown under the input / in the preview use the correct spelling
  // (e.g. "python, react" → Python, React) and have duplicates removed.
  const techTags = normalizeSkillList(
    splitTechStack(toTechStackString(form.required_tech_stack))
  );

  // The token currently being typed is whatever follows the last comma.
  const techValue = form.required_tech_stack;
  const lastCommaIdx = techValue.lastIndexOf(",");
  const committedTech = splitTechStack(techValue.slice(0, lastCommaIdx + 1));
  const currentTechToken = techValue.slice(lastCommaIdx + 1).trim();

  const techOptions: SkillOption[] = useMemo(() => {
    if (!currentTechToken) return [];

    const options: SkillOption[] = getSkillSuggestions(currentTechToken, committedTech).map(
      (s) => ({ label: s, value: s })
    );

    const alreadyAdded = committedTech.some(
      (t) => t.toLowerCase() === currentTechToken.toLowerCase()
    );
    const isKnownExact = !!findCatalogSkill(currentTechToken);
    if (!alreadyAdded && !isKnownExact) {
      options.push({ label: currentTechToken, value: currentTechToken, custom: true });
    }
    return options;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [techValue]);

  // Replace the token being typed with the chosen skill and start a new one.
  function pickTechSkill(skill: string) {
    const list = normalizeSkillList([...committedTech, skill]);
    setForm((prev) => ({ ...prev, required_tech_stack: list.join(", ") + ", " }));
    setTechActiveIndex(0);
    setTechDropdownOpen(false);
  }

  function handleTechChange(raw: string) {
    // When the user types a comma, tidy up what they've entered so far
    // ("python," → "Python, "). Skip this while deleting so backspace works.
    const isTyping = raw.length > form.required_tech_stack.length;
    let next = raw;
    if (isTyping && raw.trimEnd().endsWith(",")) {
      const list = normalizeSkillList(splitTechStack(raw));
      next = list.length ? list.join(", ") + ", " : "";
    }
    setForm((prev) => ({ ...prev, required_tech_stack: next }));
    setTechActiveIndex(0);
    setTechDropdownOpen(true);
  }

  function handleTechBlur() {
    // Leaving the field: fix spelling for everything typed and drop the trailing comma.
    const list = normalizeSkillList(splitTechStack(form.required_tech_stack));
    const cleaned = list.join(", ");
    if (cleaned !== form.required_tech_stack) {
      setForm((prev) => ({ ...prev, required_tech_stack: cleaned }));
    }
  }

  function handleTechKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const hasOptions = techDropdownOpen && techOptions.length > 0;

    if (e.key === "ArrowDown") {
      if (techOptions.length === 0) return;
      e.preventDefault();
      setTechDropdownOpen(true);
      setTechActiveIndex((i) => (i + 1) % techOptions.length);
    } else if (e.key === "ArrowUp") {
      if (techOptions.length === 0) return;
      e.preventDefault();
      setTechDropdownOpen(true);
      setTechActiveIndex((i) => (i - 1 + techOptions.length) % techOptions.length);
    } else if (e.key === "Enter") {
      if (hasOptions) {
        e.preventDefault();
        const picked = techOptions[Math.min(techActiveIndex, techOptions.length - 1)];
        pickTechSkill(picked.value);
      }
    } else if (e.key === "Tab") {
      // Tab accepts the highlighted known suggestion without leaving the field.
      if (hasOptions) {
        const picked = techOptions[Math.min(techActiveIndex, techOptions.length - 1)];
        if (picked && !picked.custom) {
          e.preventDefault();
          pickTechSkill(picked.value);
        }
      }
    } else if (e.key === "Escape") {
      if (techDropdownOpen) {
        e.preventDefault();
        setTechDropdownOpen(false);
      }
    }
  }

  function discardDraft() {
    localStorage.removeItem(DRAFT_KEY);
    setForm(EMPTY_FORM);
    setMinExpInput("");
    setMaxExpInput("");
    setNoticePeriodInput("");
    setSalaryMinInput("");
    setSalaryMaxInput("");
    setTechDropdownOpen(false);
    setTechActiveIndex(0);
  }

  const validate = () => {
    if (!form.title.trim()) return "Job title is required.";
    if (!form.description.trim()) return "Job description is required.";
    if (!form.location.trim() && !form.is_remote)
      return "Add a location, or mark this as remote.";
    if (form.salary_max && form.salary_min > form.salary_max)
      return "Minimum salary can't be greater than maximum salary.";
    if (
      form.max_experience_years &&
      form.min_experience_years > form.max_experience_years
    )
      return "Minimum experience can't be greater than maximum experience.";

    const techStack = toTechStackString(form.required_tech_stack).trim();
    if (techStack) {
      const hasComma = techStack.includes(",");
      const tokenCount = techStack.split(/\s+/).filter(Boolean).length;
      // Multi-word skills like "Machine Learning" or "Tailwind CSS" are fine
      // on their own; only complain when it looks like several skills with no commas.
      if (!hasComma && tokenCount > 1 && !findCatalogSkill(techStack)) {
        return "Please separate each skill with a comma (e.g. React, Node, Python).";
      }
    }

    return "";
  };

  // AI may return "City, State" — keep only the city and clean it up.
  function normalizeAutofillLocation(raw: string): string {
    if (!raw) return "";
    return normalizeCity(raw.split(",")[0]);
  }

  function openAutofillModal() {
    if (!form.title.trim()) {
      setError("Enter a job title first so AI knows what to fill.");
      return;
    }
    setError("");
    setAutofillSummaryError("");
    setShowAutofillModal(true);
  }

  function closeAutofillModal() {
    setShowAutofillModal(false);
    setAutofillSummaryError("");
  }

  async function handleAutofill() {
    const summary = autofillSummary.trim();
    if (!summary) {
      setAutofillSummaryError(
        "Add a quick 3-4 line summary so the AI has something to go on."
      );
      return;
    }

    try {
      setAutofilling(true);
      setError("");
      setShowAutofillModal(false);

      const result = await autofillJob(form.title, summary);

      // The AI only returns a single experience_years figure, not a
      // range — use it as a starting point for both min and max; the
      // recruiter can widen it manually afterwards.
      const years = result.experience_years ?? 0;
      setMinExpInput(years ? String(years) : "");
      setMaxExpInput(years ? String(years) : "");

      // Run AI output through the same spelling normalisation as manual entry.
      const techStackStr = normalizeSkillList(
        splitTechStack(toTechStackString(result.required_tech_stack))
      ).join(", ");
      setSalaryMinInput(rupeesToLpaString(result.salary_min));
      setSalaryMaxInput(rupeesToLpaString(result.salary_max));
      setForm((prev) => ({
        ...prev,
        description: result.description,
        required_tech_stack: techStackStr,
        experience_level: result.experience_level,
        min_experience_years: years,
        max_experience_years: years,
        salary_min: result.salary_min,
        salary_max: result.salary_max,
        job_type: result.job_type,
        location: normalizeAutofillLocation(result.location),
        is_remote: result.is_remote,
      }));
      setAutofillSummary("");
    } catch {
      setError("Auto-fill failed. You can fill in the details manually.");
    } finally {
      setAutofilling(false);
    }
  }

  async function handleSubmit() {
    if (outOfCredits) {
      setError("You're out of job posting credits. Buy more to continue.");
      return;
    }

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setSaving(true);
      setError("");

      await createJob({
        ...form,
        required_tech_stack: techTags,
      });

      localStorage.removeItem(DRAFT_KEY);
      setSuccess(true);
      setTimeout(() => router.push("/jobs"), 1200);
    } catch (err) {
      console.error(err);
      const message = err instanceof Error ? err.message : "";
      if (message.toLowerCase().includes("credit")) {
        setError(message);
        setBalance(0);
      } else {
        setError("We couldn't create this job. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="nj">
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

        /* ================= THIS PAGE: create job ================= */
        /* One font for every bit of this page, even if a global stylesheet sets another */
        .nj, .nj * { font-family: var(--font); }

        .nj { min-height: 100vh; min-height: 100dvh; width: 100%; padding: 40px 24px 72px; background: var(--gray1); }
        .nj-col { width: 100%; max-width: 768px; margin: 0 auto; }
        .nj-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }

        /* Header */
        .nj-head { display: flex; align-items: center; justify-content: space-between; gap: 14px 20px; margin-bottom: 20px; animation: njIn .45s var(--ease) backwards; }
        .nj-head-txt { min-width: 0; }
        .nj-title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .nj-title { font-size: 32px; font-weight: 700; letter-spacing: -.035em; line-height: 1.15; }
        .nj-draft { display: inline-flex; align-items: center; height: 26px; padding: 0 10px; border-radius: 999px; background: #E7F8F0; color: #047857; font-size: 12.5px; font-weight: 800;
          animation: njPop .4s cubic-bezier(.34, 1.56, .64, 1); }
        .nj-sub { max-width: 520px; margin-top: 6px; font-size: 16px; color: var(--gray4); line-height: 1.5; }
        .nj-head-acts { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
        .nj-discard { height: 42px; padding: 0 18px; border: 0; border-radius: 999px; background: #fff; box-shadow: var(--sh-0); font-size: 14.5px; font-weight: 700; color: var(--ink);
          white-space: nowrap; cursor: pointer; transition: background .2s, color .2s, box-shadow .2s, transform .15s var(--ease); animation: njFade .3s ease; }
        .nj-discard:hover { background: #FCEDEA; color: #C2412D; box-shadow: none; }
        .nj-discard:active { transform: scale(.97); }

        /* Credits */
        .nj-credits { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; padding: 14px 14px 14px 16px; border-radius: 22px; background: #fff;
          box-shadow: var(--sh-1); transition: background .3s, box-shadow .3s; animation: njIn .45s var(--ease) .05s backwards; }
        .nj-credits.is-out { background: #FCEDEA; box-shadow: inset 0 0 0 1px #F6D5CE; }
        .nj-credits-l { display: flex; align-items: center; gap: 12px; min-width: 0; }
        .nj-credits-ico { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; flex-shrink: 0; background: #FFF0E4; color: var(--coral-d); transition: background .3s, color .3s; }
        .nj-credits.is-out .nj-credits-ico { background: #F9DAD3; color: #C2412D; }
        .nj-credits-txt { font-size: 15.5px; font-weight: 600; color: #4A4540; line-height: 1.4; }
        .nj-credits-num { display: inline-block; font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; animation: njPop .45s cubic-bezier(.34, 1.56, .64, 1); }
        .nj-credits-out { font-weight: 700; color: #C2412D; }
        .nj-buy { height: 40px; padding: 0 16px; border: 0; border-radius: 999px; background: var(--ink); color: #fff; font-size: 14.5px; font-weight: 700; white-space: nowrap; flex-shrink: 0;
          cursor: pointer; transition: background .2s, transform .15s var(--ease); animation: njFade .3s ease; }
        .nj-buy:hover { background: #333; }
        .nj-buy:active { transform: scale(.97); }

        /* Banners */
        .nj-banner { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 16px; padding: 13px 16px; border-radius: 18px; font-size: 15px; font-weight: 600; line-height: 1.45;
          animation: njDrop .35s var(--ease); }
        .nj-banner svg { flex-shrink: 0; margin-top: 1px; }
        .nj-banner.is-ok { background: #E7F8F0; color: #047857; }
        .nj-banner.is-err { background: #FCEDEA; color: #C2412D; animation: njDrop .35s var(--ease), njShake .42s ease .3s; }

        /* Section cards */
        .nj-stack { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
        .nj-stack > * { animation: njIn .5s var(--ease) backwards; }
        .nj-stack > :nth-child(1) { animation-delay: .08s; }
        .nj-stack > :nth-child(2) { animation-delay: .12s; }
        .nj-stack > :nth-child(3) { animation-delay: .16s; }
        .nj-stack > :nth-child(4) { animation-delay: .2s; }
        .nj-stack > :nth-child(5) { animation-delay: .24s; }
        .nj-sec { min-width: 0; padding: 26px 28px 28px; }
        .nj-sec-head { display: flex; align-items: center; gap: 12px; margin-bottom: 22px; }
        .nj-sec-ico { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--ink); }
        .nj-sec-txt { min-width: 0; }
        .nj-sec-title { font-size: 19px; font-weight: 700; letter-spacing: -.02em; line-height: 1.25; }
        .nj-sec-sub { margin-top: 2px; font-size: 14.5px; color: var(--gray4); line-height: 1.4; }
        .nj-fields { display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; }
        .nj-label { display: block; margin-bottom: 9px; font-size: 15.5px; font-weight: 700; color: var(--ink); }
        .nj-label-row { display: flex; align-items: center; justify-content: space-between; gap: 8px 10px; margin-bottom: 9px; }
        .nj-label-row .nj-label { margin-bottom: 0; }
        .nj-req { margin-left: 3px; color: var(--coral-d); }
        .nj-hint { margin-top: 8px; padding: 0 2px; font-size: 14px; color: var(--gray4); line-height: 1.45; }
        .nj-err { margin-top: 7px; padding: 0 2px; font-size: 14px; font-weight: 600; color: #C2412D; animation: njFade .25s ease; }

        /* Inputs */
        .nj-input { display: block; width: 100%; height: 52px; padding: 0 16px; border: 0; border-radius: 16px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-size: 16px; font-weight: 500; color: var(--ink); outline: none; text-overflow: ellipsis; -webkit-appearance: none; appearance: none; transition: box-shadow .2s, background .2s; }
        .nj-input::placeholder { color: var(--gray4); opacity: .7; font-weight: 400; }
        .nj-input:hover { box-shadow: inset 0 0 0 1.5px var(--gray3); }
        .nj-input:focus { box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .nj-input[type=number] { -moz-appearance: textfield; }
        .nj-input[type=number]::-webkit-inner-spin-button, .nj-input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        select.nj-input { padding-right: 42px; cursor: pointer;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236B6560' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
          background-repeat: no-repeat; background-position: right 16px center; }
        textarea.nj-ta { height: auto; min-height: 124px; padding: 14px 16px; line-height: 1.55; resize: none; }
        .nj-grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        .nj-grid-comp { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 12px; }
        .nj-span2 { grid-column: 1 / -1; }

        /* Auto-fill button */
        .nj-ai { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 13px; border: 0; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--ink);
          font-size: 13.5px; font-weight: 700; color: var(--ink); white-space: nowrap; flex-shrink: 0; cursor: pointer;
          transition: background .2s, color .2s, box-shadow .2s, transform .15s var(--ease); }
        .nj-ai svg { flex-shrink: 0; color: var(--coral-d); transition: transform .4s cubic-bezier(.34, 1.56, .64, 1), color .2s; }
        .nj-ai:hover:not(:disabled) { background: var(--ink); color: #fff; }
        .nj-ai:hover:not(:disabled) svg { color: var(--amber); transform: rotate(15deg) scale(1.15); }
        .nj-ai:active:not(:disabled) { transform: scale(.96); }
        .nj-ai:disabled { box-shadow: inset 0 0 0 1.5px var(--gray2); color: var(--gray4); cursor: not-allowed; }
        .nj-ai:disabled svg { color: var(--gray3); }
        .nj-ai-spin { width: 13px; height: 13px; border-radius: 50%; border: 2px solid var(--gray2); border-top-color: var(--ink); animation: njSpin .8s linear infinite; }

        /* Description box + checklist */
        .nj-desc { position: relative; overflow: hidden; border-radius: 18px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2); transition: box-shadow .2s; }
        .nj-desc:hover { box-shadow: inset 0 0 0 1.5px var(--gray3); }
        .nj-desc:focus-within { box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .nj-desc.is-filling::after { content: ''; position: absolute; inset: 0; pointer-events: none;
          background: linear-gradient(100deg, transparent 20%, rgba(255,179,71,.16) 45%, rgba(255,107,77,.12) 55%, transparent 80%); background-size: 220% 100%; animation: njShim 1.4s linear infinite; }
        .nj-desc-ta { display: block; width: 100%; min-height: 150px; padding: 14px 16px 8px; border: 0; background: transparent; font-size: 16px; color: var(--ink); line-height: 1.55;
          outline: none; resize: none; }
        .nj-desc-ta::placeholder { color: var(--gray4); opacity: .7; }
        .nj-chks { display: flex; flex-wrap: wrap; gap: 6px; padding: 6px 12px 12px; list-style: none; }
        .nj-chk { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 11px 0 8px; border-radius: 999px; background: var(--gray1); font-size: 13.5px; font-weight: 600;
          color: var(--gray4); white-space: nowrap; transition: background .25s, color .25s; }
        .nj-chk svg { flex-shrink: 0; animation: njBounce .45s cubic-bezier(.34, 1.56, .64, 1); }
        .nj-chk.is-done { background: #E7F8F0; color: #047857; }
        .nj-chk-dot { width: 16px; height: 16px; border-radius: 50%; border: 1.5px dashed var(--gray3); flex-shrink: 0; }

        /* Tech stack autocomplete */
        .nj-combo { position: relative; }
        .nj-drop { position: absolute; left: 0; right: 0; top: calc(100% + 8px); z-index: 20; max-height: 264px; overflow-y: auto; padding: 6px; border-radius: 18px; background: #fff;
          box-shadow: var(--sh-2), 0 0 0 1px rgba(17,17,26,.05); list-style: none; animation: njDrop .2s var(--ease); }
        .nj-opt { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 42px; padding: 0 12px; border-radius: 12px; font-size: 15px; cursor: pointer;
          transition: background .15s; }
        .nj-opt.on { background: var(--gray1); }
        .nj-opt-label { min-width: 0; font-weight: 600; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .nj-opt.on .nj-opt-label { font-weight: 700; }
        .nj-opt-custom { display: flex; align-items: center; gap: 8px; min-width: 0; color: var(--gray4); }
        .nj-opt-custom svg { flex-shrink: 0; color: var(--coral-d); }
        .nj-trunc { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .nj-opt-strong { font-weight: 700; color: var(--ink); }
        .nj-kbd { display: inline-flex; align-items: center; flex-shrink: 0; height: 22px; padding: 0 7px; border-radius: 6px; background: #fff; box-shadow: inset 0 0 0 1px var(--gray2), 0 1px 0 var(--gray2);
          font-size: 11.5px; font-weight: 700; color: var(--gray4); }
        .nj-tags { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
        .nj-tag-chip { display: inline-flex; align-items: center; height: 32px; padding: 0 13px; border-radius: 999px; background: var(--gray1); font-size: 14px; font-weight: 600; color: var(--ink);
          animation: njPop .3s cubic-bezier(.34, 1.56, .64, 1); }

        .nj-maps { display: inline-flex; align-items: center; height: 28px; margin-top: 10px; padding: 0 11px; border-radius: 999px; background: var(--gray1); font-size: 13.5px; font-weight: 700;
          color: var(--ink); text-transform: capitalize; animation: njPop .3s cubic-bezier(.34, 1.56, .64, 1); }

        /* Remote switch */
        .nj-switch { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 58px; padding: 0 16px 0 18px; border: 0; border-radius: 18px;
          background: var(--gray1); text-align: left; cursor: pointer; transition: background .2s; }
        .nj-switch:hover { background: #F1EDE6; }
        .nj-switch-label { font-size: 15.5px; font-weight: 700; color: var(--ink); }
        .nj-track { width: 50px; height: 30px; padding: 3px; border-radius: 999px; flex-shrink: 0; background: #D6CFC7; transition: background .25s var(--ease); }
        .nj-track.on { background: var(--ink); }
        .nj-knob { width: 24px; height: 24px; border-radius: 50%; background: #fff; box-shadow: 0 2px 6px rgba(17,17,26,.25); transition: transform .3s cubic-bezier(.34, 1.56, .64, 1); }
        .nj-track.on .nj-knob { transform: translateX(20px); }

        /* Actions */
        .nj-actions { padding: 16px; }
        .nj-actions-row { display: flex; gap: 10px; }
        .nj-preview-btn { flex: 1; min-width: 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 52px; border: 0; border-radius: 999px; background: var(--gray1);
          font-size: 16px; font-weight: 700; color: var(--ink); cursor: pointer; transition: background .2s, transform .15s var(--ease); }
        .nj-preview-btn svg { flex-shrink: 0; }
        .nj-preview-btn:hover { background: var(--gray2); }
        .nj-preview-btn:active { transform: scale(.97); }
        .nj-submit { flex: 1; min-width: 0; }
        .nj-submit:disabled, .nj-gen:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; transform: none; }

        /* Pop-ups: centred on laptop, bottom sheet on phones */
        .nj-modal { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(17,17,26,.42);
          -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: njFade .2s ease; }
        .nj-sheet { position: relative; width: 100%; max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px); overflow-y: auto; overscroll-behavior: contain;
          border-radius: 30px; background: #fff; box-shadow: var(--sh-2); animation: njPopIn .34s var(--ease); }
        .nj-x { width: 36px; height: 36px; border: 0; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--ink); cursor: pointer;
          transition: background .2s, transform .15s var(--ease); }
        .nj-x:hover { background: var(--gray2); }
        .nj-x:active { transform: scale(.9); }

        /* Auto-fill pop-up */
        .nj-af { max-width: 512px; }
        .nj-af-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 24px 20px 0 24px; }
        .nj-af-head-l { display: flex; align-items: flex-start; gap: 12px; min-width: 0; }
        .nj-af-ico { width: 46px; height: 46px; border-radius: 16px; display: grid; place-items: center; flex-shrink: 0; background: var(--grad); color: #fff;
          box-shadow: 0 8px 18px -8px rgba(229,84,47,.6); animation: njPop .5s cubic-bezier(.34, 1.56, .64, 1) .08s backwards; }
        .nj-af-ico svg { animation: njTwinkle 2.6s ease-in-out .6s infinite; }
        .nj-af-title { font-size: 20px; font-weight: 700; letter-spacing: -.02em; line-height: 1.25; }
        .nj-af-sub { margin-top: 4px; font-size: 15px; color: var(--gray4); line-height: 1.5; }
        .nj-af-role { font-weight: 700; color: var(--ink); }
        .nj-af-body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 20px 24px 22px; }
        .nj-af-body .nj-err { margin-top: -4px; }
        .nj-af-acts { display: flex; gap: 10px; padding-top: 4px; }
        .nj-cancel { flex: 1; min-width: 0; height: 52px; border: 0; border-radius: 999px; background: var(--gray1); font-size: 15.5px; font-weight: 700; color: var(--ink); cursor: pointer;
          transition: background .2s, transform .15s var(--ease); }
        .nj-cancel:hover { background: var(--gray2); }
        .nj-cancel:active { transform: scale(.97); }
        .nj-gen { flex: 1; min-width: 0; }

        /* Preview pop-up */
        .nj-pv { max-width: 672px; max-height: 90vh; }
        .nj-pv-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 26px 20px 0 26px; }
        .nj-pv-head-l { display: flex; align-items: flex-start; gap: 14px; min-width: 0; }
        .nj-pv-ico { width: 48px; height: 48px; border-radius: 16px; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--ink);
          animation: njPop .5s cubic-bezier(.34, 1.56, .64, 1) .06s backwards; }
        .nj-pv-head-txt { min-width: 0; }
        .nj-pv-title { font-size: 26px; font-weight: 700; letter-spacing: -.03em; line-height: 1.2; overflow-wrap: anywhere; }
        .nj-pv-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 10px; }
        .nj-pv-loc { display: inline-flex; align-items: center; gap: 5px; margin-right: 4px; font-size: 15px; font-weight: 600; color: var(--gray4); }
        .nj-pv-loc svg { flex-shrink: 0; }
        .nj-tag { display: inline-flex; align-items: center; height: 30px; padding: 0 12px; border-radius: 999px; background: var(--gray1); font-size: 13.5px; font-weight: 700; color: #4A4540; white-space: nowrap; }
        .nj-tag.is-blue { background: #EAF2FF; color: #2563EB; }
        .nj-cap { text-transform: capitalize; }
        .nj-pv-body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; padding: 22px 26px 26px; }
        .nj-pv-body > * { animation: njIn .4s var(--ease) backwards; }
        .nj-pv-body > :nth-child(2) { animation-delay: .04s; }
        .nj-pv-body > :nth-child(3) { animation-delay: .08s; }
        .nj-pv-body > :nth-child(4) { animation-delay: .12s; }
        .nj-pv-body > :nth-child(n+5) { animation-delay: .16s; }
        .nj-pv-salary { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; font-size: 20px; font-weight: 800; letter-spacing: -.02em; }
        .nj-pv-rs { width: 40px; height: 40px; border-radius: 13px; display: grid; place-items: center; flex-shrink: 0; background: #E7F8F0; color: #047857; }
        .nj-num { font-variant-numeric: tabular-nums; }
        .nj-pv-per { font-size: 15px; font-weight: 500; letter-spacing: 0; color: var(--gray4); }
        .nj-pv-lbl { margin-bottom: 10px; font-size: 12.5px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: var(--gray4); }
        .nj-pv-desc { font-size: 15.5px; color: #4A4540; line-height: 1.65; white-space: pre-line; overflow-wrap: anywhere; }
        .nj-pv-tech { display: flex; flex-wrap: wrap; gap: 8px; }
        .nj-pv-tech span { display: inline-flex; align-items: center; height: 34px; padding: 0 13px; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-size: 14px; font-weight: 600; }
        .nj-pv-score { display: inline-flex; align-items: center; height: 38px; padding: 0 16px; border-radius: 999px; background: #FFF6EE; box-shadow: inset 0 0 0 1px #FDE3CC;
          font-size: 16px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .nj-pv-row { display: flex; align-items: center; gap: 10px; font-size: 15.5px; font-weight: 500; color: #4A4540; }
        .nj-pv-row svg { flex-shrink: 0; color: var(--gray4); }
        .nj-pv-close { justify-self: start; height: 48px; padding: 0 26px; border: 0; border-radius: 999px; background: var(--gray1); font-size: 15px; font-weight: 700; color: var(--ink); cursor: pointer;
          transition: background .2s, transform .15s var(--ease); }
        .nj-pv-close:hover { background: var(--gray2); }
        .nj-pv-close:active { transform: scale(.97); }

        @keyframes njIn { from { opacity: 0; transform: translateY(12px); } }
        @keyframes njFade { from { opacity: 0; } }
        @keyframes njDrop { from { opacity: 0; transform: translateY(-8px); } }
        @keyframes njPop { from { opacity: 0; transform: scale(.6); } }
        @keyframes njBounce { 0% { transform: scale(.6); } 60% { transform: scale(1.2); } 100% { transform: scale(1); } }
        @keyframes njPopIn { from { opacity: 0; transform: translateY(16px) scale(.97); } }
        @keyframes njSheet { from { transform: translateY(100%); } }
        @keyframes njSpin { to { transform: rotate(360deg); } }
        @keyframes njShake { 0%, 100% { transform: none; } 20% { transform: translateX(-6px); } 40% { transform: translateX(6px); } 60% { transform: translateX(-4px); } 80% { transform: translateX(3px); } }
        @keyframes njShim { from { background-position: 120% 0; } to { background-position: -120% 0; } }
        @keyframes njTwinkle { 0%, 70%, 100% { transform: none; } 80% { transform: rotate(-14deg) scale(1.18); } 90% { transform: rotate(8deg) scale(1.05); } }

        @media (max-width: 640px) {
          .nj { padding: calc(24px + env(safe-area-inset-top)) 16px calc(40px + env(safe-area-inset-bottom)); }
          .nj-head { flex-direction: column; align-items: stretch; margin-bottom: 16px; }
          .nj-head-acts:empty { display: none; }
          .nj-title { font-size: 28px; }
          .nj-sub { font-size: 15.5px; }
          .nj-credits { padding: 12px 12px 12px 14px; border-radius: 20px; }
          .nj-credits-txt { font-size: 15px; }
          .nj-sec { padding: 20px 16px 22px; border-radius: 22px; }
          .nj-sec-head { margin-bottom: 18px; }
          .nj-sec-ico { width: 40px; height: 40px; border-radius: 13px; }
          .nj-sec-title { font-size: 18px; }
          .nj-sec-sub { font-size: 14px; }
          .nj-fields { gap: 20px; }
          .nj-actions { padding: 14px; border-radius: 22px; }
          .nj-actions-row { flex-direction: column-reverse; }
          .nj-actions-row > * { flex: none; width: 100%; }
          .nj-modal { align-items: flex-end; padding: 0; }
          .nj-sheet { max-height: calc(100dvh - 16px - env(safe-area-inset-top)); border-radius: 28px 28px 0 0; animation: njSheet .38s var(--ease); }
          .nj-af-head, .nj-pv-head { padding: 22px 16px 0 20px; }
          .nj-af-body { padding: 18px 20px calc(18px + env(safe-area-inset-bottom)); }
          .nj-pv-body { gap: 20px; padding: 18px 20px calc(20px + env(safe-area-inset-bottom)); }
          .nj-pv-title { font-size: 22px; }
          .nj-pv-salary { font-size: 18px; }
          .nj-pv-close { justify-self: stretch; }
        }
        @media (max-width: 380px) {
          .nj-title { font-size: 25px; }
          .nj-label-row { flex-wrap: wrap; }
          .nj-grid-comp { grid-template-columns: minmax(0, 1fr); }
          .nj-credits { flex-wrap: wrap; }
          .nj-credits-l { flex: 1 1 200px; }
          .nj-buy { width: 100%; }
          .nj-chks { padding: 6px 10px 10px; }
          .nj-chk { padding: 0 10px 0 7px; font-size: 13px; }
          .nj-pv-ico { display: none; }
        }
      `}</style>
      <div className="nj-col">
        {/* Header */}
        <div className="nj-head">
          <div className="nj-head-txt">
            <div className="nj-title-row">
              <h1 className="nj-title">
                Create Job
              </h1>
              {hasDraft && (
                <span className="nj-draft">
                  Draft saved
                </span>
              )}
            </div>
            <p className="nj-sub">
              Describe the role and set who you want to reach. Each posting uses one credit.
            </p>
          </div>

          <div className="nj-head-acts">
            {hasDraft && (
              <button
                type="button"
                onClick={discardDraft}
                className="nj-discard"
              >
                Discard draft
              </button>
            )}
            {/* <button
              type="button"
              onClick={() => router.push("/jobs")}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-600 shadow-sm transition hover:border-gray-300 hover:text-gray-900"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to jobs
            </button> */}
          </div>
        </div>

        {/* Credits */}
        <div
          className={`nj-credits${
            outOfCredits
              ? " is-out"
              : ""
          }`}
        >
          <div className="nj-credits-l">
            <div className="nj-credits-ico">
              <Zap size={19} strokeWidth={2.3} />
            </div>
            <p className="nj-credits-txt">
              {balanceLoading ? (
                "Checking your credits…"
              ) : outOfCredits ? (
                <span className="nj-credits-out">You are out of job posting credits.</span>
              ) : (
                <>
                  <span className="nj-credits-num">{balance}</span> job posting credit
                  {balance !== 1 ? "s" : ""} remaining
                </>
              )}
            </p>
          </div>
          {(outOfCredits || (balance !== null && balance <= 2)) && (
            <button
              type="button"
              onClick={() => router.push("/billing")}
              className="nj-buy"
            >
              Buy credits
            </button>
          )}
        </div>

        {/* Banners */}
        {success && (
          <div className="nj-banner is-ok">
            <CheckCircle2 size={18} strokeWidth={2.4} />
            <span>Job created successfully. Redirecting...</span>
          </div>
        )}

        {error && (
          <div className="nj-banner is-err">
            <AlertCircle size={18} strokeWidth={2.4} />
            <span>{error}</span>
          </div>
        )}

        <div className="nj-stack">
          {/* ── Role basics ── */}
          <SectionCard
            title="Role basics"
            subtitle="Start with a title, then let AI help with the rest"
            icon={FileText}
          >
            <div className="nj-fields">
              <div data-tour="job-title">
                <div className="nj-label-row">
                  <label className="nj-label">
                    Job Title<span className="nj-req">*</span>
                  </label>
                  <button
                    type="button"
                    data-tour="job-autofill"
                    onClick={openAutofillModal}
                    disabled={autofilling || !form.title.trim()}
                    className="nj-ai"
                  >
                    {autofilling ? (
                      <>
                        <span className="nj-ai-spin" />
                        Filling…
                      </>
                    ) : (
                      <>
                        <Sparkles size={15} strokeWidth={2.3} />
                        Auto-fill with AI
                      </>
                    )}
                  </button>
                </div>
                <input
                  className={inputClass}
                  placeholder="e.g. Senior Backend Engineer"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
                {!autofilling && !form.title.trim() && (
                  <Hint>Type a title above, then click Auto-fill to generate details.</Hint>
                )}
              </div>

              <div>
                <Label>Description</Label>

                {/* Bordered box: textarea on top, live checklist underneath */}
                <div className={`${descriptionBoxClass}${autofilling ? " is-filling" : ""}`}>
                  <textarea
                    className={descriptionTextareaClass}
                    placeholder="Describe the role, responsibilities, and what you're looking for..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                  <DetectionChecklist detected={detected} />
                </div>
                <Hint>
                  Mention the location, role, years of experience, industry and salary. Each one
                  is ticked off as you cover it.
                </Hint>
              </div>

              <div data-tour="job-tech-stack">
                <Label>Required Tech Stack</Label>

                {/* Input + autocomplete dropdown */}
                <div ref={techBoxRef} className="nj-combo">
                  <input
                    className={inputClass}
                    placeholder="React, Node, Python"
                    value={form.required_tech_stack}
                    onChange={(e) => handleTechChange(e.target.value)}
                    onFocus={() => {
                      if (currentTechToken) setTechDropdownOpen(true);
                    }}
                    onBlur={handleTechBlur}
                    onKeyDown={handleTechKeyDown}
                    autoComplete="off"
                    role="combobox"
                    aria-expanded={techDropdownOpen && techOptions.length > 0}
                    aria-controls="tech-stack-suggestions"
                    aria-autocomplete="list"
                  />

                  {techDropdownOpen && techOptions.length > 0 && (
                    <ul
                      id="tech-stack-suggestions"
                      role="listbox"
                      className="nj-drop"
                    >
                      {techOptions.map((opt, i) => {
                        const active = i === techActiveIndex;
                        return (
                          <li
                            key={`${opt.custom ? "custom" : "skill"}-${opt.value}`}
                            role="option"
                            aria-selected={active}
                            // onMouseDown (not onClick) so the input doesn't blur first
                            onMouseDown={(e) => {
                              e.preventDefault();
                              pickTechSkill(opt.value);
                            }}
                            onMouseEnter={() => setTechActiveIndex(i)}
                            className={`nj-opt${
                              active ? " on" : ""
                            }`}
                          >
                            {opt.custom ? (
                              <span className="nj-opt-custom">
                                <Plus size={15} strokeWidth={2.5} />
                                <span className="nj-trunc">
                                  Use{" "}
                                  <span className="nj-opt-strong">
                                    &ldquo;{opt.label}&rdquo;
                                  </span>{" "}
                                  as typed
                                </span>
                              </span>
                            ) : (
                              <span
                                className="nj-opt-label"
                              >
                                {opt.label}
                              </span>
                            )}
                            {active && !opt.custom && (
                              <span className="nj-kbd">
                                Enter
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <Hint>
                  Start typing and pick from the suggestions for correct spelling. Separate each
                  skill with a comma.
                </Hint>
                {techTags.length > 0 && (
                  <div className="nj-tags">
                    {techTags.map((tech) => (
                      <span
                        key={tech}
                        className="nj-tag-chip"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </SectionCard>

          {/* ── Requirements ── */}
          <SectionCard
            title="Requirements"
            subtitle="Experience and how soon someone needs to join"
            icon={Clock3}
          >
            <div className="nj-fields">
              {/* Experience range — stored as min_experience_years and
                  max_experience_years so the backend/preview can show a
                  real "X–Y years" range instead of a single number. */}
              <div data-tour="job-experience">
                <Label>Experience Range (years)</Label>
                <div className="nj-grid2">
                  <input
                    type="number"
                    min={0}
                    className={inputClass}
                    placeholder="Min e.g. 3"
                    value={minExpInput}
                    onWheel={preventWheelChange}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setMinExpInput(raw);
                      if (raw === "") return;
                      const min = Number(raw);
                      if (!Number.isNaN(min)) {
                        setForm((prev) => ({
                          ...prev,
                          min_experience_years: min,
                          experience_level: mapExperienceLevel(
                            prev.max_experience_years || min
                          ),
                        }));
                      }
                    }}
                    onBlur={() => {
                      if (minExpInput === "") {
                        setMinExpInput(
                          form.min_experience_years
                            ? String(form.min_experience_years)
                            : ""
                        );
                      }
                    }}
                  />
                  <input
                    type="number"
                    min={0}
                    className={inputClass}
                    placeholder="Max e.g. 5"
                    value={maxExpInput}
                    onWheel={preventWheelChange}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setMaxExpInput(raw);
                      if (raw === "") return;
                      const max = Number(raw);
                      if (!Number.isNaN(max)) {
                        setForm((prev) => ({
                          ...prev,
                          max_experience_years: max,
                          experience_level: mapExperienceLevel(
                            max || prev.min_experience_years
                          ),
                        }));
                      }
                    }}
                    onBlur={() => {
                      if (maxExpInput === "") {
                        setMaxExpInput(
                          form.max_experience_years
                            ? String(form.max_experience_years)
                            : ""
                        );
                      }
                    }}
                  />
                </div>
                {(minExpInput !== "" || maxExpInput !== "") && (
                  <p className="nj-maps">
                    Maps to: {form.experience_level} level
                  </p>
                )}
                {form.max_experience_years > 0 &&
                  form.min_experience_years > form.max_experience_years && (
                    <FieldError>Max experience must be greater than min experience.</FieldError>
                  )}
              </div>

              {/* Notice period — how quickly a candidate must be able to join.
                  Feeds the notice_period match score on the backend; candidates
                  needing longer than this score proportionally lower instead of
                  being hard-excluded. */}
              <div data-tour="job-notice-period">
                <Label>Max Notice Period (days)</Label>
                <input
                  type="number"
                  min={0}
                  className={inputClass}
                  placeholder="e.g. 7"
                  value={noticePeriodInput}
                  onWheel={preventWheelChange}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setNoticePeriodInput(raw);
                    if (raw === "") {
                      setForm((prev) => ({ ...prev, max_notice_period_days: 0 }));
                      return;
                    }
                    const days = Number(raw);
                    if (!Number.isNaN(days)) {
                      setForm((prev) => ({ ...prev, max_notice_period_days: days }));
                    }
                  }}
                  onBlur={() => {
                    if (noticePeriodInput === "") {
                      setNoticePeriodInput(
                        form.max_notice_period_days
                          ? String(form.max_notice_period_days)
                          : ""
                      );
                    }
                  }}
                />
                <Hint>
                  How soon a candidate needs to be able to join. Leave blank if flexible.
                </Hint>
              </div>
            </div>
          </SectionCard>

          {/* ── Compensation & location ── */}
          <SectionCard
            title="Compensation & location"
            subtitle="Job type, salary range and where the role is based"
            icon={IndianRupee}
          >
            <div className="nj-fields">
              <div className="nj-grid-comp">
                <div className="nj-span2">
                  <Label>Job Type</Label>
                  <select
                    className={inputClass}
                    value={form.job_type}
                    onChange={(e) => setForm({ ...form, job_type: e.target.value })}
                  >
                    <option value="full_time">Full Time</option>
                    <option value="part_time">Part Time</option>
                    <option value="contract">Contract</option>
                    <option value="internship">Internship</option>
                  </select>
                </div>

                <div>
                  <Label>Min Salary (LPA)</Label>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    className={inputClass}
                    placeholder="e.g. 8"
                    value={salaryMinInput}
                    onWheel={preventWheelChange}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setSalaryMinInput(raw);
                      setForm((prev) => ({
                        ...prev,
                        salary_min: raw === "" ? 0 : lpaToRupees(Number(raw)),
                      }));
                    }}
                  />
                </div>

                <div>
                  <Label>Max Salary (LPA)</Label>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    className={inputClass}
                    placeholder="e.g. 15"
                    value={salaryMaxInput}
                    onWheel={preventWheelChange}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setSalaryMaxInput(raw);
                      setForm((prev) => ({
                        ...prev,
                        salary_max: raw === "" ? 0 : lpaToRupees(Number(raw)),
                      }));
                    }}
                  />
                  {form.salary_max > 0 && form.salary_min > form.salary_max && (
                    <FieldError>Max salary must be greater than min salary.</FieldError>
                  )}
                </div>
              </div>

              <div data-tour="job-location">
                <Label>Location</Label>
                <CitySelect
                  mode="single"
                  value={form.location}
                  onChange={(v) => setForm({ ...form, location: v as string })}
                  placeholder="Select a city"
                  disabled={form.is_remote}
                />
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={form.is_remote}
                onClick={() => setForm({ ...form, is_remote: !form.is_remote })}
                className="nj-switch"
              >
                <span className="nj-switch-label">Remote Position</span>
                <div
                  className={`nj-track${
                    form.is_remote ? " on" : ""
                  }`}
                >
                  <div
                    className="nj-knob"
                  />
                </div>
              </button>
            </div>
          </SectionCard>

          {/* ── Antyl score ── */}
          <SectionCard
            title="Antyl Score Range"
            subtitle="Only match developers whose verified score falls in this range"
            icon={Target}
          >
            <div data-tour="job-score-slider">
              <TrustScoreSlider
                minScore={form.min_score}
                maxScore={form.max_score}
                onMinChange={(value) => setForm({ ...form, min_score: value })}
                onMaxChange={(value) => setForm({ ...form, max_score: value })}
              />
            </div>
          </SectionCard>

          {/* ── Actions ── */}
          <div className="an-card nj-actions">
            <div className="nj-actions-row">
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                className="nj-preview-btn"
              >
                <Eye size={18} strokeWidth={2.3} />
                Preview
              </button>

              <button
                type="button"
                data-tour="job-submit"
                onClick={handleSubmit}
                disabled={saving || outOfCredits}
                title={outOfCredits ? "Buy more credits to post a job" : undefined}
                className="an-btn an-btn-primary nj-submit"
              >
                {saving ? "Creating..." : outOfCredits ? "Out of credits" : "Create Job"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Autofill modal */}
      {showAutofillModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="nj-modal"
          onClick={closeAutofillModal}
        >
          <div
            className="nj-sheet nj-af"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="nj-af-head">
              <div className="nj-af-head-l">
                <div className="nj-af-ico">
                  <Sparkles size={22} strokeWidth={2.2} />
                </div>
                <div>
                  <h2 className="nj-af-title">Tell us a bit more</h2>
                  <p className="nj-af-sub">
                    Give a quick 3-4 line summary of the role for{" "}
                    <span className="nj-af-role">
                      {form.title || "this role"}
                    </span>
                    , and AI will fill in the rest.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeAutofillModal}
                aria-label="Close"
                className="nj-x"
              >
                <X size={18} strokeWidth={2.4} />
              </button>
            </div>

            <div className="nj-af-body">
              <textarea
                autoFocus
                className={summaryTextareaClass}
                placeholder={
                  "e.g. Backend-heavy role on our payments team, mostly Node and Postgres. Needs someone comfortable owning services end-to-end. Hybrid, 3 days in office. Ideally 3-5 years experience."
                }
                value={autofillSummary}
                onChange={(e) => {
                  setAutofillSummary(e.target.value);
                  if (autofillSummaryError) setAutofillSummaryError("");
                }}
              />
              {autofillSummaryError && <FieldError>{autofillSummaryError}</FieldError>}

              <div className="nj-af-acts">
                <button
                  type="button"
                  onClick={closeAutofillModal}
                  className="nj-cancel"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAutofill}
                  disabled={autofilling}
                  className="an-btn an-btn-primary nj-gen"
                >
                  {autofilling ? "Filling…" : "Generate"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Preview modal */}
      {showPreview && (
        <PreviewModal
          form={form}
          techTags={techTags}
          onClose={() => setShowPreview(false)}
        />
      )}

      <OnboardingTour
        steps={jobFormTourSteps}
        storageKey={JOB_FORM_TOUR_KEY}
        active={tourActive}
        onFinish={() => setTourActive(false)}
      />
    </div>
  );
}