import React from "react";
import { Sparkles, CalendarDays, Clock } from "lucide-react";

export interface BlogArticleData {
  title: string;
  content: string;
  published_at: string;
}

export function readingTime(content: string) {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

// Light formatting for plain-text content: blank lines separate blocks,
// "#" / "##" / "###" lines become headings, "-" / "*" lines become bullet
// lists and "1." lines become numbered lists. Anything else is a paragraph.
// (The look of these blocks lives in BLOG_ARTICLE_CSS below.)
export function renderContent(content: string) {
  const blocks = content.replace(/\r\n/g, "\n").trim().split(/\n{2,}/);

  return blocks.map((block, i) => {
    const lines = block.split("\n");
    // Each block fades in a beat after the one before it.
    const order = { "--i": Math.min(i, 10) } as React.CSSProperties;

    const heading = lines.length === 1 ? block.match(/^#{1,3}\s+(.+)$/) : null;
    if (heading) {
      return (
        <h2 key={i} className="ba-h2" style={order}>
          {heading[1]}
        </h2>
      );
    }

    if (lines.every((l) => /^\s*[-*•]\s+/.test(l))) {
      return (
        <ul key={i} className="ba-list" style={order}>
          {lines.map((l, j) => (
            <li key={j} className="ba-li">
              <span className="ba-dot" aria-hidden="true" />
              <span className="ba-li-t">{l.replace(/^\s*[-*•]\s+/, "")}</span>
            </li>
          ))}
        </ul>
      );
    }

    if (lines.every((l) => /^\s*\d+[.)]\s+/.test(l))) {
      return (
        <ol key={i} className="ba-list" style={order}>
          {lines.map((l, j) => (
            <li key={j} className="ba-li">
              <span className="ba-num" aria-hidden="true">
                {j + 1}
              </span>
              <span className="ba-li-t">{l.replace(/^\s*\d+[.)]\s+/, "")}</span>
            </li>
          ))}
        </ol>
      );
    }

    return (
      <p key={i} className={`ba-p${i === 0 ? " ba-lead" : ""}`} style={order}>
        {block}
      </p>
    );
  });
}

