"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Search,
  X,
  Briefcase,
  Clock,
} from "lucide-react";
import { getBookmarks } from "@/services/bookmark.service";
import DeveloperNavbar from "../components/DeveloperNavbar";

interface BookmarkItem {
  bookmark_id: string;
  job_id: string;
  job_title: string;
  already_applied: boolean;
  created_at: string;
}

const FILTERS = [
  { key: "all", label: "All" },
  { key: "to_apply", label: "To apply" },
  { key: "applied", label: "Applied" },
] as const;
type Filter = typeof FILTERS[number]["key"];
type SortKey = "newest" | "oldest";

const EMPTY_COPY: Record<Filter, { title: string; body: string }> = {
  all:      { title: "No saved jobs yet",       body: "Bookmark jobs from your feed and they will be kept here for later." },
  to_apply: { title: "Nothing left to apply to", body: "Every job you saved has already been applied to." },
  applied:  { title: "No applied jobs here",    body: "Saved jobs you apply to will show up in this tab." },
};

// ── Helpers ───────────────────────────────────────────────────────────────────
const AVATAR_TINTS = ["#E5542F", "#10b981", "#3b82f6", "#8b5cf6", "#d97706", "#ec4899"];

function tintFor(text: string) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return AVATAR_TINTS[hash % AVATAR_TINTS.length];
}

// First visible letter or digit; skips spaces and stray symbols so the avatar
// never renders blank. Returns null if there is none.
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

