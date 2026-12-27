"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { exchangeGithubCode, connectGithub } from "@/services/github.service";

function GithubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55 0-.27-.01-1.13-.02-2.04-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.02 1.75 2.68 1.25 3.33.95.1-.74.4-1.25.72-1.54-2.55-.29-5.24-1.28-5.24-5.7 0-1.26.45-2.29 1.18-3.1-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.58.24 2.75.12 3.04.74.81 1.18 1.84 1.18 3.1 0 4.43-2.7 5.41-5.27 5.69.42.36.78 1.07.78 2.17 0 1.57-.01 2.83-.01 3.22 0 .3.21.66.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5z" />
    </svg>
  );
}

const steps = [
  "Verifying GitHub code",
  "Exchanging access token",
  "Linking your account",
];

export default function GithubCallbackClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [stepIndex, setStepIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const stepTimer = setInterval(() => {
      setStepIndex((prev) => (prev < steps.length - 1 ? prev + 1 : prev));
    }, 700);

    const run = async () => {
      try {
        const code = searchParams.get("code");
        if (!code) throw new Error("No GitHub code received.");

        const exchangeResult = await exchangeGithubCode(code);
        setStepIndex(1);

        await connectGithub(exchangeResult.access_token);
        setStepIndex(2);

        setTimeout(() => {
          router.replace("/onboarding/github");
        }, 500);
      } catch (error) {
        console.error(error);
        clearInterval(stepTimer);
        setFailed(true);
        setErrorMessage(
          "We couldn't connect your GitHub account. Please try again."
        );
      }
    };

    void run();

    return () => clearInterval(stepTimer);
  }, [router, searchParams]);

  return (
    <div className="au">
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

        /* ================= AUTH SCREENS (shared block: login, signup, verify, select role) ================= */
        .au { min-height: 100vh; min-height: 100dvh; width: 100%; display: grid; place-items: center; padding: 24px 18px; background: var(--gray1); }
        .au-card { position: relative; z-index: 1; width: min(430px, 100%); padding: 34px 32px 30px; border-radius: 28px; }
        .au-logo { display: inline-block; font-size: 24px; font-weight: 800; letter-spacing: -.03em; text-decoration: none; margin-bottom: 26px;
          background: var(--grad-90); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
        .au-title { font-size: 30px; font-weight: 700; letter-spacing: -.03em; line-height: 1.15; }
        .au-sub { font-size: 16px; color: var(--gray4); margin: 6px 0 26px; }
        .au-note { text-align: center; font-size: 14px; color: var(--gray4); margin-top: 10px; }
        .au-or { display: flex; align-items: center; gap: 14px; margin: 22px 0; font-size: 14px; font-weight: 600; color: var(--gray4); }
        .au-or::before, .au-or::after { content: ''; flex: 1; height: 1px; background: var(--gray2); }
        .au-label { display: block; font-size: 15px; font-weight: 700; margin-bottom: 8px; }
        .au-field { position: relative; margin-bottom: 18px; }
        .au-field svg { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: var(--gray4); pointer-events: none; transition: color .2s; }
        .au-input { width: 100%; height: 54px; padding: 0 16px 0 46px; border: 0; border-radius: 16px; background: var(--gray1); box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-family: var(--font); font-size: 16px; font-weight: 500; color: var(--ink); outline: none; transition: box-shadow .2s, background .2s; }
        .au-input::placeholder { color: var(--gray3); font-weight: 400; }
        .au-input:focus { background: #fff; box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .au-field:focus-within svg { color: var(--ink); }
        .au-google { width: 100%; display: flex; justify-content: center; overflow: hidden; }
        .au-google > *, .au-google iframe { max-width: 100% !important; }
        .au-card .an-btn { width: 100%; }
        .an-btn:disabled { background: var(--gray2); color: var(--gray4); cursor: not-allowed; box-shadow: none; }
        .au-spin { width: 18px; height: 18px; border-radius: 50%; border: 2px solid rgba(255,255,255,.45); border-top-color: #fff; animation: auSpin .7s linear infinite; }
        @keyframes auSpin { to { transform: rotate(360deg); } }
        .au-foot { text-align: center; font-size: 15px; color: var(--gray4); margin-top: 22px; padding-top: 20px; border-top: 1px solid var(--gray1); }
        .au-foot a { color: var(--coral-d); font-weight: 700; text-decoration: none; }
        .au-foot a:hover { text-decoration: underline; }
        @media (max-width: 640px) {
          .au { display: block; padding: 0; background: #fff; }
          .au-card { width: 100%; min-height: 100vh; min-height: 100dvh; border-radius: 0; box-shadow: none; display: flex; flex-direction: column;
            padding: calc(24px + env(safe-area-inset-top)) 20px calc(20px + env(safe-area-inset-bottom)); }
          .au-logo { margin-bottom: 32px; }
          .au-title { font-size: 28px; }
          .au-sub { font-size: 16px; margin-bottom: 24px; }
          .au-foot { margin-top: auto; }
        }

        /* ================= THIS PAGE: github callback client ================= */
        .gh-card { text-align: center; padding: 40px 32px 34px; animation: ghIn .45s var(--ease) backwards; }
        .gh-card .au-logo { margin-bottom: 28px; }

        .gh-orbit { position: relative; width: 92px; height: 92px; margin: 0 auto 22px; }
        .gh-ring { position: absolute; inset: 0; width: 100%; height: 100%; animation: ghSpin 1.4s linear infinite; }
        @keyframes ghSpin { to { transform: rotate(360deg); } }
        .gh-core { position: absolute; inset: 0; display: grid; place-items: center; }
        .gh-tile { width: 54px; height: 54px; border-radius: 17px; display: grid; place-items: center; background: var(--gray1); color: var(--ink); }
        .gh-icon { width: 27px; height: 27px; }

        .gh-title { font-size: 26px; font-weight: 700; letter-spacing: -.03em; line-height: 1.2; }
        .gh-sub { margin: 6px 0 24px; font-size: 16px; color: var(--gray4); line-height: 1.5; }

        .gh-steps { padding: 6px 16px; border-radius: 18px; background: var(--gray1); text-align: left; }
        .gh-step { display: flex; align-items: center; gap: 12px; min-height: 46px; }
        .gh-step + .gh-step { border-top: 1px solid #EFEAE3; }
        .gh-dot { position: relative; width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; background: var(--gray2); transition: background .3s; }
        .gh-dot.done { background: var(--ink); }
        .gh-dot.active { background: var(--coral); }
        .gh-dot.active::after { content: ''; position: absolute; inset: -5px; border-radius: 50%; background: rgba(255,107,77,.22); animation: ghPulse 1.4s ease-out infinite; }
        @keyframes ghPulse { 0% { transform: scale(.6); opacity: 1; } 100% { transform: scale(1.6); opacity: 0; } }
        .gh-label { font-size: 15.5px; font-weight: 500; color: var(--gray4); transition: color .3s; }
        .gh-label.on { font-weight: 700; color: var(--ink); }

        .gh-fail-ico { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; margin: 0 auto 18px; background: #FCEDEA; color: #C2412D;
          animation: ghPop .45s cubic-bezier(.34, 1.56, .64, 1) backwards; }
        @keyframes ghPop { from { opacity: 0; transform: scale(.6); } }
        .gh-fail .gh-sub { margin-bottom: 26px; }
        @keyframes ghIn { from { opacity: 0; transform: translateY(12px); } }

        @media (max-width: 640px) {
          .gh-card { justify-content: center; padding-bottom: calc(60px + env(safe-area-inset-bottom)); }
          .gh-card .au-logo { align-self: center; margin-bottom: 32px; }
          .gh-title { font-size: 24px; }
        }
      `}</style>
      <div className="an-card au-card gh-card">
        <h1 className="au-logo">
          Antyl
        </h1>

        {!failed ? (
          <>
            {/* Icon with orbiting ring */}
            <div className="gh-orbit">
              <svg
                viewBox="0 0 100 100"
                className="gh-ring"
              >
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="#F3ECE4"
                  strokeWidth="6"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="url(#callbackGradient)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray="70 200"
                />
                <defs>
                  <linearGradient
                    id="callbackGradient"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="0%"
                  >
                    <stop offset="0%" stopColor="#FF6B4D" />
                    <stop offset="100%" stopColor="#FFB347" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="gh-core">
                <div className="gh-tile">
                  <GithubIcon className="gh-icon" />
                </div>
              </div>
            </div>

            <h2 className="gh-title">
              Connecting GitHub
            </h2>

            <p className="gh-sub">
              Hang tight, this only takes a second.
            </p>

            <div className="gh-steps">
              {steps.map((step, i) => {
                const isDone = i < stepIndex;
                const isActive = i === stepIndex;

                return (
                  <div key={step} className="gh-step">
                    <div
                      className={`gh-dot ${
                        isDone
                          ? "done"
                          : isActive
                          ? "active"
                          : ""
                      }`}
                    />
                    <span
                      className={`gh-label ${
                        isDone || isActive
                          ? "on"
                          : ""
                      }`}
                    >
                      {step}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="gh-fail">
            <div className="gh-fail-ico">
              <AlertCircle size={28} strokeWidth={2.2} />
            </div>

            <h2 className="gh-title">
              Connection failed
            </h2>
            <p className="gh-sub">{errorMessage}</p>

            <button
              type="button"
              onClick={() => router.replace("/onboarding/github")}
              className="an-btn an-btn-primary"
            >
              Back to GitHub setup
            </button>
          </div>
        )}
      </div>
    </div>
  );
}