// Styles for the article and for everything renderContent() outputs.
// Colours and font come from the Antyl UI kit, with fallbacks so the
// article still looks right on a page that doesn't load the kit.
export const BLOG_ARTICLE_CSS = `
  .ba, .ba * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); }

  .ba { width: 100%; min-width: 0; overflow: hidden; border-radius: 28px; background: #fff; color: var(--ink, #1A1A1A);
    box-shadow: 0 1px 3px rgba(17,17,26,.06), 0 12px 26px -14px rgba(17,17,26,.3); animation: baCard .55s cubic-bezier(.22, 1, .36, 1) both; }

  /* Header */
  .ba-head { position: relative; isolation: isolate; overflow: hidden; padding: 44px 48px 34px; background: linear-gradient(160deg, #FFF8ED 0%, #FFEEE3 60%, #FFE6D6 100%);
    border-bottom: 1px solid #FBE3D6; }
  .ba-blob { position: absolute; z-index: -1; border-radius: 50%; pointer-events: none; }
  .ba-blob.one { right: -44px; top: -54px; width: 190px; height: 190px; background: rgba(255,107,77,.12); animation: baFloat 9s ease-in-out infinite alternate; }
  .ba-blob.two { right: 96px; bottom: -64px; width: 136px; height: 136px; background: rgba(255,179,71,.2); animation: baFloat 11s ease-in-out infinite alternate-reverse; }
  .ba-dots { position: absolute; z-index: -1; right: 0; top: 0; width: 46%; height: 100%; opacity: .5; pointer-events: none;
    background-image: radial-gradient(rgba(255,107,77,.32) 1.2px, transparent 1.5px); background-size: 18px 18px;
    -webkit-mask-image: linear-gradient(90deg, transparent, #000 60%); mask-image: linear-gradient(90deg, transparent, #000 60%); }
  .ba-chip { display: inline-flex; align-items: center; gap: 7px; min-height: 34px; margin-bottom: 20px; padding: 0 14px 0 12px; border-radius: 99px; background: #fff;
    box-shadow: 0 0 0 1px #FBE3D6, 0 4px 12px -6px rgba(255,107,77,.45); color: var(--coral, #FF6B4D); font-size: 14px; font-weight: 700; animation: baUp .5s cubic-bezier(.22, 1, .36, 1) .08s both; }
  .ba-chip svg { width: 16px; height: 16px; flex: none; animation: baTwinkle 2.8s ease-in-out infinite; }
  .ba-title { max-width: 20em; font-size: clamp(30px, 3.6vw, 44px); font-weight: 600; line-height: 1.08; letter-spacing: -.035em; text-wrap: balance; overflow-wrap: anywhere;
    animation: baUp .6s cubic-bezier(.22, 1, .36, 1) .14s both; }
  .ba-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 22px; animation: baUp .6s cubic-bezier(.22, 1, .36, 1) .22s both; }
  .ba-meta span { display: inline-flex; align-items: center; gap: 7px; min-height: 34px; padding: 0 13px; border-radius: 99px; background: rgba(255,255,255,.75);
    box-shadow: inset 0 0 0 1px #F3E3D8; font-size: 14.5px; font-weight: 600; color: var(--gray4, #6B6560); }
  .ba-meta svg { width: 15px; height: 15px; flex: none; color: var(--coral, #FF6B4D); }

  /* Body */
  .ba-body { max-width: 720px; padding: 40px 48px 48px; }
  .ba-body > * { animation: baUp .55s cubic-bezier(.22, 1, .36, 1) both; animation-delay: calc(.28s + var(--i, 0) * 60ms); }
  .ba-p { margin: 0 0 22px; font-size: 17px; line-height: 1.75; color: var(--gray4, #6B6560); white-space: pre-line; overflow-wrap: anywhere; }
  .ba-p.ba-lead { font-size: 19.5px; line-height: 1.65; color: #3D3935; }
  .ba-body > :first-child { margin-top: 0; }
  .ba-body > :last-child { margin-bottom: 0; }
  .ba-h2 { position: relative; margin: 40px 0 14px; padding-left: 16px; font-size: clamp(22px, 2.2vw, 28px); font-weight: 600; line-height: 1.2; letter-spacing: -.025em;
    color: var(--ink, #1A1A1A); overflow-wrap: anywhere; }
  .ba-h2::before { content: ''; position: absolute; left: 0; top: .2em; bottom: .2em; width: 4px; border-radius: 4px; background: linear-gradient(var(--coral, #FF6B4D), var(--amber, #FFB347)); }
  .ba-list { display: grid; gap: 12px; margin: 0 0 24px; padding: 0; list-style: none; }
  .ba-li { display: flex; align-items: flex-start; gap: 12px; font-size: 17px; line-height: 1.65; color: var(--gray4, #6B6560); }
  .ba-li-t { min-width: 0; overflow-wrap: anywhere; }
  .ba-dot { width: 8px; height: 8px; margin-top: .65em; flex: none; border-radius: 50%; background: var(--coral, #FF6B4D); box-shadow: 0 0 0 4px #FFF1EA; }
  .ba-num { width: 28px; height: 28px; margin-top: .05em; flex: none; display: grid; place-items: center; border-radius: 50%; background: #FFF1EA; color: var(--coral, #FF6B4D);
    font-size: 13.5px; font-weight: 700; font-variant-numeric: tabular-nums; }

  @keyframes baCard { from { opacity: 0; transform: translateY(14px); } }
  @keyframes baUp { from { opacity: 0; transform: translateY(12px); } }
  @keyframes baFloat { from { transform: translate(0, 0); } to { transform: translate(-14px, 10px); } }
  @keyframes baTwinkle { 0%, 100% { transform: scale(1) rotate(0deg); } 50% { transform: scale(1.18) rotate(12deg); } }
  @media (prefers-reduced-motion: reduce) {
    .ba, .ba *, .ba *::before { animation: none !important; }
  }

  @media (max-width: 900px) {
    .ba-head { padding: 36px 32px 28px; }
    .ba-body { padding: 32px 32px 40px; }
  }
  @media (max-width: 640px) {
    .ba { border-radius: 22px; }
    .ba-head { padding: 26px 18px 22px; }
    .ba-blob.one { width: 140px; height: 140px; right: -50px; top: -60px; }
    .ba-blob.two { width: 100px; height: 100px; right: 40px; bottom: -58px; }
    .ba-dots { width: 60%; }
    .ba-chip { margin-bottom: 16px; font-size: 13px; min-height: 32px; }
    .ba-title { font-size: 28px; line-height: 1.12; }
    .ba-meta { margin-top: 18px; }
    .ba-meta span { font-size: 13.5px; min-height: 32px; padding: 0 11px; }
    .ba-body { padding: 24px 18px 30px; }
    .ba-p { font-size: 16.5px; line-height: 1.7; margin-bottom: 18px; }
    .ba-p.ba-lead { font-size: 18px; }
    .ba-h2 { margin-top: 32px; font-size: 22px; padding-left: 14px; }
    .ba-li { font-size: 16.5px; }
  }
  @media (max-width: 380px) {
    .ba-title { font-size: 25px; }
  }
`;

export default function BlogArticle({ blog }: { blog: BlogArticleData }) {
  return (
    <article className="ba">
      <style>{BLOG_ARTICLE_CSS}</style>
      <header className="ba-head">
        <div aria-hidden className="ba-blob one" />
        <div aria-hidden className="ba-blob two" />
        <div aria-hidden className="ba-dots" />

        <span className="ba-chip">
          <Sparkles />
          Weekly roundup
        </span>

        <h1 className="ba-title">{blog.title}</h1>

        <div className="ba-meta">
          <span title={new Date(blog.published_at).toLocaleString("en-IN")}>
            <CalendarDays />
            {new Date(blog.published_at).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
          <span>
            <Clock />
            {readingTime(blog.content)} min read
          </span>
        </div>
      </header>

      <div className="ba-body">{renderContent(blog.content)}</div>
    </article>
  );
}