"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { getBlogById, BlogFull } from "@/services/weeklyQuestion.service";
import BlogArticle from "./BlogArticle";

// Looks for the back link and the loading / error / not-found cards.
// Colours and font come from the Antyl UI kit, with fallbacks.
const BLOG_DETAIL_CSS = `
  .bd-back, .bd-card, .bd-card * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); }

  .bd-back { display: inline-flex; align-items: center; gap: 7px; min-height: 40px; margin-bottom: 18px; padding: 0 16px 0 12px; border-radius: 99px; background: #fff;
    box-shadow: 0 1px 2px rgba(17,17,26,.06), 0 0 0 1px rgba(17,17,26,.05); color: var(--ink, #1A1A1A); font-size: 15px; font-weight: 600; text-decoration: none;
    transition: color .2s, box-shadow .2s; animation: bdIn .4s cubic-bezier(.22, 1, .36, 1) both; }
  .bd-back svg { width: 17px; height: 17px; flex: none; transition: transform .25s cubic-bezier(.22, 1, .36, 1); }
  .bd-back:hover { color: var(--coral, #FF6B4D); box-shadow: 0 1px 2px rgba(17,17,26,.06), 0 0 0 1px rgba(255,107,77,.35); }
  .bd-back:hover svg { transform: translateX(-3px); }
  .bd-back:focus-visible { outline: none; box-shadow: 0 0 0 3px #fff, 0 0 0 5px var(--ink, #1A1A1A); }

  .bd-card { overflow: hidden; border-radius: 28px; background: #fff; color: var(--ink, #1A1A1A);
    box-shadow: 0 1px 3px rgba(17,17,26,.06), 0 12px 26px -14px rgba(17,17,26,.3); animation: bdIn .5s cubic-bezier(.22, 1, .36, 1) .05s both; }

  /* Loading placeholder, shaped like the article */
  .bd-sk-head { padding: 44px 48px 34px; background: linear-gradient(160deg, #FFF8ED 0%, #FFEEE3 60%, #FFE6D6 100%); border-bottom: 1px solid #FBE3D6; }
  .bd-sk-body { display: grid; gap: 14px; padding: 40px 48px 48px; }
  .bd-bar { display: block; border-radius: 99px; background: linear-gradient(90deg, #F1ECE6 0%, #F8F5F0 40%, #F1ECE6 80%); background-size: 220% 100%; animation: bdShimmer 1.4s linear infinite; }
  .bd-sk-head .bd-bar { background: linear-gradient(90deg, rgba(255,255,255,.75) 0%, #fff 40%, rgba(255,255,255,.75) 80%); background-size: 220% 100%; }
  .bd-sk-chip { width: 132px; height: 34px; margin-bottom: 22px; }
  .bd-sk-t1 { width: 82%; height: 34px; }
  .bd-sk-t2 { width: 56%; height: 34px; margin-top: 12px; }
  .bd-sk-meta { display: flex; gap: 8px; margin-top: 24px; }
  .bd-sk-meta .bd-bar { width: 112px; height: 34px; }
  .bd-sk-meta .bd-bar + .bd-bar { width: 96px; }
  .bd-sk-l { height: 14px; }
  .bd-sk-l.w1 { width: 100%; } .bd-sk-l.w2 { width: 92%; } .bd-sk-l.w3 { width: 78%; } .bd-sk-l.w4 { width: 40%; margin-top: 18px; height: 22px; } .bd-sk-l.w5 { width: 86%; }
  .bd-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

  /* Error and not-found */
  .bd-msg { display: grid; justify-items: center; padding: 64px 24px 68px; text-align: center; }
  .bd-ico { width: 60px; height: 60px; margin-bottom: 18px; display: grid; place-items: center; border-radius: 20px; background: #FFF1EA; color: var(--coral, #FF6B4D);
    animation: bdPop .55s cubic-bezier(.34, 1.56, .64, 1) .15s both; }
  .bd-ico svg { width: 26px; height: 26px; }
  .bd-ico.muted { background: var(--gray1, #F8F5F0); color: var(--gray3, #B0A89E); }
  .bd-msg h2 { font-size: 22px; font-weight: 700; letter-spacing: -.02em; line-height: 1.25; }
  .bd-msg h2.big { font-size: 28px; font-weight: 600; letter-spacing: -.03em; }
  .bd-msg p { max-width: 26em; margin-top: 8px; font-size: 16px; line-height: 1.55; color: var(--gray4, #6B6560); }
  .bd-retry { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; margin-top: 22px; padding: 0 26px; border: 0; border-radius: 99px;
    background: var(--coral, #FF6B4D); color: #fff; font-family: inherit; font-size: 16px; font-weight: 600; cursor: pointer; box-shadow: 0 12px 24px -12px rgba(255,107,77,.85);
    transition: background .2s, transform .2s cubic-bezier(.22, 1, .36, 1); }
  .bd-retry:hover { background: var(--ink, #1A1A1A); box-shadow: none; }
  .bd-retry:active { transform: scale(.97); }
  .bd-retry:focus-visible { outline: none; box-shadow: 0 0 0 3px #fff, 0 0 0 5px var(--ink, #1A1A1A); }

  @keyframes bdIn { from { opacity: 0; transform: translateY(10px); } }
  @keyframes bdPop { from { opacity: 0; transform: scale(.6) rotate(-10deg); } }
  @keyframes bdShimmer { from { background-position: 120% 0; } to { background-position: -120% 0; } }
  @media (prefers-reduced-motion: reduce) {
    .bd-back, .bd-card, .bd-card * { animation: none !important; }
  }

  @media (max-width: 900px) {
    .bd-sk-head { padding: 36px 32px 28px; }
    .bd-sk-body { padding: 32px 32px 40px; }
  }
  @media (max-width: 640px) {
    .bd-back { min-height: 38px; margin-bottom: 14px; font-size: 14.5px; }
    .bd-card { border-radius: 22px; }
    .bd-sk-head { padding: 26px 18px 22px; }
    .bd-sk-body { padding: 24px 18px 30px; }
    .bd-sk-t1 { width: 92%; height: 28px; }
    .bd-sk-t2 { width: 64%; height: 28px; }
    .bd-msg { padding: 48px 20px 52px; }
    .bd-msg h2 { font-size: 20px; }
    .bd-msg h2.big { font-size: 24px; }
    .bd-msg p { font-size: 15.5px; }
    .bd-retry { width: 100%; max-width: 280px; }
  }
`;

