"use client";

import React from "react";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, CalendarDays, Clock, ArrowRight, CalendarClock } from "lucide-react";
import { getBlogArchive, BlogSummary } from "@/services/weeklyQuestion.service";

const PAGE_SIZE = 10;

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Looks for the roundup list. Colours and font come from the Antyl UI kit, with fallbacks.
const BLOG_LIST_CSS = `
  .bl, .bl * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); }
  .bl { display: grid; gap: 28px; width: 100%; min-width: 0; color: var(--ink, #1A1A1A); }

  /* Latest roundup */
  .bl-latest { position: relative; isolation: isolate; display: block; overflow: hidden; padding: 40px 44px 34px; border-radius: 28px; color: inherit; text-decoration: none;
    background: linear-gradient(160deg, #FFF8ED 0%, #FFEEE3 60%, #FFE6D6 100%); box-shadow: 0 0 0 1px #FBE3D6, 0 12px 26px -16px rgba(255,107,77,.45);
    transition: transform .4s cubic-bezier(.22, 1, .36, 1), box-shadow .4s cubic-bezier(.22, 1, .36, 1); animation: blIn .55s cubic-bezier(.22, 1, .36, 1) both; }
  .bl-latest:hover { transform: translateY(-3px); box-shadow: 0 0 0 1px #F8D5C3, 0 26px 44px -22px rgba(255,107,77,.6); }
  .bl-latest:focus-visible { outline: none; box-shadow: 0 0 0 3px #fff, 0 0 0 5px var(--ink, #1A1A1A); }
  .bl-blob { position: absolute; z-index: -1; border-radius: 50%; pointer-events: none; transition: transform .6s cubic-bezier(.22, 1, .36, 1); }
  .bl-blob.one { right: -44px; top: -54px; width: 190px; height: 190px; background: rgba(255,107,77,.12); }
  .bl-blob.two { right: 110px; bottom: -70px; width: 140px; height: 140px; background: rgba(255,179,71,.2); }
  .bl-latest:hover .bl-blob.one { transform: scale(1.12); }
  .bl-latest:hover .bl-blob.two { transform: translate(-12px, -6px); }
  .bl-dots { position: absolute; z-index: -1; right: 0; top: 0; width: 46%; height: 100%; opacity: .5; pointer-events: none;
    background-image: radial-gradient(rgba(255,107,77,.32) 1.2px, transparent 1.5px); background-size: 18px 18px;
    -webkit-mask-image: linear-gradient(90deg, transparent, #000 60%); mask-image: linear-gradient(90deg, transparent, #000 60%); }
  .bl-chip { display: inline-flex; align-items: center; gap: 7px; min-height: 34px; margin-bottom: 18px; padding: 0 14px 0 12px; border-radius: 99px; background: #fff;
    box-shadow: 0 0 0 1px #FBE3D6, 0 4px 12px -6px rgba(255,107,77,.45); color: var(--coral, #FF6B4D); font-size: 14px; font-weight: 700; }
  .bl-chip svg { width: 16px; height: 16px; flex: none; animation: blTwinkle 2.8s ease-in-out infinite; }
  .bl-latest h2 { max-width: 22em; font-size: clamp(26px, 3vw, 38px); font-weight: 600; line-height: 1.1; letter-spacing: -.035em; text-wrap: balance; overflow-wrap: anywhere; }
  .bl-latest p { max-width: 40em; margin-top: 12px; font-size: 17.5px; line-height: 1.6; color: #4A4541; overflow-wrap: anywhere; }
  .bl-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 22px; }
  .bl-pill { display: inline-flex; align-items: center; gap: 7px; min-height: 34px; padding: 0 13px; border-radius: 99px; background: rgba(255,255,255,.75); box-shadow: inset 0 0 0 1px #F3E3D8;
    font-size: 14.5px; font-weight: 600; color: var(--gray4, #6B6560); }
  .bl-pill svg { width: 15px; height: 15px; flex: none; color: var(--coral, #FF6B4D); }
  .bl-read { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; margin-left: auto; padding: 0 18px; border-radius: 99px; background: var(--coral, #FF6B4D); color: #fff;
    font-size: 15px; font-weight: 600; box-shadow: 0 10px 20px -10px rgba(255,107,77,.9); transition: gap .3s cubic-bezier(.22, 1, .36, 1), background .2s; }
  .bl-read svg { width: 17px; height: 17px; }
  .bl-latest:hover .bl-read { gap: 10px; background: var(--ink, #1A1A1A); box-shadow: none; }

  /* Past roundups */
  .bl-past { animation: blIn .55s cubic-bezier(.22, 1, .36, 1) .08s both; }
  .bl-past-h { display: flex; align-items: center; gap: 12px; margin: 0 4px 12px; font-size: 16px; font-weight: 700; letter-spacing: -.01em; }
  .bl-past-h::after { content: ''; flex: 1; height: 1px; background: var(--gray2, #E8E4DF); }
  .bl-rows { overflow: hidden; border-radius: 24px; background: #fff; box-shadow: 0 1px 3px rgba(17,17,26,.06), 0 12px 26px -14px rgba(17,17,26,.3); }
  .bl-row { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 18px; padding: 20px 24px; color: inherit; text-decoration: none;
    transition: background .2s; animation: blIn .5s cubic-bezier(.22, 1, .36, 1) both; animation-delay: calc(.12s + var(--i, 0) * 50ms); }
  .bl-row + .bl-row { box-shadow: inset 0 1px 0 var(--gray1, #F1ECE6); }
  .bl-row:hover { background: #FFF8ED; }
  .bl-row:focus-visible { outline: none; background: #FFF8ED; box-shadow: inset 0 0 0 2px var(--ink, #1A1A1A); }
  .bl-row h4 { font-size: 19px; font-weight: 600; line-height: 1.25; letter-spacing: -.02em; overflow-wrap: anywhere; transition: color .2s; }
  .bl-row:hover h4 { color: var(--coral, #FF6B4D); }
  .bl-row p { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; margin-top: 6px; font-size: 15.5px; line-height: 1.55; color: var(--gray4, #6B6560);
    overflow-wrap: anywhere; }
  .bl-row-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; margin-top: 10px; font-size: 13.5px; font-weight: 600; color: var(--gray4, #6B6560); }
  .bl-row-meta span { display: inline-flex; align-items: center; gap: 6px; }
  .bl-row-meta svg { width: 14px; height: 14px; flex: none; color: var(--gray3, #B0A89E); }
  .bl-go { width: 40px; height: 40px; display: grid; place-items: center; flex: none; border-radius: 50%; background: var(--gray1, #F8F5F0); color: var(--gray4, #6B6560);
    transition: background .25s, color .25s, transform .35s cubic-bezier(.34, 1.56, .64, 1); }
  .bl-go svg { width: 18px; height: 18px; }
  .bl-row:hover .bl-go { background: var(--coral, #FF6B4D); color: #fff; transform: translateX(3px); }

  .bl-more-wrap { display: flex; justify-content: center; }
  .bl-more { display: inline-flex; align-items: center; justify-content: center; gap: 9px; min-height: 48px; padding: 0 26px; border: 0; border-radius: 99px; background: #fff;
    box-shadow: inset 0 0 0 1.5px #FBD9CB; color: var(--coral, #FF6B4D); font-family: inherit; font-size: 15.5px; font-weight: 600; cursor: pointer; transition: background .2s, box-shadow .2s, color .2s; }
  .bl-more:hover { background: #FFF1EA; box-shadow: inset 0 0 0 1.5px var(--coral, #FF6B4D); }
  .bl-more:focus-visible { outline: none; box-shadow: 0 0 0 3px #fff, 0 0 0 5px var(--ink, #1A1A1A); }
  .bl-more:disabled { background: var(--gray1, #F8F5F0); box-shadow: none; color: var(--gray4, #6B6560); cursor: default; }
  .bl-spin { width: 16px; height: 16px; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent; animation: blSpin .7s linear infinite; }

  /* Loading placeholder */
  .bl-bar { display: block; border-radius: 99px; background: linear-gradient(90deg, #F1ECE6 0%, #F8F5F0 40%, #F1ECE6 80%); background-size: 220% 100%; animation: blShimmer 1.4s linear infinite; }
  .bl-sk-latest { padding: 40px 44px 34px; border-radius: 28px; background: linear-gradient(160deg, #FFF8ED 0%, #FFEEE3 60%, #FFE6D6 100%); box-shadow: 0 0 0 1px #FBE3D6; }
  .bl-sk-latest .bl-bar { background: linear-gradient(90deg, rgba(255,255,255,.75) 0%, #fff 40%, rgba(255,255,255,.75) 80%); background-size: 220% 100%; }
  .bl-sk-row { display: grid; gap: 10px; padding: 22px 24px; }
  .bl-sk-row + .bl-sk-row { box-shadow: inset 0 1px 0 var(--gray1, #F1ECE6); }
  .bl-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

  /* Error and empty */
  .bl-msg { display: grid; justify-items: center; padding: 64px 24px 68px; border-radius: 28px; background: #fff; text-align: center;
    box-shadow: 0 1px 3px rgba(17,17,26,.06), 0 12px 26px -14px rgba(17,17,26,.3); animation: blIn .5s cubic-bezier(.22, 1, .36, 1) both; }
  .bl-ico { width: 60px; height: 60px; margin-bottom: 18px; display: grid; place-items: center; border-radius: 20px; background: #FFF1EA; color: var(--coral, #FF6B4D);
    animation: blPop .55s cubic-bezier(.34, 1.56, .64, 1) .15s both; }
  .bl-ico svg { width: 26px; height: 26px; }
  .bl-ico.big { width: 68px; height: 68px; border-radius: 22px; box-shadow: 0 0 0 1px #FBE3D6; animation: blPop .55s cubic-bezier(.34, 1.56, .64, 1) .15s both, blBob 4s ease-in-out .7s infinite; }
  .bl-ico.big svg { width: 30px; height: 30px; }
  .bl-msg h2 { font-size: 22px; font-weight: 700; letter-spacing: -.02em; line-height: 1.25; }
  .bl-msg h2.big { font-size: 28px; font-weight: 600; letter-spacing: -.03em; }
  .bl-msg p { max-width: 24em; margin-top: 8px; font-size: 16px; line-height: 1.55; color: var(--gray4, #6B6560); }
  .bl-retry { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; margin-top: 22px; padding: 0 26px; border: 0; border-radius: 99px;
    background: var(--coral, #FF6B4D); color: #fff; font-family: inherit; font-size: 16px; font-weight: 600; cursor: pointer; box-shadow: 0 12px 24px -12px rgba(255,107,77,.85);
    transition: background .2s, transform .2s cubic-bezier(.22, 1, .36, 1); }
  .bl-retry:hover { background: var(--ink, #1A1A1A); box-shadow: none; }
  .bl-retry:active { transform: scale(.97); }
  .bl-retry:focus-visible { outline: none; box-shadow: 0 0 0 3px #fff, 0 0 0 5px var(--ink, #1A1A1A); }

  @keyframes blIn { from { opacity: 0; transform: translateY(12px); } }
  @keyframes blPop { from { opacity: 0; transform: scale(.6) rotate(-10deg); } }
  @keyframes blBob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
  @keyframes blTwinkle { 0%, 100% { transform: scale(1) rotate(0deg); } 50% { transform: scale(1.18) rotate(12deg); } }
  @keyframes blShimmer { from { background-position: 120% 0; } to { background-position: -120% 0; } }
  @keyframes blSpin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) {
    .bl, .bl * { animation: none !important; }
  }

  @media (max-width: 900px) {
    .bl-latest, .bl-sk-latest { padding: 34px 30px 28px; }
  }
  @media (max-width: 640px) {
    .bl { gap: 22px; }
    .bl-latest, .bl-sk-latest { padding: 24px 18px 20px; border-radius: 22px; }
    .bl-blob.one { width: 140px; height: 140px; right: -50px; top: -60px; }
    .bl-blob.two { width: 100px; height: 100px; right: 40px; bottom: -60px; }
    .bl-dots { width: 60%; }
    .bl-chip { margin-bottom: 14px; font-size: 13px; min-height: 32px; }
    .bl-latest h2 { font-size: 25px; line-height: 1.14; }
    .bl-latest p { font-size: 16px; }
    .bl-meta { margin-top: 18px; }
    .bl-pill { font-size: 13.5px; min-height: 32px; padding: 0 11px; }
    .bl-read { width: 100%; justify-content: center; margin: 6px 0 0; min-height: 46px; }
    .bl-rows { border-radius: 20px; }
    .bl-row { gap: 12px; padding: 16px; }
    .bl-row h4 { font-size: 17.5px; }
    .bl-row p { font-size: 15px; }
    .bl-go { width: 34px; height: 34px; }
    .bl-sk-row { padding: 18px 16px; }
    .bl-more { width: 100%; }
    .bl-msg { padding: 48px 20px 52px; border-radius: 22px; }
    .bl-msg h2 { font-size: 20px; }
    .bl-msg h2.big { font-size: 24px; }
    .bl-msg p { font-size: 15.5px; }
    .bl-retry { width: 100%; max-width: 280px; }
  }
  @media (max-width: 380px) {
    .bl-go { display: none; }
    .bl-row { grid-template-columns: minmax(0, 1fr); }
  }
`;

