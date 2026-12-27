"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  Trophy,
  TrendingUp,
  TrendingDown,
  Minus,
  Crown,
  ChevronDown,
  Search,
  Filter,
} from "lucide-react";
import {
  getLeaderboard,
  getMyRank,
  getLeaderboardFields,
  LeaderboardEntry,
  MyRank,
} from "@/services/leaderboard.service";
import { getMyBadges, Badge, BadgeCatalogEntry } from "@/services/badge.service";
import DeveloperNavbar from "../components/DeveloperNavbar";
import WeekTimer from "../components/WeekTimer";
import { ShareBadgeModal, ShareBadgeData } from "@/components/ShareBadgeModal";

// ─────────────────────────────────────────────
// Field normalizer — tolerates different API shapes
// ─────────────────────────────────────────────

function pickLabel(value: unknown, fallback: string): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    const label = o.label ?? o.name ?? o.title ?? o.display_name;
    if (typeof label === "string") return label;
  }
  return fallback;
}

function normalizeFields(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw) return out;

  // Wrapped response, e.g. { fields: [...] } or { fields: {...} }
  if (!Array.isArray(raw) && typeof raw === "object") {
    const wrapped = (raw as Record<string, unknown>).fields;
    if (wrapped && typeof wrapped === "object") {
      return normalizeFields(wrapped);
    }
  }

  // Array shape: ["ai_strategist", ...] or [{ key, label }, ...]
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === "string") {
        out[item] = item;
      } else if (item && typeof item === "object") {
        const o = item as Record<string, unknown>;
        const key = o.key ?? o.value ?? o.id ?? o.field_of_work ?? o.slug;
        if (typeof key === "string") {
          out[key] = pickLabel(item, key);
        }
      }
    }
    return out;
  }

  // Map shape: { key: "Label" } or { key: { label: "Label" } }
  if (typeof raw === "object") {
    for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
      out[key] = pickLabel(val, key);
    }
  }

  return out;
}

// ─────────────────────────────────────────────
// Rank movement badge
// ─────────────────────────────────────────────

function MovementBadge({
  rank,
  previousRank,
}: {
  rank: number;
  previousRank: number | null;
}) {
  if (previousRank == null) {
    return <span className="lb-move lb-move-new">New</span>;
  }

  const delta = previousRank - rank; // positive = moved up

  if (delta === 0) {
    return (
      <span className="lb-move lb-move-same">
        <Minus size={14} strokeWidth={2.6} />
      </span>
    );
  }

  if (delta > 0) {
    return (
      <span className="lb-move lb-move-up">
        <TrendingUp size={14} strokeWidth={2.6} />
        {delta}
      </span>
    );
  }

  return (
    <span className="lb-move lb-move-down">
      <TrendingDown size={14} strokeWidth={2.6} />
      {Math.abs(delta)}
    </span>
  );
}

// ─────────────────────────────────────────────
// Rank badge — plain number pill (used for rank 4+ and your-rank card)
// ─────────────────────────────────────────────

function RankBadge({ rank }: { rank: number }) {
  return (
    <div className="lb-rank">
      <span>{rank}</span>
    </div>
  );
}

function resolveBadgeRank(metadata?: Record<string, unknown>) {
  if (!metadata) return null;
  const rankValue = metadata.rank ?? metadata.position;
  return typeof rankValue === "number" ? rankValue : null;
}

function resolveBadgeFieldLabel(metadata?: Record<string, unknown>) {
  if (!metadata) return undefined;
  const fieldValue = metadata.field_label ?? metadata.field_of_work ?? metadata.field;
  return typeof fieldValue === "string" ? fieldValue : undefined;
}

// ─────────────────────────────────────────────
// Podium — top 3, displayed as 2 / 1 / 3
// ─────────────────────────────────────────────

const PODIUM_TONES: Record<
  1 | 2 | 3,
  { solid: string; gradient: string }
> = {
  1: {
    solid: "#C98E0A",
    gradient: "linear-gradient(to bottom, #FFE9A6, #FFD064)",
  },
  2: {
    solid: "#8A93A0",
    gradient: "linear-gradient(to bottom, #F3F5F8, #D9DEE5)",
  },
  3: {
    solid: "#B0693A",
    gradient: "linear-gradient(to bottom, #FBE2C9, #EDBB8E)",
  },
};