export default function BlogDetailView({
  id,
  basePath = "/developer/blog",
}: {
  id: string;
  basePath?: string;
}) {
  const [blog, setBlog] = useState<BlogFull | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailed(false);
    getBlogById(id)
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
  }, [id, attempt]);

  const back = (
    <>
      <style>{BLOG_DETAIL_CSS}</style>
      <Link href={basePath} className="bd-back">
        <ArrowLeft />
        All roundups
      </Link>
    </>
  );

  if (loading) {
    return (
      <>
        {back}
        <div className="bd-card" aria-busy="true">
          <span className="bd-sr">Loading roundup</span>
          <div className="bd-sk-head" aria-hidden="true">
            <span className="bd-bar bd-sk-chip" />
            <span className="bd-bar bd-sk-t1" />
            <span className="bd-bar bd-sk-t2" />
            <div className="bd-sk-meta">
              <span className="bd-bar" />
              <span className="bd-bar" />
            </div>
          </div>
          <div className="bd-sk-body" aria-hidden="true">
            <span className="bd-bar bd-sk-l w1" />
            <span className="bd-bar bd-sk-l w2" />
            <span className="bd-bar bd-sk-l w3" />
            <span className="bd-bar bd-sk-l w4" />
            <span className="bd-bar bd-sk-l w1" />
            <span className="bd-bar bd-sk-l w5" />
          </div>
        </div>
      </>
    );
  }

  if (failed) {
    return (
      <>
        {back}
        <div className="bd-card bd-msg" role="alert">
          <div className="bd-ico">
            <Sparkles />
          </div>
          <h2>Could not load this roundup</h2>
          <p>There was a connection problem. Please try again.</p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="bd-retry">
            Try again
          </button>
        </div>
      </>
    );
  }

  if (!blog) {
    return (
      <>
        {back}
        <div className="bd-card bd-msg">
          <div className="bd-ico muted" aria-hidden="true">
            <Sparkles />
          </div>
          <h2 className="big">Roundup not found</h2>
          <p>It may have been removed or is not available for your account.</p>
        </div>
      </>
    );
  }

  return (
    <>
      {back}
      <BlogArticle blog={blog} />
    </>
  );
}