export default function BlogList({
  basePath = "/developer/blog",
}: {
  basePath?: string;
}) {
  const [blogs, setBlogs] = useState<BlogSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailed(false);
    getBlogArchive(PAGE_SIZE, 0)
      .then((data) => {
        if (!alive) return;
        setBlogs(data.blogs);
        setTotal(data.total);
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

  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    try {
      const data = await getBlogArchive(PAGE_SIZE, blogs.length);
      setBlogs((prev) => {
        const seen = new Set(prev.map((b) => b.id));
        return [...prev, ...data.blogs.filter((b) => !seen.has(b.id))];
      });
      setTotal(data.total);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingMore(false);
    }
  }, [blogs.length]);

  const styles = <style>{BLOG_LIST_CSS}</style>;

  if (loading) {
    return (
      <div className="bl" aria-busy="true">
        {styles}
        <span className="bl-sr">Loading roundups</span>
        <div className="bl-sk-latest" aria-hidden="true">
          <span className="bl-bar" style={{ width: 96, height: 34, marginBottom: 20 }} />
          <span className="bl-bar" style={{ width: "76%", height: 30 }} />
          <span className="bl-bar" style={{ width: "48%", height: 30, marginTop: 10 }} />
          <span className="bl-bar" style={{ width: "88%", height: 14, marginTop: 20 }} />
          <span className="bl-bar" style={{ width: "62%", height: 14, marginTop: 10 }} />
        </div>
        <div className="bl-rows" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="bl-sk-row">
              <span className="bl-bar" style={{ width: "58%", height: 18 }} />
              <span className="bl-bar" style={{ width: "92%", height: 12 }} />
              <span className="bl-bar" style={{ width: "34%", height: 12 }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (failed) {
    return (
      <div className="bl">
        {styles}
        <div className="bl-msg" role="alert">
          <div className="bl-ico">
            <Sparkles />
          </div>
          <h2>Could not load the roundups</h2>
          <p>There was a connection problem. Please try again.</p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="bl-retry">
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (blogs.length === 0) {
    return (
      <div className="bl">
        {styles}
        <div className="bl-msg">
          <div className="bl-ico big" aria-hidden="true">
            <CalendarClock />
          </div>
          <h2 className="big">Nothing here yet</h2>
          <p>Check back Monday - the first community roundup will land here.</p>
        </div>
      </div>
    );
  }

  const [latest, ...older] = blogs;

  return (
    <div className="bl">
      {styles}
      {/* Latest */}
      <Link href={`${basePath}/${latest.id}`} className="bl-latest">
        <div aria-hidden className="bl-blob one" />
        <div aria-hidden className="bl-blob two" />
        <div aria-hidden className="bl-dots" />
        <span className="bl-chip">
          <Sparkles />
          Latest
        </span>
        <h2>{latest.title}</h2>
        <p>{latest.excerpt}</p>
        <div className="bl-meta">
          <span className="bl-pill">
            <CalendarDays />
            {formatDate(latest.published_at)}
          </span>
          <span className="bl-pill">
            <Clock />
            {latest.read_minutes} min read
          </span>
          <span className="bl-read">
            Read <ArrowRight />
          </span>
        </div>
      </Link>

      {/* Older */}
      {older.length > 0 && (
        <section className="bl-past">
          <h3 className="bl-past-h">Past roundups</h3>
          <div className="bl-rows">
            {older.map((b, i) => (
              <Link
                key={b.id}
                href={`${basePath}/${b.id}`}
                className="bl-row"
                style={{ "--i": Math.min(i, 10) } as React.CSSProperties}
              >
                <div>
                  <h4>{b.title}</h4>
                  <p>{b.excerpt}</p>
                  <div className="bl-row-meta">
                    <span>
                      <CalendarDays />
                      {formatDate(b.published_at)}
                    </span>
                    <span>
                      <Clock />
                      {b.read_minutes} min read
                    </span>
                  </div>
                </div>
                <span className="bl-go" aria-hidden="true">
                  <ArrowRight />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {blogs.length < total && (
        <div className="bl-more-wrap">
          <button type="button" onClick={loadMore} disabled={loadingMore} className="bl-more">
            {loadingMore && <span className="bl-spin" aria-hidden="true" />}
            {loadingMore ? "Loading..." : "Load more"}
          </button>
        </div>
      )}
    </div>
  );
}