function PodiumSlot({
  entry,
  place,
  isMe,
}: {
  entry: LeaderboardEntry;
  place: 1 | 2 | 3;
  isMe: boolean;
}) {
  const first = place === 1;
  const tone = PODIUM_TONES[place];
  const profile = entry.developer_profiles;

  return (
    <div
      className={`lb-slot lb-p${place} ${first ? "" : "lb-slot-side"}`}
      style={{ "--lb-tone": tone.solid } as React.CSSProperties}
    >
      <Crown
        className={first ? "lb-crown lb-crown-1" : "lb-crown"}
        style={{ color: tone.solid }}
        fill={tone.solid}
        fillOpacity={0.9}
      />

      <div className={`lb-pav ${first ? "lb-pav-1" : ""}`}>
        {profile.avatar_url ? (
          <img
            src={profile.avatar_url}
            alt={profile.name}
            className="lb-img"
          />
        ) : (
          <div className="lb-initial">
            {profile.name?.[0] ?? "?"}
          </div>
        )}
      </div>

      <p className="lb-pname">
        <span className="lb-nm">{profile.name}</span>
        {isMe && (
          <span className="lb-you">You</span>
        )}
      </p>
      <p className="lb-prole">
        {profile.current_role}
      </p>

      {/* Rank circle overlapping the pedestal */}
      <div
        className="lb-pnum"
        style={{ borderColor: tone.solid, color: tone.solid }}
      >
        {place}
      </div>

      {/* Pedestal */}
      <div
        className={`lb-ped ${
          first
            ? "lb-ped-1"
            : place === 2
            ? "lb-ped-2"
            : "lb-ped-3"
        }`}
        style={{ background: tone.gradient }}
      >
        {entry.score}
      </div>
    </div>
  );
}

