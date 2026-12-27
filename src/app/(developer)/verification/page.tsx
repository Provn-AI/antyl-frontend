"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, AlertTriangle } from "lucide-react";

import {
  startVerification,
  getVerificationCooldown,
} from "@/services/verification.service";

const WHAT_TO_EXPECT = [
  { text: "Questions based on your own repositories" },
  { text: "Architecture decisions & trade-offs" },
  { text: "Implementation details & code choices" },
  { text: "Debugging scenarios & edge cases" },
];

const HEADS_UP = "This session cannot be paused once started. Set aside 5 uninterrupted minutes.";

interface Cooldown {
  days: number;
  hours: number;
}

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

        /* ================= THIS PAGE: verification intro ================= */
        .vi { min-height: 100vh; min-height: 100dvh; width: 100%; display: flex; align-items: center; justify-content: center; padding: 48px 18px; background: var(--gray1); }
        .vi-col { width: 100%; max-width: 600px; margin: 0 auto; }
        .vi-spin { width: 32px; height: 32px; border-radius: 50%; border: 3px solid var(--gray2); border-top-color: var(--ink); animation: viSpin .7s linear infinite; }
        @keyframes viSpin { to { transform: rotate(360deg); } }

        .vi-logo { display: inline-block; margin-bottom: 36px; font-size: 26px; font-weight: 800; letter-spacing: -.03em; line-height: 1.1;
          background: var(--grad-90); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
        .vi-title { font-size: 36px; font-weight: 700; letter-spacing: -.035em; line-height: 1.12; }
        .vi-sub { margin: 10px 0 24px; font-size: 17px; color: var(--gray4); line-height: 1.55; max-width: 540px; }

        .vi-time { display: inline-flex; align-items: center; gap: 8px; height: 40px; margin-bottom: 16px; padding: 0 16px; border-radius: 999px; background: #fff; box-shadow: var(--sh-0);
          font-size: 15px; font-weight: 600; color: var(--ink); }
        .vi-time svg { color: var(--coral-d); flex-shrink: 0; }

        .vi-card { padding: 22px 24px 10px; margin-bottom: 12px; }
        .vi-eyebrow { margin-bottom: 6px; font-size: 13px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--gray4); }
        .vi-list { display: flex; flex-direction: column; }
        .vi-item { display: flex; align-items: center; gap: 14px; min-height: 56px; padding: 12px 0; animation: viIn .45s var(--ease) backwards; }
        .vi-item + .vi-item { border-top: 1px solid var(--gray1); }
        .vi-item:nth-child(1) { animation-delay: .18s; }
        .vi-item:nth-child(2) { animation-delay: .24s; }
        .vi-item:nth-child(3) { animation-delay: .3s; }
        .vi-item:nth-child(4) { animation-delay: .36s; }
        .vi-check { flex-shrink: 0; color: #10B981; }
        .vi-item span { font-size: 16.5px; font-weight: 600; color: var(--ink); line-height: 1.4; }

        .vi-warn { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 24px; padding: 16px 18px; border-radius: 20px; background: #FFF1DC; }
        .vi-warn svg { flex-shrink: 0; margin-top: 2px; color: #B45309; }
        .vi-warn p { font-size: 15.5px; font-weight: 600; color: #B45309; line-height: 1.5; }

        .vi-cta { width: 100%; height: 56px; font-size: 17px; }
        .vi-cta:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; }
        .vi-note { margin-top: 14px; text-align: center; font-size: 14.5px; color: var(--gray4); line-height: 1.5; }

        /* Locked state */
        .vi-lock { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 22px 24px; margin-bottom: 24px; }
        .vi-lock-left { display: flex; align-items: center; gap: 14px; min-width: 0; }
        .vi-lock-ico { width: 48px; height: 48px; border-radius: 15px; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--ink); }
        .vi-lock-t { font-size: 17px; font-weight: 700; }
        .vi-lock-s { margin-top: 2px; font-size: 15px; color: var(--gray4); }
        .vi-lock-s span { font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; }
        .vi-locked { flex-shrink: 0; display: inline-flex; align-items: center; height: 30px; padding: 0 12px; border-radius: 999px; background: var(--gray1);
          font-size: 13.5px; font-weight: 700; color: var(--gray4); }

        /* Motion */
        @keyframes viIn { from { opacity: 0; transform: translateY(12px); } }
        .vi-col > * { animation: viIn .5s var(--ease) backwards; }
        .vi-col > :nth-child(2) { animation-delay: .05s; }
        .vi-col > :nth-child(3) { animation-delay: .1s; }
        .vi-col > :nth-child(4) { animation-delay: .15s; }
        .vi-col > :nth-child(5) { animation-delay: .2s; }
        .vi-col > :nth-child(6) { animation-delay: .25s; }
        .vi-col > :nth-child(n+7) { animation-delay: .3s; }

        @media (max-width: 640px) {
          .vi { align-items: flex-start; padding: calc(28px + env(safe-area-inset-top)) 16px calc(28px + env(safe-area-inset-bottom)); }
          .vi-logo { margin-bottom: 28px; font-size: 24px; }
          .vi-title { font-size: 28px; }
          .vi-sub { font-size: 16px; margin-bottom: 20px; }
          .vi-card { padding: 18px 16px 6px; border-radius: 20px; }
          .vi-item { gap: 12px; min-height: 52px; }
          .vi-item span { font-size: 15.5px; }
          .vi-warn { padding: 14px 16px; border-radius: 18px; }
          .vi-warn p { font-size: 15px; }
          .vi-lock { padding: 18px 16px; border-radius: 20px; }
          .vi-lock-ico { width: 44px; height: 44px; border-radius: 14px; }
          .vi-lock-t { font-size: 16px; }
          .vi-lock-s { font-size: 14.5px; }
        }
        @media (max-width: 380px) {
          .vi-title { font-size: 26px; }
          .vi-lock { flex-wrap: wrap; }
          .vi-locked { margin-left: 58px; }
        }
`;

export default function VerificationIntroPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [checkingCooldown, setCheckingCooldown] = useState(true);
  const [cooldown, setCooldown] = useState<Cooldown | null>(null);

  useEffect(() => {
    async function loadCooldown() {
      try {
        const data = await getVerificationCooldown();
        setCooldown(data);
      } catch (error) {
        console.error(error);
      } finally {
        setCheckingCooldown(false);
      }
    }
    loadCooldown();
  }, []);

  const isLocked = !!cooldown && (cooldown.days > 0 || cooldown.hours > 0);

  const handleStartVerification = async () => {
    try {
      setLoading(true);
      const data = await startVerification();
      localStorage.setItem("verification_session_id", data.session_id);
      router.push("/verification/loading");
    } catch (error) {
      console.error(error);
      const message = error instanceof Error ? error.message : "Failed to start verification.";
      if (message.toLowerCase().includes("cooldown")) {
        // Backend is the source of truth — resync in case local state was
        // stale (e.g. tab left open across the 7-day reset boundary)
        const fresh = await getVerificationCooldown().catch(() => null);
        if (fresh) setCooldown(fresh);
      } else {
        alert(message);
      }
    } finally {
      setLoading(false);
    }
  };

  if (checkingCooldown) {
    return (
      <div className="vi">
        <style>{PAGE_CSS}</style>
        <div className="vi-spin" />
      </div>
    );
  }

  return (
    <div className="vi">
      <style>{PAGE_CSS}</style>
      <div className="vi-col">

        {/* Logo */}
        <h1 className="vi-logo">
          Antyl
        </h1>

        {isLocked ? (
          <>
            {/* ── Locked state ── */}
            <h2 className="vi-title">
              Verification is on cooldown
            </h2>
            <p className="vi-sub">
              You can re-verify once your cooldown ends. Your current Antyl
              Score stays live on your profile until then.
            </p>

            <div className="an-card vi-lock">
              <div className="vi-lock-left">
                <div className="vi-lock-ico">
                  <Clock size={21} strokeWidth={2.2} />
                </div>
                <div>
                  <p className="vi-lock-t">Next verification</p>
                  <p className="vi-lock-s">
                    Available in{" "}
                    <span>
                      {cooldown!.days}d {cooldown!.hours}h
                    </span>
                  </p>
                </div>
              </div>
              <span className="vi-locked">
                Locked
              </span>
            </div>

            <button
              type="button"
              onClick={() => router.push("/profile")}
              className="an-btn an-btn-primary vi-cta"
            >
              Back to profile
            </button>
          </>
        ) : (
          <>
            {/* ── Normal start flow ── */}
            <h2 className="vi-title">
              Skill verification
            </h2>
            <p className="vi-sub">
              We will ask you questions drawn directly from your repositories -
              no generic leetcode, just your real work.
            </p>

            <div className="vi-time">
              <Clock size={17} strokeWidth={2.2} />
              <span>
                ~5 minutes to complete
              </span>
            </div>

            <div className="an-card vi-card">
              <p className="vi-eyebrow">
                What to expect
              </p>
              <div className="vi-list">
                {WHAT_TO_EXPECT.map(({ text }) => (
                  <div key={text} className="vi-item">
                    <CheckCircle2 size={22} strokeWidth={2.2} className="vi-check" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="vi-warn">
              <AlertTriangle size={19} strokeWidth={2.2} />
              <p>{HEADS_UP}</p>
            </div>

            <button
              type="button"
              onClick={handleStartVerification}
              disabled={loading}
              className="an-btn an-btn-primary vi-cta"
            >
              {loading ? "Generating questions…" : "Start verification"}
            </button>

            <p className="vi-note">
              Results are added to your Antyl profile within minutes of completion.
            </p>
          </>
        )}
      </div>
    </div>
  );
}