function SkeletonCard() {
  return (
    <div className="an-card bk-card bk-sk-card">
      <div className="bk-sk" style={{ width: 48, height: 48, borderRadius: 15, flexShrink: 0 }} />
      <div style={{ flex: 1 }}>
        <div className="bk-sk" style={{ height: 14, width: "66%" }} />
        <div className="bk-sk" style={{ height: 12, width: "34%", marginTop: 10 }} />
      </div>
      <div className="bk-sk" style={{ height: 24, width: 64 }} />
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function BookmarksPage() {
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [query, setQuery] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const data = await getBookmarks();
        setBookmarks(data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  const counts: Record<Filter, number> = {
    all: bookmarks.length,
    to_apply: bookmarks.filter((b) => !b.already_applied).length,
    applied: bookmarks.filter((b) => b.already_applied).length,
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...bookmarks]
      .filter((b) => {
        if (q && !b.job_title.toLowerCase().includes(q)) return false;
        if (filter === "to_apply") return !b.already_applied;
        if (filter === "applied") return b.already_applied;
        return true;
      })
      .sort((a, b) => {
        const diff = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        return sort === "newest" ? diff : -diff;
      });
  }, [bookmarks, filter, sort, query]);

  return (
    <div className="bk">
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

        /* ================= THIS PAGE: saved jobs ================= */
        .bk { min-height: 100vh; width: 100%; background: var(--gray1); }
        .bk-main { width: 100%; padding: 40px 18px 72px; }
        .bk-col { width: 100%; max-width: 760px; margin: 0 auto; min-width: 0; }
        @media (min-width: 768px) {
          .bk { display: flex; }
          .bk-main { flex: 1; min-width: 0; display: flex; justify-content: center; padding: 48px 28px 80px; }
        }
        .bk-head { margin-bottom: 22px; }
        .bk-head h1 { font-size: 30px; font-weight: 700; letter-spacing: -.03em; line-height: 1.15; }
        .bk-head p { font-size: 16px; color: var(--gray4); margin-top: 4px; }

        .bk-search { position: relative; margin-bottom: 14px; }
        .bk-search > svg { position: absolute; left: 18px; top: 50%; transform: translateY(-50%); color: var(--gray4); pointer-events: none; }
        .bk-search input { width: 100%; height: 56px; padding: 0 52px; border: 0; border-radius: 18px; background: #fff; box-shadow: var(--sh-0);
          font-family: var(--font); font-size: 16px; font-weight: 500; color: var(--ink); outline: none; transition: box-shadow .2s; }
        .bk-search input::placeholder { color: var(--gray3); font-weight: 400; }
        .bk-search input:focus { box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .bk-clear { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); width: 32px; height: 32px; border-radius: 50%; border: 0;
          background: var(--gray1); color: var(--gray4); display: grid; place-items: center; cursor: pointer; }
        .bk-clear:hover { background: var(--gray2); color: var(--ink); }

        .bk-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
        .bk-tabs { display: flex; gap: 8px; }
        .bk-tab { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 42px; padding: 0 16px; border: 0; border-radius: 999px;
          background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2); font-family: var(--font); font-size: 15px; font-weight: 600; color: var(--ink);
          cursor: pointer; white-space: nowrap; transition: background .2s, color .2s; }
        .bk-tab:hover { box-shadow: inset 0 0 0 1.5px var(--gray3); }
        .bk-tab em { font-style: normal; display: inline-grid; place-items: center; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 999px;
          background: var(--gray1); color: var(--gray4); font-size: 12.5px; font-weight: 800; }
        .bk-tab.on { background: var(--ink); color: #fff; box-shadow: none; }
        .bk-tab.on em { background: rgba(255,255,255,.18); color: #fff; }
        .bk-seg { display: flex; gap: 2px; padding: 3px; border-radius: 999px; background: #fff; box-shadow: var(--sh-0); flex-shrink: 0; }
        .bk-seg button { height: 32px; padding: 0 12px; border: 0; border-radius: 999px; background: none; font-family: var(--font); font-size: 13.5px; font-weight: 700; color: var(--gray4); cursor: pointer; white-space: nowrap; }
        .bk-seg button.on { background: var(--ink); color: #fff; }

        .bk-list { display: flex; flex-direction: column; gap: 12px; }
        .bk-card { display: flex; align-items: center; gap: 16px; padding: 18px 20px; text-decoration: none; color: var(--ink); border-radius: 22px;
          transition: box-shadow .2s, transform .2s var(--ease); }
        a.bk-card { animation: bkUp .4s var(--ease) both; }
        a.bk-card:hover { transform: translateY(-1px); box-shadow: var(--sh-2); }
        a.bk-card:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
        @keyframes bkUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
        .bk-av { width: 48px; height: 48px; border-radius: 15px; display: grid; place-items: center; flex-shrink: 0; font-size: 18px; font-weight: 800; }
        .bk-info { flex: 1; min-width: 0; }
        .bk-title { font-size: 17px; font-weight: 700; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .bk-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; margin-top: 8px; }
        .bk-pill { display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 10px; border-radius: 8px; font-size: 13px; font-weight: 700; }
        .bk-pill.done { background: #E7F8F0; color: #047857; }
        .bk-pill.todo { background: #FFF1DC; color: #B45309; }
        .bk-when { display: inline-flex; align-items: center; gap: 5px; font-size: 13.5px; color: var(--gray4); }
        .bk-chev { color: var(--gray3); flex-shrink: 0; transition: transform .2s var(--ease), color .2s; }
        a.bk-card:hover .bk-chev { transform: translateX(2px); color: var(--ink); }

        .bk-empty { padding: 48px 24px; text-align: center; }
        .bk-empty-ico { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; margin: 0 auto 16px; background: var(--gray1); color: var(--ink); }
        .bk-empty b { display: block; font-size: 17px; font-weight: 700; }
        .bk-empty p { font-size: 15px; color: var(--gray4); margin-top: 4px; }

        .bk-sk-card { box-shadow: var(--sh-0); }
        .bk-sk { border-radius: 999px; background: linear-gradient(90deg, var(--gray1) 25%, #EFE9E2 50%, var(--gray1) 75%); background-size: 200% 100%; animation: bkShim 1.2s linear infinite; }
        @keyframes bkShim { from { background-position: 200% 0; } to { background-position: -200% 0; } }

        @media (max-width: 640px) {
          .bk-main { padding: 24px 16px 64px; }
          .bk-head h1 { font-size: 26px; }
          .bk-head p { font-size: 15.5px; }
          .bk-search input { height: 52px; border-radius: 16px; }
          .bk-seg { display: none; }
          .bk-tabs { width: 100%; gap: 6px; }
          .bk-tab { flex: 1; padding: 0 8px; gap: 6px; height: 40px; font-size: 14px; }
          .bk-tab em { min-width: 20px; height: 20px; font-size: 11.5px; padding: 0 5px; }
          .bk-card { padding: 14px 14px; gap: 12px; border-radius: 20px; }
          .bk-av { width: 44px; height: 44px; border-radius: 13px; font-size: 17px; }
          .bk-title { font-size: 16px; }
        }
      `}</style>

      <DeveloperNavbar />

      <main className="bk-main">
        <div className="bk-col">
          {/* Header */}
          <div className="bk-head">
            <h1>Saved Jobs</h1>
            <p>
              {loading
                ? "Loading your saved jobs…"
                : bookmarks.length === 0
                ? "Jobs you bookmark will be kept here."
                : `${counts.all} saved, ${counts.to_apply} still to apply to.`}
            </p>
          </div>

          {/* Search + tabs + sort (hidden when there is nothing saved) */}
          {!loading && bookmarks.length > 0 && (
            <>
              <div className="bk-search">
                <Search size={20} strokeWidth={2.2} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search your saved jobs by title"
                  aria-label="Search saved jobs by title"
                />
                {query && (
                  <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="bk-clear">
                    <X size={16} strokeWidth={2.4} />
                  </button>
                )}
              </div>

              <div className="bk-bar">
                <div className="bk-tabs">
                  {FILTERS.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setFilter(tab.key)}
                      className={`bk-tab${filter === tab.key ? " on" : ""}`}
                    >
                      {tab.label}
                      <em>{counts[tab.key]}</em>
                    </button>
                  ))}
                </div>

                <div className="bk-seg">
                  {([
                    { key: "newest", label: "Newest" },
                    { key: "oldest", label: "Oldest" },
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
            </>
          )}

          {/* List */}
          {loading ? (
            <div className="bk-list">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : visible.length === 0 ? (
            <div className="an-card bk-empty">
              <div className="bk-empty-ico">
                <Bookmark size={24} strokeWidth={2.1} />
              </div>
              {query ? (
                <>
                  <b>No matching saved jobs</b>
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
            <div className="bk-list">
              {visible.map((b, index) => {
                const tint = tintFor(b.job_title);
                return (
                  <Link
                    key={b.bookmark_id}
                    href={`/feed?job=${b.job_id}`}
                    className="an-card bk-card"
                    style={{ animationDelay: `${Math.min(index, 6) * 45}ms` }}
                  >
                    <div className="bk-av" style={{ background: `${tint}1A`, color: tint }}>
                      {initialOf(b.job_title) ?? <Briefcase size={20} strokeWidth={2.1} />}
                    </div>

                    <div className="bk-info">
                      <p className="bk-title">{b.job_title}</p>
                      <div className="bk-meta">
                        {b.already_applied ? (
                          <span className="bk-pill done">
                            <CheckCircle2 size={13} strokeWidth={2.4} />
                            Applied
                          </span>
                        ) : (
                          <span className="bk-pill todo">
                            <Bookmark size={13} strokeWidth={2.4} />
                            Not applied yet
                          </span>
                        )}
                        <span
                          className="bk-when"
                          title={new Date(b.created_at).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        >
                          <Clock size={13} strokeWidth={2.2} />
                          Saved {timeAgo(b.created_at)}
                        </span>
                      </div>
                    </div>

                    <ChevronRight className="bk-chev" size={20} strokeWidth={2.4} />
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}