function Podium({
  entries,
  myUserId,
}: {
  entries: LeaderboardEntry[];
  myUserId?: string | number;
}) {
  const [first, second, third] = entries;

  return (
    <div className="lb-podium">
      <div>
        {second && (
          <PodiumSlot entry={second} place={2} isMe={myUserId === second.user_id} />
        )}
      </div>
      <div>
        {first && (
          <PodiumSlot entry={first} place={1} isMe={myUserId === first.user_id} />
        )}
      </div>
      <div>
        {third && (
          <PodiumSlot entry={third} place={3} isMe={myUserId === third.user_id} />
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// Field selector — searchable dropdown
// ─────────────────────────────────────────────

function FieldSelector({
  fields,
  selectedField,
  onSelect,
}: {
  fields: Record<string, string>;
  selectedField: string | null;
  onSelect: (field: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fieldList = Object.entries(fields);
  const filtered = fieldList.filter(([, label]) =>
    String(label ?? "")
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  const currentLabel = selectedField
    ? fields[selectedField] ?? selectedField
    : "Select a field";

  return (
    <div className="lb-field" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`lb-field-btn ${open ? "on" : ""}`}
      >
        <span className="lb-field-cur">
          <Filter size={16} strokeWidth={2.2} className="lb-field-ico" />
          <span className="lb-field-label">{currentLabel}</span>
        </span>
        <ChevronDown
          size={18}
          strokeWidth={2.2}
          className={`lb-chev ${open ? "open" : ""}`}
        />
      </button>

      {open && (
        <div className="lb-menu">
          <div className="lb-menu-top">
            <div className="lb-msearch">
              <Search size={16} strokeWidth={2.2} />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search fields..."
              />
            </div>
          </div>

          <div className="lb-opts">
            {filtered.length === 0 ? (
              <p className="lb-nomatch">
                No fields match &ldquo;{query}&rdquo;
              </p>
            ) : (
              filtered.map(([key, label]) => {
                const active = selectedField === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onSelect(key);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`lb-opt ${active ? "on" : ""}`}
                  >
                    {label}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────

export default function LeaderboardPage() {
  const [fields, setFields] = useState<Record<string, string>>({});
  const [selectedField, setSelectedField] = useState<string | null>(null);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [myRank, setMyRank] = useState<MyRank | null>(null);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [badgeCatalog, setBadgeCatalog] = useState<Record<string, BadgeCatalogEntry>>({});
  const [sharedBadge, setSharedBadge] = useState<ShareBadgeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Single effect: load fields + own rank + badges + the initial (own-field)
  // entries together in one pass — no effect watching selectedField, so
  // there's no effect-triggers-effect chain / cascading renders.
  useEffect(() => {
    async function loadInitial() {
      setLoading(true);
      setError("");
      try {
        const [fieldsData, rank, badgeData] = await Promise.all([
          getLeaderboardFields(),
          getMyRank(),
          getMyBadges(),
        ]);
        setFields(normalizeFields(fieldsData));
        setMyRank(rank);
        setBadges(badgeData.badges);
        setBadgeCatalog(badgeData.catalog);

        const initialField = rank?.rank ? rank.field_of_work : undefined;
        const data = await getLeaderboard(initialField);
        setSelectedField(data.field);
        setEntries(data.entries);
      } catch {
        setError("Couldn't load the leaderboard. Please refresh.");
      } finally {
        setLoading(false);
      }
    }
    loadInitial();
  }, []);

  // Triggered directly by the dropdown selection, not by an effect
  // watching selectedField.
  const handleSelectField = useCallback(async (field: string) => {
    setSelectedField(field);
    setLoading(true);
    setError("");
    try {
      const data = await getLeaderboard(field);
      setEntries(data.entries);
    } catch {
      setError("Couldn't load rankings for this field. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  const podiumEntries = entries.slice(0, 3);
  const restEntries = entries.slice(3);

  return (
    <div className="lb">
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

        /* ================= THIS PAGE: leaderboard ================= */
        .lb { min-height: 100vh; width: 100%; display: flex; flex-direction: column; background: var(--gray1); }
        @media (min-width: 768px) { .lb { flex-direction: row; } }
        .lb-main { flex: 1; min-width: 0; padding: 40px 18px 72px; }
        .lb-col { width: 100%; max-width: 720px; margin: 0 auto; }

        /* Header */
        .lb-head { display: flex; align-items: center; justify-content: space-between; gap: 10px 12px; flex-wrap: wrap; }
        .lb-title { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .lb-title svg { color: var(--coral); flex-shrink: 0; }
        .lb-title h1 { font-size: 30px; font-weight: 700; letter-spacing: -.03em; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lb-sub { font-size: 16px; color: var(--gray4); line-height: 1.5; margin: 6px 0 22px; max-width: 600px; }

        /* Field selector */
        .lb-field { position: relative; margin-bottom: 26px; }
        .lb-field-btn { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 300px; max-width: 100%; height: 52px; padding: 0 16px 0 18px;
          border: 0; border-radius: 999px; background: #fff; box-shadow: var(--sh-0); font-family: var(--font); font-size: 16px; font-weight: 700; color: var(--ink);
          cursor: pointer; transition: box-shadow .2s; }
        .lb-field-btn:hover { box-shadow: var(--sh-1); }
        .lb-field-btn.on { box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .lb-field-cur { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .lb-field-ico { color: var(--gray4); flex-shrink: 0; }
        .lb-field-label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lb-chev { color: var(--gray4); flex-shrink: 0; transition: transform .22s var(--ease); }
        .lb-chev.open { transform: rotate(180deg); }

        .lb-menu { position: absolute; z-index: 30; top: calc(100% + 8px); left: 0; width: 340px; max-width: 100%; padding: 8px; border-radius: 22px; background: #fff;
          box-shadow: var(--sh-2); transform-origin: top left; animation: lbPop .2s var(--ease); }
        @keyframes lbPop { from { opacity: 0; transform: translateY(-6px) scale(.98); } to { opacity: 1; transform: none; } }
        .lb-menu-top { padding-bottom: 6px; }
        .lb-msearch { display: flex; align-items: center; gap: 10px; height: 46px; padding: 0 14px; border-radius: 14px; background: var(--gray1); color: var(--gray4); transition: box-shadow .2s; }
        .lb-msearch:focus-within { box-shadow: inset 0 0 0 2px var(--ink); background: #fff; }
        .lb-msearch svg { flex-shrink: 0; }
        .lb-msearch input { flex: 1; min-width: 0; height: 100%; border: 0; outline: none; background: transparent; font-family: var(--font); font-size: 16px; font-weight: 500; color: var(--ink); }
        .lb-msearch input::placeholder { color: var(--gray4); font-weight: 400; opacity: .8; }
        .lb-opts { max-height: 280px; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
        .lb-opt { width: 100%; min-height: 46px; padding: 10px 14px; border: 0; border-radius: 12px; background: none; text-align: left; font-family: var(--font); font-size: 16px; font-weight: 600;
          color: var(--ink); cursor: pointer; transition: background .15s; }
        .lb-opt:hover { background: var(--gray1); }
        .lb-opt.on { background: var(--ink); color: #fff; }
        .lb-nomatch { padding: 22px 12px; text-align: center; font-size: 15px; color: var(--gray4); }

        /* Podium */
        .lb-podium { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: end; gap: 16px; max-width: 520px; margin: 0 auto 28px; padding-top: 4px; }
        .lb-slot { position: relative; display: flex; flex-direction: column; align-items: center; min-width: 0; }
        .lb-slot-side { padding-top: 44px; }
        .lb-crown { width: 26px; height: 26px; flex-shrink: 0; }
        .lb-crown-1 { width: 36px; height: 36px; }
        .lb-pav { position: relative; margin-top: 10px; width: 72px; height: 72px; border-radius: 50%; overflow: hidden; background: #fff; flex-shrink: 0;
          box-shadow: 0 0 0 3px #fff, 0 0 0 6px var(--lb-tone), var(--sh-1); }
        .lb-pav-1 { width: 96px; height: 96px; }
        .lb-img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .lb-initial { width: 100%; height: 100%; display: grid; place-items: center; background: var(--gray1); color: var(--gray4); font-size: 24px; font-weight: 800; }
        .lb-pav-1 .lb-initial { font-size: 32px; }
        .lb-pname { margin-top: 14px; width: 100%; padding: 0 2px; text-align: center; font-size: 15.5px; font-weight: 700; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lb-prole { width: 100%; padding: 0 2px; text-align: center; font-size: 13.5px; color: var(--gray4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 1px; }
        .lb-pnum { position: relative; z-index: 2; margin: 12px 0 -17px; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: #fff;
          border: 2.5px solid; font-size: 15px; font-weight: 800; box-shadow: var(--sh-1); }
        .lb-ped { position: relative; width: 100%; display: flex; align-items: flex-start; justify-content: center; padding-top: 26px; border-radius: 20px 20px 12px 12px;
          color: var(--ink); font-weight: 800; letter-spacing: -.02em; line-height: 1; font-variant-numeric: tabular-nums; box-shadow: inset 0 1px 0 rgba(255,255,255,.75), var(--sh-0); }
        .lb-ped-1 { height: 108px; font-size: 26px; }
        .lb-ped-2 { height: 86px; font-size: 20px; }
        .lb-ped-3 { height: 72px; font-size: 20px; }

        .lb-pname, .lb-name { display: flex; align-items: center; min-width: 0; }
        .lb-pname { justify-content: center; }
        .lb-nm { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lb-you { flex-shrink: 0; display: inline-flex; align-items: center; height: 20px; padding: 0 7px; margin-left: 6px; border-radius: 6px; background: var(--ink); color: #fff;
          font-size: 12px; font-weight: 700; letter-spacing: 0; }

        /* Rank number + movement */
        .lb-rank { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); }
        .lb-rank span { font-size: 15px; font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; }
        .lb-move { display: inline-flex; align-items: center; justify-content: center; gap: 2px; height: 26px; min-width: 30px; padding: 0 7px; border-radius: 8px;
          font-size: 13px; font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .lb-move svg { flex-shrink: 0; }
        .lb-move-new { background: #EAF2FF; color: #2563EB; font-size: 12px; letter-spacing: .04em; text-transform: uppercase; }
        .lb-move-same { background: var(--gray1); color: var(--gray4); }
        .lb-move-up { background: #E7F8F0; color: #047857; }
        .lb-move-down { background: #FCEDEA; color: #C2412D; }

        /* Your rank */
        .lb-me { padding: 18px 20px; margin-bottom: 14px; }
        .lb-me-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
        .lb-me-left { display: flex; align-items: center; gap: 14px; min-width: 0; }
        .lb-me .lb-rank { width: 48px; height: 48px; background: var(--ink); }
        .lb-me .lb-rank span { font-size: 18px; color: #fff; }
        .lb-me-info { min-width: 0; }
        .lb-me-title { font-size: 17px; font-weight: 700; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lb-me-sub { font-size: 14.5px; color: var(--gray4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 1px; }
        .lb-me-right { display: flex; align-items: center; gap: 14px; flex-shrink: 0; }
        .lb-me-score { text-align: right; }
        .lb-me-score p:first-child { font-size: 26px; font-weight: 800; letter-spacing: -.03em; line-height: 1.05; font-variant-numeric: tabular-nums; }
        .lb-me-score p:last-child { font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--gray4); margin-top: 3px; }
        .lb-badges { display: flex; gap: 10px; margin: 16px -20px 0; padding: 16px 20px 2px; border-top: 1px solid var(--gray1); overflow-x: auto; scrollbar-width: none; }
        .lb-badges::-webkit-scrollbar { display: none; }
        .lb-badge { width: 44px; height: 44px; flex-shrink: 0; display: grid; place-items: center; padding: 5px; border: 0; border-radius: 50%; cursor: pointer;
          box-shadow: inset 0 0 0 1.5px rgba(17,17,26,.06); transition: transform .18s var(--ease), box-shadow .2s; }
        .lb-badge:hover { transform: translateY(-2px); box-shadow: inset 0 0 0 1.5px rgba(17,17,26,.06), var(--sh-1); }
        .lb-badge:active { transform: scale(.94); }
        .lb-badge-img { width: 100%; height: 100%; object-fit: contain; display: block; }

        .lb-note { padding: 18px 20px; margin-bottom: 14px; }
        .lb-note-title { font-size: 16.5px; font-weight: 700; }
        .lb-note-text { font-size: 15px; color: var(--gray4); line-height: 1.5; margin-top: 3px; }

        /* Rankings list */
        .lb-list { overflow: hidden; }
        .lb-row { position: relative; display: flex; align-items: center; gap: 12px; padding: 12px 18px; min-height: 66px; }
        .lb-row + .lb-row::before { content: ''; position: absolute; top: 0; left: 18px; right: 18px; height: 1px; background: #F0ECE6; }
        .lb-row.me { background: #FFF7F2; }
        .lb-row.me::after { content: ''; position: absolute; left: 0; top: 14px; bottom: 14px; width: 4px; border-radius: 0 4px 4px 0; background: var(--coral); }
        .lb-row.me + .lb-row::before, .lb-row.me::before { background: transparent; }
        .lb-av { width: 42px; height: 42px; border-radius: 50%; overflow: hidden; flex-shrink: 0; background: var(--gray1); }
        .lb-av .lb-initial { font-size: 16px; }
        .lb-info { flex: 1; min-width: 0; }
        .lb-name { font-size: 16px; font-weight: 700; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lb-role { font-size: 14px; color: var(--gray4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 1px; }
        .lb-score { flex-shrink: 0; text-align: right; font-size: 17px; font-weight: 800; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
        .lb-mv { width: 48px; flex-shrink: 0; display: flex; justify-content: flex-end; }

        .lb-state { padding: 56px 24px; text-align: center; }
        .lb-state-sm { padding: 28px 24px; }
        .lb-state-ico { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; margin: 0 auto 14px; background: var(--gray1); color: var(--ink); }
        .lb-state-title { font-size: 17px; font-weight: 700; }
        .lb-state-text { font-size: 15px; color: var(--gray4); line-height: 1.5; margin-top: 4px; }
        .lb-state-sm .lb-state-text { margin-top: 0; }
        .lb-spin { width: 30px; height: 30px; margin: 0 auto; border-radius: 50%; border: 3px solid var(--gray2); border-top-color: var(--ink); animation: lbSpin .7s linear infinite; }
        @keyframes lbSpin { to { transform: rotate(360deg); } }

        /* ===== Opening animation: header, then the podium rises 3 > 2 > 1, then your card and the list ===== */
        .lb { --lb-spring: cubic-bezier(.34, 1.56, .64, 1); }
        @keyframes lbIn { from { opacity: 0; transform: translateY(14px); } }
        @keyframes lbPopS { from { opacity: 0; transform: scale(.45); } }
        @keyframes lbTrophy { from { opacity: 0; transform: scale(.4) rotate(-24deg); } }
        @keyframes lbCrown { from { opacity: 0; transform: translateY(-16px) rotate(-16deg) scale(.6); } }
        @keyframes lbRise { from { opacity: .6; transform: translateY(22px); clip-path: inset(100% 0 0 0 round 20px); } to { opacity: 1; transform: none; clip-path: inset(0 0 0 0 round 20px); } }
        @keyframes lbGlint { from { transform: translateX(-160%) skewX(-18deg); } to { transform: translateX(300%) skewX(-18deg); } }
        @keyframes lbRow { from { opacity: 0; transform: translateY(12px); } }
        @keyframes lbBar { from { transform: scaleY(0); } }

        .lb-title svg { animation: lbTrophy .6s .08s var(--lb-spring) backwards; }
        .lb-title h1 { animation: lbIn .45s var(--ease) backwards; }
        .lb-head > :last-child { animation: lbIn .45s .1s var(--ease) backwards; }
        .lb-sub { animation: lbIn .45s .08s var(--ease) backwards; }
        .lb-field { animation: lbIn .45s .14s var(--ease) backwards; }
        .lb-list { animation: lbIn .5s .2s var(--ease) backwards; }
        .lb-note { animation: lbIn .45s .12s var(--ease) backwards; }

        .lb-p3 { --lb-d: 0ms; }
        .lb-p2 { --lb-d: 110ms; }
        .lb-p1 { --lb-d: 220ms; }
        .lb-ped { animation: lbRise .55s var(--ease) backwards; animation-delay: var(--lb-d); }
        .lb-pav { animation: lbPopS .5s var(--lb-spring) backwards; animation-delay: calc(var(--lb-d) + 240ms); }
        .lb-pname, .lb-prole { animation: lbIn .4s var(--ease) backwards; animation-delay: calc(var(--lb-d) + 320ms); }
        .lb-pnum { animation: lbPopS .4s var(--lb-spring) backwards; animation-delay: calc(var(--lb-d) + 360ms); }
        .lb-crown { animation: lbCrown .5s var(--lb-spring) backwards; animation-delay: calc(var(--lb-d) + 460ms); }
        .lb-ped-1 { overflow: hidden; }
        .lb-ped-1::after { content: ''; position: absolute; top: -10%; bottom: -10%; left: 0; width: 45%; pointer-events: none;
          background: linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.8), rgba(255,255,255,0));
          transform: translateX(-160%) skewX(-18deg); animation: lbGlint .9s 1s var(--ease) backwards; }

        .lb-me { animation: lbIn .5s .42s var(--ease) backwards; }
        .lb-me .lb-rank { animation: lbPopS .45s .58s var(--lb-spring) backwards; }
        .lb-me .lb-move { animation: lbPopS .4s .7s var(--lb-spring) backwards; }
        .lb-badge { animation: lbPopS .4s var(--lb-spring) backwards; }
        .lb-badge:nth-child(1) { animation-delay: .62s; }
        .lb-badge:nth-child(2) { animation-delay: .68s; }
        .lb-badge:nth-child(3) { animation-delay: .74s; }
        .lb-badge:nth-child(4) { animation-delay: .8s; }
        .lb-badge:nth-child(5) { animation-delay: .86s; }
        .lb-badge:nth-child(6) { animation-delay: .92s; }

        .lb-row { --lb-r: 1s; animation: lbRow .42s var(--ease) backwards; animation-delay: var(--lb-r); }
        .lb-row:nth-child(1) { --lb-r: .5s; }
        .lb-row:nth-child(2) { --lb-r: .55s; }
        .lb-row:nth-child(3) { --lb-r: .6s; }
        .lb-row:nth-child(4) { --lb-r: .65s; }
        .lb-row:nth-child(5) { --lb-r: .7s; }
        .lb-row:nth-child(6) { --lb-r: .75s; }
        .lb-row:nth-child(7) { --lb-r: .8s; }
        .lb-row:nth-child(8) { --lb-r: .85s; }
        .lb-row:nth-child(9) { --lb-r: .9s; }
        .lb-row:nth-child(10) { --lb-r: .95s; }
        .lb-row .lb-move { animation: lbPopS .4s var(--lb-spring) backwards; animation-delay: calc(var(--lb-r) + 180ms); }
        .lb-row.me::after { transform-origin: center; animation: lbBar .4s var(--ease) backwards; animation-delay: calc(var(--lb-r) + 220ms); }
        .lb-state { animation: lbIn .4s var(--ease) backwards; }

        @media (prefers-reduced-motion: reduce) {
          .lb *, .lb *::before, .lb *::after { animation-delay: 0s !important; }
        }

        @media (min-width: 768px) { .lb-main { padding: 48px 28px 80px; } }
        @media (max-width: 640px) {
          .lb-main { padding: 24px 16px 64px; }
          .lb-title h1 { font-size: 26px; }
          .lb-title svg { width: 22px; height: 22px; }
          .lb-sub { font-size: 15.5px; margin-bottom: 18px; }
          .lb-field { margin-bottom: 22px; }
          .lb-field-btn { width: 100%; height: 50px; }
          .lb-menu { width: 100%; }
          .lb-podium { gap: 8px; margin-bottom: 22px; }
          .lb-slot-side { padding-top: 30px; }
          .lb-crown { width: 22px; height: 22px; }
          .lb-crown-1 { width: 30px; height: 30px; }
          .lb-pav { width: 56px; height: 56px; margin-top: 8px; box-shadow: 0 0 0 2.5px #fff, 0 0 0 5px var(--lb-tone), var(--sh-1); }
          .lb-pav-1 { width: 74px; height: 74px; }
          .lb-initial { font-size: 20px; }
          .lb-pav-1 .lb-initial { font-size: 26px; }
          .lb-pname { margin-top: 12px; font-size: 14px; }
          .lb-prole { font-size: 12.5px; }
          .lb-pnum { width: 30px; height: 30px; margin: 10px 0 -15px; font-size: 14px; }
          .lb-ped { padding-top: 23px; border-radius: 16px 16px 10px 10px; }
          .lb-ped-1 { height: 88px; font-size: 21px; }
          .lb-ped-2 { height: 70px; font-size: 17px; }
          .lb-ped-3 { height: 60px; font-size: 17px; }
          .lb-you { height: 18px; padding: 0 5px; margin-left: 4px; font-size: 11.5px; }
          .lb-me { padding: 16px; border-radius: 20px; }
          .lb-me-row { gap: 10px; }
          .lb-me-left { gap: 12px; }
          .lb-me .lb-rank { width: 44px; height: 44px; }
          .lb-me .lb-rank span { font-size: 17px; }
          .lb-me-title { font-size: 16px; }
          .lb-me-sub { font-size: 14px; }
          .lb-me-right { gap: 10px; }
          .lb-me-score p:first-child { font-size: 22px; }
          .lb-badges { margin: 14px -16px 0; padding: 14px 16px 2px; }
          .lb-note { padding: 16px; border-radius: 20px; }
          .lb-list { border-radius: 20px; }
          .lb-row { gap: 10px; padding: 11px 14px; min-height: 62px; }
          .lb-row + .lb-row::before { left: 14px; right: 14px; }
          .lb-rank { width: 34px; height: 34px; }
          .lb-rank span { font-size: 14px; }
          .lb-av { width: 38px; height: 38px; }
          .lb-name { font-size: 15.5px; }
          .lb-role { font-size: 13.5px; }
          .lb-score { font-size: 16px; }
          .lb-mv { width: 42px; }
          .lb-state { padding: 44px 20px; }
        }
        @media (max-width: 380px) {
          .lb-title h1 { font-size: 24px; }
          .lb-podium { gap: 6px; }
          .lb-pav { width: 50px; height: 50px; }
          .lb-pav-1 { width: 64px; height: 64px; }
          .lb-pname { font-size: 13px; }
          .lb-prole { font-size: 12px; }
          .lb-ped-1 { height: 80px; font-size: 19px; }
          .lb-ped-2 { height: 64px; font-size: 16px; }
          .lb-ped-3 { height: 56px; font-size: 16px; }
          .lb-me-left { gap: 10px; }
          .lb-me .lb-rank { width: 40px; height: 40px; }
          .lb-me .lb-rank span { font-size: 16px; }
          .lb-me-title { font-size: 15.5px; }
          .lb-me-sub { font-size: 13px; }
          .lb-me-right { gap: 8px; }
          .lb-me-score p:first-child { font-size: 20px; }
          .lb-row { gap: 8px; padding: 10px 12px; }
          .lb-row + .lb-row::before { left: 12px; right: 12px; }
          .lb-rank { width: 30px; height: 30px; }
          .lb-rank span { font-size: 13px; }
          .lb-av { width: 34px; height: 34px; }
          .lb-name { font-size: 15px; }
          .lb-role { font-size: 13px; }
          .lb-score { font-size: 15px; }
          .lb-mv { width: 38px; }
          .lb-move { padding: 0 5px; min-width: 26px; font-size: 12.5px; }
        }
      `}</style>

      <DeveloperNavbar />
      <ShareBadgeModal
        badge={sharedBadge}
        isOpen={Boolean(sharedBadge)}
        onClose={() => setSharedBadge(null)}
      />

      <main className="lb-main">
        <div className="lb-col">
          {/* Header */}
          <div className="lb-head">
            <div className="lb-title">
              <Trophy size={24} strokeWidth={2.2} />
              <h1>Rankings</h1>
            </div>
            <WeekTimer />
          </div>
          <p className="lb-sub">
            Ranked by Antyl Score within each field. Resets every Monday. Verify this week to get on the board.
          </p>

          {/* Field selector — now at the top, directly under the header */}
          <FieldSelector
            fields={fields}
            selectedField={selectedField}
            onSelect={handleSelectField}
          />

          {/* Podium */}
          {!loading && !error && podiumEntries.length > 0 && (
            <Podium entries={podiumEntries} myUserId={myRank?.user_id} />
          )}

          {/* Your rank card */}
          {myRank && myRank.rank && myRank.field_of_work === selectedField && (
            <div className="an-card lb-me">
              <div className="lb-me-row">
                <div className="lb-me-left">
                  <RankBadge rank={myRank.rank} />
                  <div className="lb-me-info">
                    <p className="lb-me-title">Your rank</p>
                    <p className="lb-me-sub">{myRank.field_label}</p>
                  </div>
                </div>
                <div className="lb-me-right">
                  <div className="lb-me-score">
                    <p>
                      {myRank.score}
                    </p>
                    <p>
                      Score
                    </p>
                  </div>
                  <MovementBadge
                    rank={myRank.rank}
                    previousRank={myRank.previous_rank ?? null}
                  />
                </div>
              </div>

              {badges.length > 0 && (
                <div className="lb-badges">
                  {badges.slice(0, 6).map((b, index) => {
                    const meta = badgeCatalog[b.badge_key];
                    if (!meta) return null;

                    const rank = resolveBadgeRank(
                      b.metadata as Record<string, unknown> | undefined
                    );
                    const fieldLabel = resolveBadgeFieldLabel(
                      b.metadata as Record<string, unknown> | undefined
                    );

                    return (
                      <button
                        key={`${b.badge_key}-${index}`}
                        type="button"
                        aria-label={`Share ${meta.label} badge`}
                        title={`Share ${meta.label}`}
                        onClick={() =>
                          setSharedBadge({
                            badgeKey: b.badge_key,
                            label: meta.label,
                            description: meta.description,
                            image: meta.image,
                            color: meta.color,
                            rank,
                            fieldLabel,
                          })
                        }
                        className="lb-badge"
                        style={{ backgroundColor: `${meta.color}14` }}
                      >
                        <img
                          src={meta.image}
                          alt={meta.label}
                          className="lb-badge-img"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {myRank && !myRank.rank && (
            <div className="an-card lb-note">
              <p className="lb-note-title">
                You are not on this week&apos;s board
              </p>
              <p className="lb-note-text">
                Complete or redo your verification this week to get ranked. The board resets every Monday.
              </p>
            </div>
          )}

          {/* Rankings list (rank 4 and below; top 3 are on the podium) */}
          <div className="an-card lb-list">
            {loading ? (
              <div className="lb-state">
                <div className="lb-spin" />
              </div>
            ) : error ? (
              <div className="lb-state">
                <p className="lb-state-title">Something went wrong</p>
                <p className="lb-state-text">{error}</p>
              </div>
            ) : entries.length === 0 ? (
              <div className="lb-state">
                <div className="lb-state-ico">
                  <Trophy size={24} strokeWidth={2.2} />
                </div>
                <p className="lb-state-title">No rankings yet this week</p>
                <p className="lb-state-text">
                  Be the first to verify in this field this week.
                </p>
              </div>
            ) : restEntries.length === 0 ? (
              <div className="lb-state lb-state-sm">
                <p className="lb-state-text">
                  Everyone ranked in this field is on the podium.
                </p>
              </div>
            ) : (
              restEntries.map((entry) => {
                const isMe = myRank?.user_id === entry.user_id;
                return (
                  <div
                    key={entry.user_id}
                    className={`lb-row ${isMe ? "me" : ""}`}
                  >
                    <RankBadge rank={entry.rank} />

                    <div className="lb-av">
                      {entry.developer_profiles.avatar_url ? (
                        <img
                          src={entry.developer_profiles.avatar_url}
                          alt={entry.developer_profiles.name}
                          className="lb-img"
                        />
                      ) : (
                        <div className="lb-initial">
                          {entry.developer_profiles.name?.[0] ?? "?"}
                        </div>
                      )}
                    </div>

                    <div className="lb-info">
                      <p className="lb-name">
                        <span className="lb-nm">{entry.developer_profiles.name}</span>
                        {isMe && (
                          <span className="lb-you">
                            You
                          </span>
                        )}
                      </p>
                      <p className="lb-role">
                        {entry.developer_profiles.current_role}
                      </p>
                    </div>

                    <div className="lb-score">
                      <p>{entry.score}</p>
                    </div>

                    <div className="lb-mv">
                      <MovementBadge
                        rank={entry.rank}
                        previousRank={entry.previous_rank}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </main>
    </div>
  );
}