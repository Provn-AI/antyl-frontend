"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { X, Zap } from "lucide-react";

import OnboardingStepper from "@/components/developer/OnboardingStepper";
import {
  getAutoApplyPreferences,
  saveAutoApplyPreferences,
  toggleAutoApply,
} from "@/services/autoapply.service";

const JOB_TYPE_OPTIONS = [
  "Full-time",
  "Part-time",
  "Contract",
  "Internship",
  "Freelance",
  "Remote",
  "Hybrid",
  "On-site",
];

// Curated list of common tech stack skills for autosuggest.
// Feel free to extend/trim this — it's just a static array, no backend involved.
const TECH_STACK_SUGGESTIONS = [
  // Languages
  "JavaScript", "TypeScript", "Python", "Java", "Go", "Rust", "C++", "C#",
  "C", "Ruby", "PHP", "Swift", "Kotlin", "Dart", "Scala", "Elixir", "R",
  // Frontend
  "React", "Next.js", "Vue.js", "Nuxt.js", "Angular", "Svelte", "SvelteKit",
  "Redux", "Tailwind CSS", "HTML", "CSS", "SASS", "Remix", "Astro",
  // Backend
  "Node.js", "Express.js", "FastAPI", "Django", "Flask", "Spring Boot",
  "NestJS", "Ruby on Rails", "Laravel", "GraphQL", "REST APIs", ".NET",
  // Mobile
  "React Native", "Flutter", "SwiftUI", "Android SDK",
  // Databases
  "PostgreSQL", "MySQL", "MongoDB", "Redis", "Supabase", "Firebase",
  "SQLite", "DynamoDB", "Elasticsearch", "SQL",
  // DevOps / Cloud
  "AWS", "GCP", "Azure", "Docker", "Kubernetes", "Terraform", "CI/CD",
  "GitHub Actions", "Nginx", "Linux", "Render", "Vercel",
  // Data / AI
  "Machine Learning", "TensorFlow", "PyTorch", "Pandas", "NumPy",
  "LLMs", "LangChain", "Data Engineering",
  // Other
  "Git", "GraphQL", "WebSockets", "Microservices", "System Design",
  "Testing", "Jest", "Cypress", "Solidity", "Web3",
];

// ─── Tag input ────────────────────────────────────────────────────────────────

interface TagInputProps {
  label: string;
  hint?: string;
  placeholder: string;
  tags: string[];
  onChange: (tags: string[]) => void;
  suggestions?: string[];
}

