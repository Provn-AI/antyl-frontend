"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Zap, Save, ArrowLeft } from "lucide-react";
import Link from "next/link";

import DeveloperNavbar from "../../components/DeveloperNavbar";
import {
  getAutoApplyPreferences,
  saveAutoApplyPreferences,
  AutoApplyPreferences,
} from "@/services/developer.service";
import CitySelect from "@/components/citySelect";

const JOB_TYPES = ["full_time", "part_time", "contract", "internship"];

const inputCls = "as-input";

// ── Page styles (shared kit + this page) ──────────────────────────────────────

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

        /* ================= THIS PAGE: auto-apply settings ================= */
        .as { min-height: 100vh; width: 100%; background: var(--gray1); }
        .as-main { width: 100%; padding: 40px 18px 72px; }
        .as-col { width: 100%; max-width: 720px; margin: 0 auto; min-width: 0; }
        .as-center { display: flex; align-items: center; justify-content: center; min-height: calc(100vh - 64px); }
        .as-spin { width: 32px; height: 32px; border-radius: 50%; border: 3px solid var(--gray2); border-top-color: var(--ink); animation: asSpin .7s linear infinite; }
        @keyframes asSpin { to { transform: rotate(360deg); } }
        @media (min-width: 768px) {
          .as { display: flex; }
          .as-main { flex: 1; min-width: 0; padding: 48px 28px 80px; }
          .as-center { flex: 1; min-height: 100vh; }
        }

        /* Header */
        .as-back { display: inline-flex; align-items: center; gap: 6px; height: 38px; margin: 0 0 18px -10px; padding: 0 14px 0 10px; border-radius: 999px;
          font-size: 15px; font-weight: 600; color: var(--gray4); text-decoration: none; transition: background .2s, color .2s; }
        .as-back:hover { background: #fff; color: var(--ink); }
        .as-back svg { flex-shrink: 0; transition: transform .2s var(--ease); }
        .as-back:hover svg { transform: translateX(-2px); }
        .as-head { display: flex; align-items: center; gap: 14px; margin-bottom: 24px; }
        .as-head-ico { width: 52px; height: 52px; border-radius: 17px; display: grid; place-items: center; flex-shrink: 0; background: #FFF0E4; color: var(--coral-d); }
        .as-head h1 { font-size: 30px; font-weight: 700; letter-spacing: -.03em; line-height: 1.15; }
        .as-head p { margin-top: 3px; font-size: 16px; color: var(--gray4); line-height: 1.45; }

        /* Form card */
        .as-card { padding: 8px 28px; animation: asIn .45s .05s var(--ease) backwards; }
        @keyframes asIn { from { opacity: 0; transform: translateY(14px); } }
        .as-field { padding: 24px 0; }
        .as-field + .as-field { border-top: 1px solid var(--gray1); }
        .as-label { display: block; margin-bottom: 10px; font-size: 16px; font-weight: 700; color: var(--ink); }
        .as-label span { font-weight: 400; color: var(--gray4); }
        .as-sublabel { display: block; margin-bottom: 6px; font-size: 14px; font-weight: 600; color: var(--gray4); }
        .as-hint { margin-top: 8px; font-size: 14px; color: var(--gray4); line-height: 1.45; }

        .as-input { display: block; width: 100%; height: 50px; padding: 0 16px; border: 0; border-radius: 16px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-family: var(--font); font-size: 16px; font-weight: 600; color: var(--ink); outline: none; text-overflow: ellipsis; transition: box-shadow .2s; }
        .as-input::placeholder { color: var(--gray4); opacity: .7; font-weight: 400; }
        .as-input:hover { box-shadow: inset 0 0 0 1.5px var(--gray3); }
        .as-input:focus { box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .as-input[type=number] { -moz-appearance: textfield; }
        .as-input[type=number]::-webkit-inner-spin-button, .as-input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        .as-input-rupee { padding-left: 34px; }

        /* Range slider */
        .as-range { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 28px; margin: 4px 0 0; background: transparent; cursor: pointer; }
        .as-range:focus { outline: none; }
        .as-range::-webkit-slider-runnable-track { height: 8px; border-radius: 999px;
          background: linear-gradient(to right, var(--ink) 0, var(--ink) var(--as-pct), var(--gray2) var(--as-pct), var(--gray2) 100%); }
        .as-range::-moz-range-track { height: 8px; border-radius: 999px; background: var(--gray2); }
        .as-range::-moz-range-progress { height: 8px; border-radius: 999px; background: var(--ink); }
        .as-range::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 28px; height: 28px; margin-top: -10px; border-radius: 50%; background: #fff;
          box-shadow: 0 0 0 1px rgba(17,17,26,.08), 0 3px 10px rgba(17,17,26,.22); transition: transform .15s var(--ease); }
        .as-range::-moz-range-thumb { width: 28px; height: 28px; border: 0; border-radius: 50%; background: #fff; box-shadow: 0 0 0 1px rgba(17,17,26,.08), 0 3px 10px rgba(17,17,26,.22); }
        .as-range:active::-webkit-slider-thumb { transform: scale(1.1); }
        .as-range:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 3px var(--coral), 0 3px 10px rgba(17,17,26,.22); }

        /* Chips */
        .as-chips { display: flex; flex-wrap: wrap; gap: 8px; }
        .as-chip { height: 40px; padding: 0 16px; border: 0; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2); color: var(--ink);
          font-family: var(--font); font-size: 15px; font-weight: 600; text-transform: capitalize; cursor: pointer;
          transition: background .2s, color .2s, box-shadow .2s, transform .18s var(--ease); }
        .as-chip:hover { box-shadow: inset 0 0 0 1.5px var(--gray3); }
        .as-chip:active { transform: scale(.96); }
        .as-chip.on { background: var(--ink); color: #fff; box-shadow: none; }

        /* Salary */
        .as-grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        .as-rupee { position: relative; }
        .as-rupee-sign { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); font-size: 16px; font-weight: 600; color: var(--gray4); pointer-events: none; user-select: none; }

        /* Save row */
        .as-actions { display: flex; align-items: center; gap: 14px; padding: 6px 0 26px; }
        .as-save:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; }
        .as-saved { font-size: 15px; font-weight: 700; color: #047857; animation: asPop .3s var(--ease); }
        @keyframes asPop { from { opacity: 0; transform: translateX(-6px); } }

        @media (max-width: 640px) {
          .as-main { padding: 24px 16px 64px; }
          .as-back { margin-bottom: 14px; }
          .as-head { gap: 12px; margin-bottom: 20px; }
          .as-head-ico { width: 46px; height: 46px; border-radius: 15px; }
          .as-head h1 { font-size: 24px; }
          .as-head p { font-size: 15px; }
          .as-card { padding: 4px 16px; border-radius: 20px; }
          .as-field { padding: 20px 0; }
          .as-actions { flex-wrap: wrap; padding: 4px 0 20px; }
          .as-save { width: 100%; }
          .as-saved { width: 100%; text-align: center; }
        }
        @media (max-width: 380px) {
          .as-head h1 { font-size: 22px; }
          .as-grid2 { gap: 10px; }
          .as-chip { padding: 0 14px; font-size: 14.5px; }
        }
`;

export default function AutoApplySettingsPage() {
  const router = useRouter();
  const [prefs, setPrefs] = useState<AutoApplyPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [minScore, setMinScore] = useState(70);
  const [techStack, setTechStack] = useState("");
  const [jobTypes, setJobTypes] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [salaryMin, setSalaryMin] = useState(0);
  const [salaryMax, setSalaryMax] = useState(0);

  useEffect(() => {
    async function load() {
      try {
        const data = await getAutoApplyPreferences();
        setPrefs(data);
        setMinScore(data.min_similarity_score ?? 70);
        setTechStack((data.preferred_tech_stack || []).join(", "));
        setJobTypes(data.job_type || []);
        setLocations(data.preferred_locations || []);
        setSalaryMin(data.salary_min ?? 0);
        setSalaryMax(data.salary_max ?? 0);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const toggleJobType = (type: string) => {
    setJobTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      await saveAutoApplyPreferences({
        min_similarity_score: minScore,
        preferred_tech_stack: techStack
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        job_type: jobTypes,
        preferred_locations: locations,
        salary_min: salaryMin,
        salary_max: salaryMax,
      });
      setSaved(true);
      router.push("/profile");
    } catch (error) {
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="as">
        <style>{PAGE_CSS}</style>
        <DeveloperNavbar />
        <div className="as-center">
          <div className="as-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="as">
      <style>{PAGE_CSS}</style>
      <DeveloperNavbar />

      <div className="as-main">
        <div className="as-col">
          <Link
            href="/profile"
            className="as-back"
          >
            <ArrowLeft size={18} strokeWidth={2.2} />
            Back to profile
          </Link>

          <div className="as-head">
            <div className="as-head-ico">
              <Zap size={22} strokeWidth={2.2} />
            </div>
            <div>
              <h1>Auto-apply preferences</h1>
              <p>
                Up to 10 matching jobs applied for automatically each day
              </p>
            </div>
          </div>

          <div className="an-card as-card">
            <div className="as-field">
              <label className="as-label">
                Minimum match score ({minScore}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={minScore}
                onChange={(e) => setMinScore(Number(e.target.value))}
                className="as-range"
                style={{ "--as-pct": `${minScore}%` } as React.CSSProperties}
              />
              <p className="as-hint">
                Only apply to jobs scoring this or higher
              </p>
            </div>

            <div className="as-field">
              <label className="as-label">
                Preferred tech stack
              </label>
              <input
                value={techStack}
                onChange={(e) => setTechStack(e.target.value)}
                className={inputCls}
                placeholder="Python, React, PostgreSQL"
              />
              <p className="as-hint">Comma-separated</p>
            </div>

            <div className="as-field">
              <label className="as-label">
                Job type
              </label>
              <div className="as-chips">
                {JOB_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => toggleJobType(type)}
                    className={`as-chip ${
                      jobTypes.includes(type)
                        ? "on"
                        : ""
                    }`}
                  >
                    {type.replace("_", " ")}
                  </button>
                ))}
              </div>
              <p className="as-hint">
                Leave all unselected to match any job type
              </p>
            </div>

            <div className="as-field">
              <label className="as-label">
                Preferred locations
              </label>
              <CitySelect
                mode="multi"
                value={locations}
                onChange={(v) => setLocations(v as string[])}
                placeholder="Select cities"
              />
              <p className="as-hint">
                Pick as many as you like. Remote jobs always match regardless of location.
              </p>
            </div>

            <div className="as-field">
              <label className="as-label">
                Salary range{" "}
                <span>Eg: (₹ 15 LPA)</span>
              </label>
              <div className="as-grid2">
                <div>
                  <label className="as-sublabel">
                    Minimum
                  </label>
                  <div className="as-rupee">
                    <span className="as-rupee-sign">
                      ₹
                    </span>
                    <input
                      type="number"
                      value={salaryMin || ""}
                      onChange={(e) => setSalaryMin(Number(e.target.value))}
                      placeholder="0"
                      className={inputCls + " as-input-rupee"}
                    />
                  </div>
                </div>
                <div>
                  <label className="as-sublabel">
                    Maximum
                  </label>
                  <div className="as-rupee">
                    <span className="as-rupee-sign">
                      ₹
                    </span>
                    <input
                      type="number"
                      value={salaryMax || ""}
                      onChange={(e) => setSalaryMax(Number(e.target.value))}
                      placeholder="0"
                      className={inputCls + " as-input-rupee"}
                    />
                  </div>
                </div>
              </div>
              <p className="as-hint">
                Only apply to jobs within this range
              </p>
            </div>

            <div className="as-actions">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="an-btn an-btn-primary as-save"
              >
                <Save size={18} strokeWidth={2.2} />
                {saving ? "Saving…" : "Save preferences"}
              </button>
              {saved && (
                <span className="as-saved">Saved ✓</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}