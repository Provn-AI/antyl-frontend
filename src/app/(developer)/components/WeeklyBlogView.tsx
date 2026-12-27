"use client";

import React from "react";
import { useEffect, useState } from "react";
import { Sparkles, CalendarDays, Clock, CalendarClock } from "lucide-react";
import { getActiveBlog } from "@/services/weeklyQuestion.service";

interface WeeklyBlog {
  id: string;
  title: string;
  content: string;
  published_at: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function readingTime(content: string) {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

// Light formatting for plain-text content: blank lines separate blocks,
// "#" / "##" / "###" lines become headings, "-" / "*" lines become bullet
// lists and "1." lines become numbered lists. Anything else is a paragraph
// (single line breaks inside a paragraph are kept).
function renderContent(content: string) {
  const blocks = content.replace(/\r\n/g, "\n").trim().split(/\n{2,}/);

  return blocks.map((block, i) => {
    const lines = block.split("\n");
    // Each block fades in a beat after the one before it.
    const order = { "--i": Math.min(i, 10) } as React.CSSProperties;

    const heading = lines.length === 1 ? block.match(/^#{1,3}\s+(.+)$/) : null;
    if (heading) {
      return (
        <h2 key={i} className="wb-h2" style={order}>
          {heading[1]}
        </h2>
      );
    }

    if (lines.every((l) => /^\s*[-*•]\s+/.test(l))) {
      return (
        <ul key={i} className="wb-list" style={order}>
          {lines.map((l, j) => (
            <li key={j} className="wb-li">
              <span className="wb-dot" aria-hidden="true" />
              <span className="wb-li-t">{l.replace(/^\s*[-*•]\s+/, "")}</span>
            </li>
          ))}
        </ul>
      );
    }

    if (lines.every((l) => /^\s*\d+[.)]\s+/.test(l))) {
      return (
        <ol key={i} className="wb-list" style={order}>
          {lines.map((l, j) => (
            <li key={j} className="wb-li">
              <span className="wb-num" aria-hidden="true">
                {j + 1}
              </span>
              <span className="wb-li-t">{l.replace(/^\s*\d+[.)]\s+/, "")}</span>
            </li>
          ))}
        </ol>
      );
    }

    return (
      <p key={i} className={`wb-p${i === 0 ? " wb-lead" : ""}`} style={order}>
        {block}
      </p>
    );
  });
}

// ── Looks ─────────────────────────────────────────────────────────────────────
// Colours and font come from the Antyl UI kit, with fallbacks so the card
// also looks right on a page that doesn't load the kit.
const WEEKLY_BLOG_CSS = `
  .wb, .wb * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); }
  .wb button { font-family: inherit; }

  .wb { position: relative; width: 100%; min-width: 0; overflow: hidden; border-radius: 28px; background: #fff; color: var(--ink, #1A1A1A);
    box-shadow: 0 1px 3px rgba(17,17,26,.06), 0 12px 26px -14px rgba(17,17,26,.3); animation: wbCard .55s cubic-bezier(.22, 1, .36, 1) both; }

  /* Header */
  .wb-head { position: relative; isolation: isolate; overflow: hidden; padding: 44px 48px 34px; background: linear-gradient(160deg, #FFF8ED 0%, #FFEEE3 60%, #FFE6D6 100%);
    border-bottom: 1px solid #FBE3D6; }
  .wb-blob { position: absolute; z-index: -1; border-radius: 50%; pointer-events: none; }
  .wb-blob.one { right: -44px; top: -54px; width: 190px; height: 190px; background: rgba(255,107,77,.12); animation: wbFloat 9s ease-in-out infinite alternate; }
  .wb-blob.two { right: 96px; bottom: -64px; width: 136px; height: 136px; background: rgba(255,179,71,.2); animation: wbFloat 11s ease-in-out infinite alternate-reverse; }
  .wb-dots { position: absolute; z-index: -1; right: 0; top: 0; width: 46%; height: 100%; opacity: .5; pointer-events: none;
    background-image: radial-gradient(rgba(255,107,77,.32) 1.2px, transparent 1.5px); background-size: 18px 18px;
    -webkit-mask-image: linear-gradient(90deg, transparent, #000 60%); mask-image: linear-gradient(90deg, transparent, #000 60%); }
  .wb-chip { display: inline-flex; align-items: center; gap: 7px; min-height: 34px; margin-bottom: 20px; padding: 0 14px 0 12px; border-radius: 99px; background: #fff;
    box-shadow: 0 0 0 1px #FBE3D6, 0 4px 12px -6px rgba(255,107,77,.45); color: var(--coral, #FF6B4D); font-size: 14px; font-weight: 700;
    animation: wbUp .5s cubic-bezier(.22, 1, .36, 1) .08s both; }
  .wb-chip svg { width: 16px; height: 16px; flex: none; animation: wbTwinkle 2.8s ease-in-out infinite; }
  .wb-live { width: 7px; height: 7px; border-radius: 50%; background: var(--coral, #FF6B4D); box-shadow: 0 0 0 0 rgba(255,107,77,.5); animation: wbPulse 2s ease-out infinite; }
  .wb-title { max-width: 20em; font-size: clamp(30px, 3.6vw, 44px); font-weight: 600; line-height: 1.08; letter-spacing: -.035em; text-wrap: balance; overflow-wrap: anywhere;
    animation: wbUp .6s cubic-bezier(.22, 1, .36, 1) .14s both; }
  .wb-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 22px; animation: wbUp .6s cubic-bezier(.22, 1, .36, 1) .22s both; }
  .wb-pill { display: inline-flex; align-items: center; gap: 7px; min-height: 34px; padding: 0 13px; border-radius: 99px; background: rgba(255,255,255,.75);
    box-shadow: inset 0 0 0 1px #F3E3D8; font-size: 14.5px; font-weight: 600; color: var(--gray4, #6B6560); }
  .wb-pill svg { width: 15px; height: 15px; flex: none; color: var(--coral, #FF6B4D); }
  .wb-ago { font-weight: 500; color: var(--gray3, #B0A89E); }

  /* Body */
  .wb-body { padding: 40px 48px 36px; }
  .wb-text { max-width: 640px; }
  .wb-text > * { animation: wbUp .55s cubic-bezier(.22, 1, .36, 1) both; animation-delay: calc(.28s + var(--i, 0) * 60ms); }
  .wb-p { margin: 0 0 22px; font-size: 17px; line-height: 1.75; color: var(--gray4, #6B6560); white-space: pre-line; overflow-wrap: anywhere; }
  .wb-p.wb-lead { font-size: 19.5px; line-height: 1.65; color: #3D3935; }
  .wb-text > :first-child { margin-top: 0; }
  .wb-text > :last-child { margin-bottom: 0; }
  .wb-h2 { position: relative; margin: 40px 0 14px; padding-left: 16px; font-size: clamp(22px, 2.2vw, 28px); font-weight: 600; line-height: 1.2; letter-spacing: -.025em;
    color: var(--ink, #1A1A1A); overflow-wrap: anywhere; }
  .wb-h2::before { content: ''; position: absolute; left: 0; top: .2em; bottom: .2em; width: 4px; border-radius: 4px; background: linear-gradient(var(--coral, #FF6B4D), var(--amber, #FFB347)); }
  .wb-list { display: grid; gap: 12px; margin: 0 0 24px; padding: 0; list-style: none; }
  .wb-li { display: flex; align-items: flex-start; gap: 12px; font-size: 17px; line-height: 1.65; color: var(--gray4, #6B6560); }
  .wb-li-t { min-width: 0; overflow-wrap: anywhere; }
  .wb-dot { width: 8px; height: 8px; margin-top: .65em; flex: none; border-radius: 50%; background: var(--coral, #FF6B4D); box-shadow: 0 0 0 4px #FFF1EA; }
  .wb-num { width: 28px; height: 28px; margin-top: .05em; flex: none; display: grid; place-items: center; border-radius: 50%; background: #FFF1EA; color: var(--coral, #FF6B4D);
    font-size: 13.5px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .wb-end { display: flex; align-items: center; gap: 12px; margin-top: 40px; padding: 16px 18px; border-radius: 18px; background: #FFF8ED; box-shadow: inset 0 0 0 1px #F7E6DA;
    animation: wbUp .55s cubic-bezier(.22, 1, .36, 1) .6s both; }
  .wb-end-ico { width: 38px; height: 38px; display: grid; place-items: center; flex: none; border-radius: 12px; background: #fff; color: var(--coral, #FF6B4D); box-shadow: 0 0 0 1px #FBE3D6; }
  .wb-end-ico svg { width: 17px; height: 17px; }
  .wb-end p { font-size: 15px; line-height: 1.45; font-weight: 500; color: var(--gray4, #6B6560); }

  /* Loading placeholder */
  .wb-bar { display: block; border-radius: 99px; background: linear-gradient(90deg, #F1ECE6 0%, #F8F5F0 40%, #F1ECE6 80%); background-size: 220% 100%; animation: wbShimmer 1.4s linear infinite; }
  .wb-head .wb-bar { background: linear-gradient(90deg, rgba(255,255,255,.75) 0%, #fff 40%, rgba(255,255,255,.75) 80%); background-size: 220% 100%; }
  .wb-sk-body { display: grid; gap: 14px; padding: 40px 48px 48px; }
  .wb-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

  /* Error and empty */
  .wb-msg { display: grid; justify-items: center; padding: 64px 24px 68px; text-align: center; isolation: isolate; }
  .wb-msg.is-empty { padding: 76px 24px 80px; }
  .wb-glow { position: absolute; z-index: -1; left: 50%; top: -90px; width: 320px; height: 320px; margin-left: -160px; border-radius: 50%; pointer-events: none;
    background: radial-gradient(circle, rgba(255,179,71,.32), rgba(255,107,77,.12) 45%, transparent 70%); animation: wbBreathe 6s ease-in-out infinite; }
  .wb-ico { width: 60px; height: 60px; margin-bottom: 18px; display: grid; place-items: center; border-radius: 20px; background: #FFF1EA; color: var(--coral, #FF6B4D);
    animation: wbPop .55s cubic-bezier(.34, 1.56, .64, 1) .15s both; }
  .wb-ico svg { width: 26px; height: 26px; }
  .wb-ico.big { width: 68px; height: 68px; border-radius: 22px; background: #fff; box-shadow: 0 0 0 1px #FBE3D6, 0 12px 26px -14px rgba(255,107,77,.6);
    animation: wbPop .55s cubic-bezier(.34, 1.56, .64, 1) .15s both, wbBob 4s ease-in-out .7s infinite; }
  .wb-ico.big svg { width: 30px; height: 30px; }
  .wb-msg h2 { font-size: 22px; font-weight: 700; letter-spacing: -.02em; line-height: 1.25; }
  .wb-msg h2.big { font-size: 28px; font-weight: 600; letter-spacing: -.03em; }
  .wb-msg p { max-width: 24em; margin-top: 8px; font-size: 16px; line-height: 1.55; color: var(--gray4, #6B6560); overflow-wrap: anywhere; }
  .wb-retry { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; margin-top: 22px; padding: 0 26px; border: 0; border-radius: 99px;
    background: var(--coral, #FF6B4D); color: #fff; font-size: 16px; font-weight: 600; cursor: pointer; box-shadow: 0 12px 24px -12px rgba(255,107,77,.85);
    transition: background .2s, transform .2s cubic-bezier(.22, 1, .36, 1); }
  .wb-retry:hover { background: var(--ink, #1A1A1A); box-shadow: none; }
  .wb-retry:active { transform: scale(.97); }
  .wb-retry:focus-visible { outline: none; box-shadow: 0 0 0 3px #fff, 0 0 0 5px var(--ink, #1A1A1A); }

  @keyframes wbCard { from { opacity: 0; transform: translateY(14px); } }
  @keyframes wbUp { from { opacity: 0; transform: translateY(12px); } }
  @keyframes wbPop { from { opacity: 0; transform: scale(.6) rotate(-10deg); } }
  @keyframes wbBob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
  @keyframes wbFloat { from { transform: translate(0, 0); } to { transform: translate(-14px, 10px); } }
  @keyframes wbTwinkle { 0%, 100% { transform: scale(1) rotate(0deg); } 50% { transform: scale(1.18) rotate(12deg); } }
  @keyframes wbPulse { 0% { box-shadow: 0 0 0 0 rgba(255,107,77,.5); } 80%, 100% { box-shadow: 0 0 0 7px rgba(255,107,77,0); } }
  @keyframes wbBreathe { 0%, 100% { transform: scale(1); opacity: .9; } 50% { transform: scale(1.08); opacity: 1; } }
  @keyframes wbShimmer { from { background-position: 120% 0; } to { background-position: -120% 0; } }
  @media (prefers-reduced-motion: reduce) {
    .wb, .wb * { animation: none !important; }
  }

  @media (max-width: 900px) {
    .wb-head { padding: 36px 32px 28px; }
    .wb-body, .wb-sk-body { padding: 32px 32px 32px; }
  }
  @media (max-width: 640px) {
    .wb { border-radius: 22px; }
    .wb-head { padding: 26px 18px 22px; }
    .wb-blob.one { width: 140px; height: 140px; right: -50px; top: -60px; }
    .wb-blob.two { width: 100px; height: 100px; right: 40px; bottom: -58px; }
    .wb-dots { width: 60%; }
    .wb-chip { margin-bottom: 16px; font-size: 13px; min-height: 32px; }
    .wb-title { font-size: 28px; line-height: 1.12; }
    .wb-meta { margin-top: 18px; }
    .wb-pill { font-size: 13.5px; min-height: 32px; padding: 0 11px; }
    .wb-body, .wb-sk-body { padding: 24px 18px 24px; }
    .wb-p { font-size: 16.5px; line-height: 1.7; margin-bottom: 18px; }
    .wb-p.wb-lead { font-size: 18px; }
    .wb-h2 { margin-top: 32px; font-size: 22px; padding-left: 14px; }
    .wb-li { font-size: 16.5px; }
    .wb-end { margin-top: 30px; padding: 14px; }
    .wb-end p { font-size: 14.5px; }
    .wb-msg { padding: 48px 20px 52px; }
    .wb-msg.is-empty { padding: 56px 20px 60px; }
    .wb-msg h2 { font-size: 20px; }
    .wb-msg h2.big { font-size: 24px; }
    .wb-msg p { font-size: 15.5px; }
    .wb-retry { width: 100%; max-width: 280px; }
  }
  @media (max-width: 380px) {
    .wb-title { font-size: 25px; }
  }
`;

// ── Component ─────────────────────────────────────────────────────────────────
export default function WeeklyBlogView() {
  const [blog, setBlog] = useState<WeeklyBlog | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailed(false);
    getActiveBlog()
      .then((data) => {
        if (alive) setBlog(data);
      })
      .catch((err) => {
        console.error(err);
        if (alive) setFailed(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  const styles = <style>{WEEKLY_BLOG_CSS}</style>;

  if (loading) {
    return (
      <div className="wb" aria-busy="true">
        {styles}
        <span className="wb-sr">Loading this week&apos;s roundup</span>
        <div className="wb-head" aria-hidden="true">
          <span className="wb-bar" style={{ width: 112, height: 34, marginBottom: 22 }} />
          <span className="wb-bar" style={{ width: "80%", height: 34 }} />
          <span className="wb-bar" style={{ width: "40%", height: 34, marginTop: 12 }} />
        </div>
        <div className="wb-sk-body" aria-hidden="true">
          <span className="wb-bar" style={{ width: "100%", height: 14 }} />
          <span className="wb-bar" style={{ width: "92%", height: 14 }} />
          <span className="wb-bar" style={{ width: "80%", height: 14 }} />
          <span className="wb-bar" style={{ width: "100%", height: 14, marginTop: 18 }} />
          <span className="wb-bar" style={{ width: "75%", height: 14 }} />
        </div>
      </div>
    );
  }

  if (failed) {
    return (
      <div className="wb wb-msg" role="alert">
        {styles}
        <div className="wb-ico">
          <Sparkles />
        </div>
        <h2>Could not load this week&apos;s roundup</h2>
        <p>
          There was a connection problem. Please try again.
        </p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)} className="wb-retry">
          Try again
        </button>
      </div>
    );
  }

  if (!blog) {
    return (
      <div className="wb wb-msg is-empty">
        {styles}
        <div aria-hidden className="wb-glow" />
        <div className="wb-ico big" aria-hidden="true">
          <CalendarClock />
        </div>
        <h2 className="big">Nothing here yet</h2>
        <p>
          Check back Monday - this week community roundup will land here,
          fresh for 24 hours.
        </p>
      </div>
    );
  }

  return (
    <article className="wb">
      {styles}
      {/* Header */}
      <header className="wb-head">
        <div aria-hidden className="wb-blob one" />
        <div aria-hidden className="wb-blob two" />
        <div aria-hidden className="wb-dots" />

        <span className="wb-chip">
          <Sparkles />
          This week
          <span className="wb-live" aria-hidden="true" />
        </span>

        <h1 className="wb-title">{blog.title}</h1>

        <div className="wb-meta">
          <span className="wb-pill" title={new Date(blog.published_at).toLocaleString("en-IN")}>
            <CalendarDays />
            {new Date(blog.published_at).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
            <span className="wb-ago">({timeAgo(blog.published_at)})</span>
          </span>
          <span className="wb-pill">
            <Clock />
            {readingTime(blog.content)} min read
          </span>
        </div>
      </header>

      {/* Body */}
      <div className="wb-body">
        <div className="wb-text">{renderContent(blog.content)}</div>

        <div className="wb-end">
          <div className="wb-end-ico">
            <Sparkles />
          </div>
          <p>
            That&apos;s this week&apos;s roundup. A new one lands every Monday.
          </p>
        </div>
      </div>
    </article>
  );
}