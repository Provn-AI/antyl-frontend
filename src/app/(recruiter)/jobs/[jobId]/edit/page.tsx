"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  Briefcase,
} from "lucide-react";
import { getJob, updateJob } from "@/services/recruiter-job.service";
import TrustScoreSlider from "@/components/jobs/TrustScoreSlider";
import CitySelect from "@/components/citySelect";
import { normalizeCity } from "@/lib/cities";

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

const inputClass =
  "ej-input";

const textareaClass =
  "ej-input ej-ta";

function mapExperienceLevel(years: number): string {
  if (years <= 1) return "entry";
  if (years <= 4) return "mid";
  if (years <= 8) return "senior";
  return "lead";
}

const preventWheelChange = (e: React.WheelEvent<HTMLInputElement>) => {
  e.currentTarget.blur();
};

type ParamsShape = { jobId: string } | Promise<{ jobId: string }>;

function resolveParams(params: ParamsShape): { jobId: string } {
  const maybePromise = params as Promise<{ jobId: string }>;
  if (maybePromise && typeof maybePromise.then === "function") {
    return React.use(maybePromise);
  }
  return params as { jobId: string };
}

export default function EditJobPage({
  params,
}: {
  params: ParamsShape;
}) {
  const { jobId } = resolveParams(params);
  const router = useRouter();

  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const [minExpInput, setMinExpInput] = useState<string>("0");
  const [maxExpInput, setMaxExpInput] = useState<string>("0");
  const [noticePeriodInput, setNoticePeriodInput] = useState<string>("0");

  const [form, setForm] = useState<JobForm>({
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
  });

  const techTags = form.required_tech_stack
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  useEffect(() => {
    async function loadJob() {
      try {
        const job = await getJob(jobId);
        const minYears = job.min_experience_years ?? 0;
        const maxYears = job.max_experience_years ?? 0;
        const noticeDays = job.max_notice_period_days ?? 0;
        setMinExpInput(String(minYears));
        setMaxExpInput(String(maxYears));
        setNoticePeriodInput(noticeDays ? String(noticeDays) : "");
        setForm({
          title: job.title || "",
          description: job.description || "",
          required_tech_stack: (job.required_tech_stack || []).join(", "),
          experience_level: job.experience_level || "entry",
          min_experience_years: minYears,
          max_experience_years: maxYears,
          salary_min: job.salary_min || 0,
          salary_max: job.salary_max || 0,
          job_type: job.job_type || "full_time",
          // Custom cities are allowed now, so keep whatever the job was saved
          // with and just normalise spelling/case instead of blanking it.
          location: normalizeCity(
            typeof job.location === "string" ? job.location : ""
          ),
          is_remote: job.is_remote || false,
          min_score: job.min_score || 0,
          max_score: job.max_score || 100,
          max_notice_period_days: noticeDays,
        });
      } catch (err) {
        console.error(err);
        setError("We couldn't load this job. Please try again.");
      } finally {
        setLoading(false);
      }
    }
    loadJob();
  }, [jobId]);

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
    const techStack = form.required_tech_stack.trim();
    if (techStack) {
      const hasComma = techStack.includes(",");
      const tokenCount = techStack.split(/\s+/).filter(Boolean).length;
      if (!hasComma && tokenCount > 1)
        return "Please separate each skill with a comma (e.g. React, Node, Python).";
    }
    return "";
  };

  async function handleSubmit() {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    try {
      setSaving(true);
      setError("");
      await updateJob(jobId, {
        ...form,
        required_tech_stack: techTags,
      });
      setSuccess(true);
      setTimeout(() => router.push("/jobs"), 1200);
    } catch (err) {
      console.error(err);
      setError("We couldn't save this job. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="ej">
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

        /* ================= THIS PAGE: edit job ================= */
        /* One font for every bit of this page, even if a global stylesheet sets another */
        .ej, .ej * { font-family: var(--font); }

        .ej { min-height: 100vh; min-height: 100dvh; width: 100%; padding: 40px 24px 72px; background: var(--gray1); }
        .ej-col { width: 100%; max-width: 672px; margin: 0 auto; }

        /* Header */
        .ej-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 22px; animation: ejIn .45s var(--ease) backwards; }
        .ej-title { font-size: 32px; font-weight: 700; letter-spacing: -.035em; line-height: 1.15; }
        .ej-back { height: 42px; padding: 0 18px; border: 0; border-radius: 999px; flex-shrink: 0; background: #fff; box-shadow: var(--sh-0); font-size: 14.5px; font-weight: 700;
          color: var(--ink); white-space: nowrap; cursor: pointer; transition: box-shadow .2s, transform .15s var(--ease); }
        .ej-back:hover { box-shadow: inset 0 0 0 1.5px var(--ink); }
        .ej-back:active { transform: scale(.97); }

        /* Banners */
        .ej-banner { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 16px; padding: 13px 16px; border-radius: 18px; font-size: 15px; font-weight: 600; line-height: 1.45;
          animation: ejDrop .35s var(--ease); }
        .ej-banner svg { flex-shrink: 0; margin-top: 1px; }
        .ej-banner.is-ok { background: #E7F8F0; color: #047857; }
        .ej-banner.is-err { background: #FCEDEA; color: #C2412D; animation: ejDrop .35s var(--ease), ejShake .42s ease .3s; }

        /* Loading */
        .ej-loading { padding: 72px 24px; border-radius: 24px; background: #fff; box-shadow: var(--sh-1); text-align: center; animation: ejIn .45s var(--ease) .05s backwards; }
        .ej-loader { width: 34px; height: 34px; margin: 0 auto; border-radius: 50%; border: 3px solid var(--gray2); border-top-color: var(--ink); animation: ejSpin .8s linear infinite; }
        .ej-loading p { margin-top: 14px; font-size: 15.5px; font-weight: 500; color: var(--gray4); }

        /* Form card */
        .ej-card { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; padding: 28px; animation: ejIn .5s var(--ease) .05s backwards; }
        .ej-card > * { animation: ejIn .45s var(--ease) backwards; }
        .ej-card > :nth-child(1) { animation-delay: .08s; }
        .ej-card > :nth-child(2) { animation-delay: .11s; }
        .ej-card > :nth-child(3) { animation-delay: .14s; }
        .ej-card > :nth-child(4) { animation-delay: .17s; }
        .ej-card > :nth-child(5) { animation-delay: .2s; }
        .ej-card > :nth-child(6) { animation-delay: .23s; }
        .ej-card > :nth-child(n+7) { animation-delay: .26s; }
        .ej-label { display: block; margin-bottom: 9px; font-size: 15.5px; font-weight: 700; color: var(--ink); }
        .ej-hint { margin-top: 8px; padding: 0 2px; font-size: 14px; color: var(--gray4); line-height: 1.45; }
        .ej-err { margin-top: 7px; padding: 0 2px; font-size: 14px; font-weight: 600; color: #C2412D; animation: ejFade .25s ease; }

        /* Inputs */
        .ej-input { display: block; width: 100%; height: 52px; padding: 0 16px; border: 0; border-radius: 16px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-size: 16px; font-weight: 500; color: var(--ink); outline: none; text-overflow: ellipsis; -webkit-appearance: none; appearance: none; transition: box-shadow .2s; }
        .ej-input::placeholder { color: var(--gray4); opacity: .7; font-weight: 400; }
        .ej-input:hover { box-shadow: inset 0 0 0 1.5px var(--gray3); }
        .ej-input:focus { box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .ej-input[type=number] { -moz-appearance: textfield; }
        .ej-input[type=number]::-webkit-inner-spin-button, .ej-input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        select.ej-input { padding-right: 42px; cursor: pointer;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236B6560' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
          background-repeat: no-repeat; background-position: right 16px center; }
        textarea.ej-ta { height: auto; min-height: 150px; padding: 14px 16px; line-height: 1.55; resize: none; }
        .ej-grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        .ej-grid-comp { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 12px; }
        .ej-span2 { grid-column: 1 / -1; }

        .ej-tags { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
        .ej-tag { display: inline-flex; align-items: center; height: 32px; padding: 0 13px; border-radius: 999px; background: var(--gray1); font-size: 14px; font-weight: 600; color: var(--ink);
          animation: ejPop .3s cubic-bezier(.34, 1.56, .64, 1); }
        .ej-maps { display: inline-flex; align-items: center; height: 28px; margin-top: 10px; padding: 0 11px; border-radius: 999px; background: var(--gray1); font-size: 13.5px; font-weight: 700;
          color: var(--ink); text-transform: capitalize; }

        /* Remote switch */
        .ej-switch { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 58px; padding: 0 16px 0 18px; border: 0; border-radius: 18px;
          background: var(--gray1); text-align: left; cursor: pointer; transition: background .2s; }
        .ej-switch:hover { background: #F1EDE6; }
        .ej-switch-label { font-size: 15.5px; font-weight: 700; color: var(--ink); }
        .ej-track { width: 50px; height: 30px; padding: 3px; border-radius: 999px; flex-shrink: 0; background: #D6CFC7; transition: background .25s var(--ease); }
        .ej-track.on { background: var(--ink); }
        .ej-knob { width: 24px; height: 24px; border-radius: 50%; background: #fff; box-shadow: 0 2px 6px rgba(17,17,26,.25); transition: transform .3s cubic-bezier(.34, 1.56, .64, 1); }
        .ej-track.on .ej-knob { transform: translateX(20px); }

        .ej-save-row { padding-top: 4px; }
        .ej-save { width: 100%; }
        .ej-save:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; transform: none; }

        @keyframes ejIn { from { opacity: 0; transform: translateY(12px); } }
        @keyframes ejFade { from { opacity: 0; } }
        @keyframes ejDrop { from { opacity: 0; transform: translateY(-8px); } }
        @keyframes ejPop { from { opacity: 0; transform: scale(.6); } }
        @keyframes ejSpin { to { transform: rotate(360deg); } }
        @keyframes ejShake { 0%, 100% { transform: none; } 20% { transform: translateX(-6px); } 40% { transform: translateX(6px); } 60% { transform: translateX(-4px); } 80% { transform: translateX(3px); } }

        @media (max-width: 640px) {
          .ej { padding: calc(24px + env(safe-area-inset-top)) 16px calc(40px + env(safe-area-inset-bottom)); }
          .ej-head { margin-bottom: 18px; }
          .ej-title { font-size: 28px; }
          .ej-back { height: 40px; padding: 0 16px; }
          .ej-loading { padding: 56px 20px; border-radius: 22px; }
          .ej-card { gap: 22px; padding: 20px 16px 22px; border-radius: 22px; }
        }
        @media (max-width: 380px) {
          .ej-title { font-size: 25px; }
          .ej-back { padding: 0 14px; font-size: 14px; }
          .ej-grid-comp { grid-template-columns: minmax(0, 1fr); }
        }
      `}</style>
      <div className="ej-col">

        {/* Header */}
        <div className="ej-head">
          <h1 className="ej-title">Edit Job</h1>
          <button
            type="button"
            onClick={() => router.push("/dashboard/jobs")}
            className="ej-back"
          >
            Back to jobs
          </button>
        </div>

        {success && (
          <div className="ej-banner is-ok">
            <CheckCircle2 size={18} strokeWidth={2.4} />
            <span>Job updated successfully. Redirecting...</span>
          </div>
        )}

        {error && (
          <div className="ej-banner is-err">
            <AlertCircle size={18} strokeWidth={2.4} />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="ej-loading">
            <div className="ej-loader" />
            <p>Loading job details...</p>
          </div>
        ) : (
          <div className="an-card ej-card">

            {/* Title */}
            <div>
              <label className="ej-label">
                Job Title
              </label>
              <input
                className={inputClass}
                placeholder="e.g. Senior Backend Engineer"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>

            {/* Description */}
            <div>
              <label className="ej-label">
                Description
              </label>
              <textarea
                className={textareaClass}
                placeholder="Describe the role, responsibilities, and what you're looking for..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            {/* Tech Stack */}
            <div>
              <label className="ej-label">
                Required Tech Stack
              </label>
              <input
                className={inputClass}
                placeholder="React, Node, Python"
                value={form.required_tech_stack}
                onChange={(e) => setForm({ ...form, required_tech_stack: e.target.value })}
              />
              <p className="ej-hint">
                Separate each skill with a comma.
              </p>
              {techTags.length > 0 && (
                <div className="ej-tags">
                  {techTags.map((tech) => (
                    <span
                      key={tech}
                      className="ej-tag"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Experience range */}
            <div>
              <label className="ej-label">
                Experience Range (years)
              </label>
              <div className="ej-grid2">
                <div>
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
                        setMinExpInput(String(form.min_experience_years));
                      }
                    }}
                  />
                </div>
                <div>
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
                        setMaxExpInput(String(form.max_experience_years));
                      }
                    }}
                  />
                </div>
              </div>
              {(minExpInput !== "" || maxExpInput !== "") && (
                <p className="ej-maps">
                  Maps to: {form.experience_level} level
                </p>
              )}
              {form.max_experience_years > 0 &&
                form.min_experience_years > form.max_experience_years && (
                  <p className="ej-err">
                    Max experience must be greater than min experience.
                  </p>
                )}
            </div>

            {/* Notice period — how quickly a candidate must be able to join. */}
            <div>
              <label className="ej-label">
                Max Notice Period (days)
              </label>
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
              <p className="ej-hint">
                How soon a candidate needs to be able to join. Leave blank if flexible.
              </p>
            </div>

            {/* Job Type + Salary */}
            <div className="ej-grid-comp">
              <div className="ej-span2">
                <label className="ej-label">
                  Job Type
                </label>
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
                <label className="ej-label">
                  Min Salary (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  className={inputClass}
                  placeholder="e.g. 800000"
                  value={form.salary_min || ""}
                  onChange={(e) => setForm({ ...form, salary_min: Number(e.target.value) })}
                  onWheel={preventWheelChange}
                />
              </div>

              <div>
                <label className="ej-label">
                  Max Salary (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  className={inputClass}
                  placeholder="e.g. 1500000"
                  value={form.salary_max || ""}
                  onChange={(e) => setForm({ ...form, salary_max: Number(e.target.value) })}
                  onWheel={preventWheelChange}
                />
                {form.salary_max > 0 && form.salary_min > form.salary_max && (
                  <p className="ej-err">
                    Max salary must be greater than min salary.
                  </p>
                )}
              </div>
            </div>

            {/* Location — same CitySelect as the create-job page. Custom
                cities are normalised (trimmed, title-cased) before being
                stored so spelling variants of the same city stay consistent. */}
            <div>
              <label className="ej-label">
                Location
              </label>
              <CitySelect
                mode="single"
                value={form.location}
                onChange={(v) => setForm({ ...form, location: v as string })}
                placeholder="Select a city"
                disabled={form.is_remote}
              />
            </div>

            {/* Remote toggle */}
            <button
              type="button"
              onClick={() => setForm({ ...form, is_remote: !form.is_remote })}
              className="ej-switch"
            >
              <span className="ej-switch-label">
                Remote Position
              </span>
              <div
                className={`ej-track${
                  form.is_remote ? " on" : ""
                }`}
              >
                <div
                  className="ej-knob"
                />
              </div>
            </button>

            {/* Antyl Score */}
            <div>
              <label className="ej-label">
                Antyl Score Range
              </label>
              <TrustScoreSlider
                minScore={form.min_score}
                maxScore={form.max_score}
                onMinChange={(value) => setForm({ ...form, min_score: value })}
                onMaxChange={(value) => setForm({ ...form, max_score: value })}
              />
            </div>

            {/* Save button */}
            <div className="ej-save-row">
              <button
                type="button"
                onClick={handleSubmit}
                disabled={saving}
                className="an-btn an-btn-primary ej-save"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}