function TagInput({
  label,
  hint,
  placeholder,
  tags,
  onChange,
  suggestions,
}: TagInputProps) {
  const [draft, setDraft] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const filteredSuggestions = (suggestions ?? []).filter(
    (s) =>
      s.toLowerCase().includes(draft.trim().toLowerCase()) &&
      !tags.includes(s) &&
      draft.trim().length > 0
  );

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const addTag = (raw: string) => {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const next = [...tags];
    for (const p of parts) {
      if (!next.includes(p)) next.push(p);
    }
    onChange(next);
    setDraft("");
    setShowSuggestions(false);
  };

  const removeTag = (tag: string) =>
    onChange(tags.filter((t) => t !== tag));

  return (
    <div ref={wrapperRef} className="op-tag-wrap">
      <label className="op-label">
        {label}
      </label>
      {hint && <p className="op-hint">{hint}</p>}

      <div className="op-tagbox">
        {tags.map((tag) => (
          <span
            key={tag}
            className="op-tag"
          >
            {tag}
            <button
              type="button"
              onClick={() => removeTag(tag)}
              className="op-tag-x"
              aria-label={`Remove ${tag}`}
            >
              <X size={13} strokeWidth={2.6} />
            </button>
          </span>
        ))}

        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setShowSuggestions(true);
            setHighlightedIndex(0);
          }}
          onFocus={() => {
            if (draft.trim()) setShowSuggestions(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              if (showSuggestions && filteredSuggestions.length) {
                setHighlightedIndex((i) =>
                  Math.min(i + 1, filteredSuggestions.length - 1)
                );
              }
              return;
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              if (showSuggestions && filteredSuggestions.length) {
                setHighlightedIndex((i) => Math.max(i - 1, 0));
              }
              return;
            }
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              if (
                showSuggestions &&
                filteredSuggestions.length > 0 &&
                filteredSuggestions[highlightedIndex]
              ) {
                addTag(filteredSuggestions[highlightedIndex]);
              } else if (draft.trim()) {
                addTag(draft);
              }
              return;
            }
            if (e.key === "Escape") {
              setShowSuggestions(false);
              return;
            }
            if (e.key === "Backspace" && !draft && tags.length) {
              onChange(tags.slice(0, -1));
            }
          }}
          onBlur={() => {
            // Slight delay so a click on a suggestion registers before we close/add.
            setTimeout(() => {
              if (draft.trim()) addTag(draft);
            }, 100);
          }}
          placeholder={tags.length === 0 ? placeholder : ""}
          className="op-tag-input"
        />
      </div>

      {showSuggestions && filteredSuggestions.length > 0 && (
        <div className="op-sugg">
          {filteredSuggestions.slice(0, 8).map((s, i) => (
            <button
              key={s}
              type="button"
              onMouseDown={(e) => {
                // onMouseDown fires before input's onBlur, so the click registers.
                e.preventDefault();
                addTag(s);
              }}
              onMouseEnter={() => setHighlightedIndex(i)}
              className={`op-sugg-item ${
                i === highlightedIndex
                  ? "on"
                  : ""
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PreferencesPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [isEnabled, setIsEnabled] = useState(false);
  const [techStack, setTechStack] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [jobTypes, setJobTypes] = useState<string[]>([]);
  const [salaryMin, setSalaryMin] = useState(0);
  const [salaryMax, setSalaryMax] = useState(0);
  const [threshold, setThreshold] = useState(70);

  useEffect(() => {
    const load = async () => {
      try {
        const prefs = await getAutoApplyPreferences();
        setThreshold(prefs.min_similarity_score);
        setSalaryMin(prefs.salary_min);
        setSalaryMax(prefs.salary_max);
        setTechStack(prefs.preferred_tech_stack);
        setLocations(prefs.preferred_locations);
        setJobTypes(prefs.job_type);
      } catch (error) {
        console.error(error);
      }
    };
    void load();
  }, []);

  const handleSave = async () => {
    try {
      setLoading(true);
      await saveAutoApplyPreferences({
        preferred_tech_stack: techStack,
        preferred_locations: locations,
        job_type: jobTypes,
        salary_min: salaryMin,
        salary_max: salaryMax,
        min_similarity_score: threshold,
      });
      await toggleAutoApply(isEnabled);
      router.push("/verification");
    } catch (error) {
      console.error(error);
      alert("Failed to save preferences.");
    } finally {
      setLoading(false);
    }
  };

  const thresholdLabel =
    threshold >= 85
      ? "Very selective — only near-perfect matches"
      : threshold >= 70
      ? "Balanced — good quality matches"
      : threshold >= 50
      ? "Broad — more applications, varied fit"
      : "Open — apply to almost everything";

  return (
    <div className="op">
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

        /* ================= THIS PAGE: onboarding preferences ================= */
        .op { min-height: 100vh; min-height: 100dvh; width: 100%; padding: 48px 18px 72px; background: var(--gray1); }
        .op-col { width: 100%; max-width: 640px; margin: 0 auto; }
        .op-logo { display: inline-block; margin-bottom: 28px; font-size: 26px; font-weight: 800; letter-spacing: -.03em; line-height: 1.1;
          background: var(--grad-90); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
        .op-back { display: inline-flex; align-items: center; height: 38px; margin: 18px 0 0 -12px; padding: 0 14px; border: 0; border-radius: 999px; background: none;
          font-family: var(--font); font-size: 15px; font-weight: 600; color: var(--gray4); cursor: pointer; transition: background .2s, color .2s; }
        .op-back:hover { background: #fff; color: var(--ink); }
        .op-body { margin-top: 14px; }
        .op-title { font-size: 34px; font-weight: 700; letter-spacing: -.035em; line-height: 1.15; }
        .op-sub { margin: 10px 0 24px; font-size: 17px; color: var(--gray4); line-height: 1.55; max-width: 560px; }

        .op-card { padding: 24px; margin-bottom: 12px; }
        .op-card-stack { display: flex; flex-direction: column; gap: 26px; }
        .op-label { display: block; margin-bottom: 4px; font-size: 16px; font-weight: 700; color: var(--ink); }
        .op-label span { font-weight: 400; color: var(--gray4); }
        .op-hint { margin-bottom: 12px; font-size: 14px; color: var(--gray4); line-height: 1.45; }
        .op-sublabel { display: block; margin-bottom: 6px; font-size: 14px; font-weight: 600; color: var(--gray4); }

        /* Tag input */
        .op-tag-wrap { position: relative; }
        .op-tagbox { min-height: 52px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 9px 12px; border-radius: 16px; background: #fff;
          box-shadow: inset 0 0 0 1.5px var(--gray2); transition: box-shadow .2s; }
        .op-tagbox:hover { box-shadow: inset 0 0 0 1.5px var(--gray3); }
        .op-tagbox:focus-within { box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .op-tag { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 6px 0 12px; border-radius: 999px; background: var(--gray1);
          font-size: 14.5px; font-weight: 600; color: var(--ink); animation: opPop .22s var(--ease) backwards; }
        @keyframes opPop { from { opacity: 0; transform: scale(.85); } }
        .op-tag-x { width: 22px; height: 22px; border: 0; border-radius: 50%; display: grid; place-items: center; background: #fff; color: var(--gray4); cursor: pointer;
          transition: background .15s, color .15s; }
        .op-tag-x:hover { background: #FCEDEA; color: #C2412D; }
        .op-tag-input { flex: 1; min-width: 120px; height: 32px; border: 0; outline: none; background: transparent; font-family: var(--font); font-size: 16px; font-weight: 500; color: var(--ink); }
        .op-tag-input::placeholder { color: var(--gray4); opacity: .7; font-weight: 400; }
        .op-sugg { position: absolute; left: 0; right: 0; top: calc(100% + 8px); z-index: 10; max-height: 272px; overflow-y: auto; padding: 6px; border-radius: 18px; background: #fff;
          box-shadow: var(--sh-2); animation: opDrop .18s var(--ease); }
        @keyframes opDrop { from { opacity: 0; transform: translateY(-6px); } }
        .op-sugg-item { width: 100%; min-height: 44px; padding: 10px 12px; border: 0; border-radius: 12px; background: none; text-align: left; font-family: var(--font);
          font-size: 15.5px; font-weight: 500; color: var(--ink); cursor: pointer; transition: background .12s; }
        .op-sugg-item.on { background: var(--gray1); font-weight: 700; }

        /* Chips */
        .op-chips { display: flex; flex-wrap: wrap; gap: 8px; }
        .op-chip { height: 40px; padding: 0 16px; border: 0; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2); color: var(--ink);
          font-family: var(--font); font-size: 15px; font-weight: 600; cursor: pointer; transition: background .2s, color .2s, box-shadow .2s, transform .18s var(--ease); }
        .op-chip:hover { box-shadow: inset 0 0 0 1.5px var(--gray3); }
        .op-chip:active { transform: scale(.96); }
        .op-chip.on { background: var(--ink); color: #fff; box-shadow: none; }

        /* Salary */
        .op-grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 12px; }
        .op-rupee { position: relative; }
        .op-rupee-sign { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); font-size: 16px; font-weight: 600; color: var(--gray4); pointer-events: none; user-select: none; }
        .op-input { display: block; width: 100%; height: 50px; padding: 0 16px 0 34px; border: 0; border-radius: 16px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-family: var(--font); font-size: 16px; font-weight: 600; color: var(--ink); outline: none; transition: box-shadow .2s; -moz-appearance: textfield; }
        .op-input::placeholder { color: var(--gray4); opacity: .7; font-weight: 400; }
        .op-input:hover { box-shadow: inset 0 0 0 1.5px var(--gray3); }
        .op-input:focus { box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .op-input::-webkit-inner-spin-button, .op-input::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }

        /* Threshold */
        .op-thr-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .op-thr-val { display: inline-flex; align-items: center; height: 32px; padding: 0 12px; border-radius: 999px; background: var(--gray1);
          font-size: 16px; font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; }
        .op-thr-hint { margin: 4px 0 14px; font-size: 14px; color: var(--gray4); line-height: 1.45; }
        .op-range { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 28px; background: transparent; cursor: pointer; }
        .op-range:focus { outline: none; }
        .op-range::-webkit-slider-runnable-track { height: 8px; border-radius: 999px;
          background: linear-gradient(to right, var(--ink) 0, var(--ink) var(--op-pct), var(--gray2) var(--op-pct), var(--gray2) 100%); }
        .op-range::-moz-range-track { height: 8px; border-radius: 999px; background: var(--gray2); }
        .op-range::-moz-range-progress { height: 8px; border-radius: 999px; background: var(--ink); }
        .op-range::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 28px; height: 28px; margin-top: -10px; border-radius: 50%; background: #fff;
          box-shadow: 0 0 0 1px rgba(17,17,26,.08), 0 3px 10px rgba(17,17,26,.22); transition: transform .15s var(--ease); }
        .op-range::-moz-range-thumb { width: 28px; height: 28px; border: 0; border-radius: 50%; background: #fff; box-shadow: 0 0 0 1px rgba(17,17,26,.08), 0 3px 10px rgba(17,17,26,.22); }
        .op-range:active::-webkit-slider-thumb { transform: scale(1.1); }
        .op-range:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 3px var(--coral), 0 3px 10px rgba(17,17,26,.22); }
        .op-range-ends { display: flex; justify-content: space-between; margin-top: 6px; font-size: 13.5px; font-weight: 600; color: var(--gray4); }

        /* Auto apply */
        .op-aa { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
        .op-aa-left { display: flex; align-items: center; gap: 14px; min-width: 0; }
        .op-aa-ico { width: 46px; height: 46px; border-radius: 15px; display: grid; place-items: center; flex-shrink: 0; background: #FFF0E4; color: var(--coral-d); }
        .op-aa-t { font-size: 16.5px; font-weight: 700; }
        .op-aa-s { margin-top: 2px; font-size: 14.5px; color: var(--gray4); line-height: 1.45; }
        .op-toggle { position: relative; width: 52px; height: 32px; flex-shrink: 0; border: 0; border-radius: 999px; background: #DAD4CC; cursor: pointer; transition: background .25s var(--ease); }
        .op-toggle.on { background: var(--ink); }
        .op-knob { position: absolute; top: 3px; left: 3px; width: 26px; height: 26px; border-radius: 50%; background: #fff; box-shadow: 0 2px 6px rgba(17,17,26,.22);
          transition: transform .28s cubic-bezier(.34, 1.4, .64, 1); }
        .op-toggle.on .op-knob { transform: translateX(20px); }

        .op-cta { width: 100%; height: 56px; margin-top: 8px; font-size: 17px; }
        .op-cta:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; }

        /* Motion */
        @keyframes opIn { from { opacity: 0; transform: translateY(14px); } }
        .op-col > *, .op-body > * { animation: opIn .5s var(--ease) backwards; }
        .op-body > :nth-child(3) { animation-delay: .06s; }
        .op-body > :nth-child(4) { animation-delay: .12s; }
        .op-body > :nth-child(5) { animation-delay: .18s; }
        .op-body > :nth-child(6) { animation-delay: .24s; }
        .op-body > :nth-child(n+7) { animation-delay: .3s; }

        @media (max-width: 640px) {
          .op { padding: calc(28px + env(safe-area-inset-top)) 16px calc(40px + env(safe-area-inset-bottom)); }
          .op-logo { margin-bottom: 22px; font-size: 24px; }
          .op-title { font-size: 28px; }
          .op-sub { font-size: 16px; margin-bottom: 20px; }
          .op-card { padding: 18px 16px; border-radius: 20px; }
          .op-card-stack { gap: 22px; }
          .op-aa-ico { width: 42px; height: 42px; border-radius: 13px; }
          .op-aa-t { font-size: 16px; }
          .op-aa-s { font-size: 14px; }
        }
        @media (max-width: 380px) {
          .op-title { font-size: 26px; }
          .op-chip { padding: 0 14px; font-size: 14.5px; }
          .op-grid2 { gap: 10px; }
          .op-aa { gap: 12px; }
          .op-aa-left { gap: 12px; }
        }
      `}</style>
      <div className="op-col">
        {/* Logo */}
        <h1 className="op-logo">
          Antyl
        </h1>

        <OnboardingStepper currentStep={4} />

        <button
          type="button"
          onClick={() => router.push("/onboarding/github")}
          className="op-back"
        >
          ← Back
        </button>

        <div className="op-body">
          <h2 className="op-title">
            Set your preferences
          </h2>
          <p className="op-sub">
            Tell us what you are looking for - we will use this to match and
            optionally auto-apply on your behalf.
          </p>

          {/* ── Section: What you work with ── */}
          <div className="an-card op-card op-card-stack">
            <TagInput
              label="Tech stack"
              hint="Start typing to see suggestions, or press Enter/comma to add your own."
              placeholder="React, Node.js, Python…"
              tags={techStack}
              onChange={setTechStack}
              suggestions={TECH_STACK_SUGGESTIONS}
            />

            <div>
              <label className="op-label">
                Job types
              </label>

              <p className="op-hint">
                Select from available options.
              </p>

              <div className="op-chips">
                {JOB_TYPE_OPTIONS.map((type) => {
                  const selected = jobTypes.includes(type);

                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        if (selected) {
                          setJobTypes(jobTypes.filter((t) => t !== type));
                        } else {
                          setJobTypes([...jobTypes, type]);
                        }
                      }}
                      className={`op-chip ${
                        selected
                          ? "on"
                          : ""
                      }`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── Section: Salary ── */}
          <div className="an-card op-card">
            <p className="op-label">
              Salary range{" "}
              <span>Eg: (₹ 15 LPA)</span>
            </p>

            <div className="op-grid2">
              {[
                {
                  label: "Minimum",
                  value: salaryMin,
                  setter: setSalaryMin,
                },
                {
                  label: "Maximum",
                  value: salaryMax,
                  setter: setSalaryMax,
                },
              ].map(({ label, value, setter }) => (
                <div key={label}>
                  <label className="op-sublabel">
                    {label}
                  </label>
                  <div className="op-rupee">
                    <span className="op-rupee-sign">
                      ₹
                    </span>
                    <input
                      type="number"
                      value={value || ""}
                      onChange={(e) => setter(Number(e.target.value))}
                      placeholder="0"
                      className="op-input"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Section: Match threshold ── */}
          <div className="an-card op-card">
            <div className="op-thr-top">
              <p className="op-label">
                Match threshold
              </p>
              <span className="op-thr-val">
                {threshold}%
              </span>
            </div>
            <p className="op-thr-hint">{thresholdLabel}</p>

            {/* Custom styled range */}
            <div>
              <input
                type="range"
                min="0"
                max="100"
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="op-range"
                style={{ "--op-pct": `${threshold}%` } as React.CSSProperties}
              />
            </div>

            <div className="op-range-ends">
              <span>Open</span>
              <span>Selective</span>
            </div>
          </div>

          {/* ── Section: Auto Apply toggle ── */}
          <div className="an-card op-card">
            <div className="op-aa">
              <div className="op-aa-left">
                <div className="op-aa-ico">
                  <Zap size={20} strokeWidth={2.2} />
                </div>
                <div>
                  <p className="op-aa-t">
                    Enable Auto Apply
                  </p>
                  <p className="op-aa-s">
                    Antyl will apply to matching jobs automatically.
                  </p>
                </div>
              </div>

              {/* Toggle switch */}
              <button
                type="button"
                role="switch"
                aria-checked={isEnabled}
                onClick={() => setIsEnabled((v) => !v)}
                className={`op-toggle ${
                  isEnabled ? "on" : ""
                }`}
              >
                <span className="op-knob" />
              </button>
            </div>
          </div>

          {/* ── CTA ── */}
          <button
            type="button"
            onClick={handleSave}
            disabled={loading}
            className="an-btn an-btn-primary op-cta"
          >
            {loading ? "Saving…" : "Save & continue"}
          </button>
        </div>
      </div>
    </div>
  );
}