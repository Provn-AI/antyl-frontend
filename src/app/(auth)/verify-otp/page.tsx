"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail, AlertCircle } from "lucide-react";
import { sendOtp, verifyOtp, refreshAccessToken } from "@/services/auth.services";

const OTP_LENGTH = 6;
const RESEND_SECONDS = 60;

async function fetchDeveloperProfile(token: string) {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/developer/profile/me`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  // If token expired, try to refresh once
  if (res.status === 401) {
    const newToken = await refreshAccessToken();
    if (!newToken) return null;
    const retryRes = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/developer/profile/me`,
      { headers: { Authorization: `Bearer ${newToken}` } }
    );
    if (!retryRes.ok) return null;
    return (await retryRes.json()).profile ?? null;
  }

  if (!res.ok) return null;
  return (await res.json()).profile ?? null;
}

function getOnboardingRoute(profile: {
  onboarding_completed: boolean;
  onboarding_step: number;
}): string {
  if (profile.onboarding_completed) return "/feed";
  const stepMap: Record<number, string> = {
    1: "/onboarding/profile",
    2: "/onboarding/resume",
    3: "/onboarding/github",
    4: "/onboarding/projects",
  };
  return stepMap[profile.onboarding_step] ?? "/feed";
}

function VerifyOtpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const email = searchParams.get("email") ?? "";
  const mode  = searchParams.get("mode")  ?? "login";
  const role  = searchParams.get("role") as "developer" | "recruiter" | null;

  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [timer, setTimer] = useState(RESEND_SECONDS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Prevents the same code from being submitted twice (auto-submit + Enter/click)
  const submittingRef = useRef(false);

  // ── Animation-only state: tracks which box index should play the
  // "settle" motion right now. Purely visual, doesn't touch any
  // existing logic below. ──────────────────────────────────────
  const [poppingIndex, setPoppingIndex] = useState<Set<number>>(new Set());
  const popTimeouts = useRef<(ReturnType<typeof setTimeout> | null)[]>([]);

  const triggerPop = (index: number, delay = 0) => {
    const run = () => {
      setPoppingIndex((prev) => {
        const next = new Set(prev);
        next.add(index);
        return next;
      });
      // Clear any existing timeout for this index, then schedule removal
      if (popTimeouts.current[index]) clearTimeout(popTimeouts.current[index]!);
      popTimeouts.current[index] = setTimeout(() => {
        setPoppingIndex((prev) => {
          const next = new Set(prev);
          next.delete(index);
          return next;
        });
      }, 350);
    };
    if (delay > 0) setTimeout(run, delay);
    else run();
  };

  useEffect(() => {
    return () => {
      popTimeouts.current.forEach((t) => t && clearTimeout(t));
    };
  }, []);

  useEffect(() => {
    if (timer <= 0) return;
    const id = setInterval(() => setTimer((t) => t - 1), 1000);
    return () => clearInterval(id);
  }, [timer]);

  const handleChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const next = [...otp];
    next[index] = value.slice(-1);
    setOtp(next);
    if (value) {
      triggerPop(index);
    }
    if (value && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleVerify = async () => {
    const code = otp.join("");
    if (code.length < OTP_LENGTH) return;
    if (submittingRef.current) return;
    submittingRef.current = true;

    setLoading(true);
    setError(null);

    try {
      const { user, access_token } = await verifyOtp(
        email,
        code,
        mode === "signup" && role ? role : undefined
      );

      if (mode === "signup") {
        // Role already set — go straight to onboarding
        router.push(
          user.role === "developer"
            ? "/onboarding/profile"
            : "/onboarding/recruiter"
        );
        return;
      }

      // ── Login routing ──────────────────────────────────────
      if (user.role === "recruiter") {
        router.push("/dashboard");
        return;
      }

      // Developer: check how far through onboarding they got.
      // Profile fetch errors should NOT reset the OTP — handle separately.
      const profile = await fetchDeveloperProfile(access_token);
      if (!profile) {
        // Couldn't fetch profile but login succeeded — safe fallback
        router.push("/onboarding/profile");
        return;
      }

      router.push(getOnboardingRoute(profile));

    } catch (err: unknown) {
      // Only OTP errors land here — reset the inputs
      const message = err instanceof Error ? err.message : "Failed to verify OTP";
      setError(message);
      setOtp(Array(OTP_LENGTH).fill(""));
      inputRefs.current[0]?.focus();
    } finally {
      setLoading(false);
      submittingRef.current = false;
    }
  };

  // ── Auto-submit as soon as all 6 digits are entered (typed or pasted).
  // Depends only on `otp`, so it fires when the code changes, never on
  // loading/error changes. A failed attempt clears the boxes, which
  // prevents a retry loop. ────────────────────────────────────────────
  useEffect(() => {
    if (otp.every((d) => d !== "") && !loading) {
      handleVerify();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp]);

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (otp.filter(Boolean).length === OTP_LENGTH && !loading) {
        handleVerify();
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH);
    const next = [...otp];
    pasted.split("").forEach((char, i) => {
      next[i] = char;
      triggerPop(i, i * 45); // slight stagger so it "fills in" left to right
    });
    setOtp(next);
    inputRefs.current[Math.min(pasted.length, OTP_LENGTH - 1)]?.focus();
  };

  const handleResend = async () => {
    if (timer > 0) return;
    setError(null);
    try {
      await sendOtp(email, mode as "signup" | "login");
      setTimer(RESEND_SECONDS);
      setOtp(Array(OTP_LENGTH).fill(""));
      inputRefs.current[0]?.focus();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to resend OTP";
      setError(message);
    }
  };

  const filled = otp.filter(Boolean).length;

  return (
    <div className="an-card au-card">
      <div className="ot-icon">
        <Mail size={24} strokeWidth={2.1} />
      </div>

      <h1 className="au-title">Enter OTP</h1>
      <p className="au-sub">
        We sent a verification code to <strong className="ot-email">{email}</strong>
      </p>

      <div className="ot-row" onPaste={handlePaste}>
        {otp.map((digit, i) => (
          <input
            key={i}
            ref={(el) => { inputRefs.current[i] = el; }}
            className={`ot-box${digit ? " filled" : ""}${error ? " error" : ""}${poppingIndex.has(i) ? " pop" : ""}`}
            type="tel"
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={1}
            value={digit}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            autoFocus={i === 0}
            aria-label={`Digit ${i + 1}`}
          />
        ))}
      </div>

      {error && (
        <p className="au-err">
          <AlertCircle size={17} strokeWidth={2.2} />
          <span>{error}</span>
        </p>
      )}

      <button
        className="an-btn an-btn-primary"
        onClick={handleVerify}
        disabled={filled < OTP_LENGTH || loading}
      >
        {loading ? <span className="au-spin" /> : "Verify OTP"}
      </button>

      <div className="au-foot ot-resend">
        {timer > 0 ? (
          <>Resend in <span className="ot-timer">{timer}s</span></>
        ) : (
          <button className="ot-resend-btn" onClick={handleResend}>
            Resend OTP
          </button>
        )}
      </div>
    </div>
  );
}

export default function VerifyOtpPage() {
  return (
    <>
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

        /* ================= THIS PAGE: verify OTP ================= */
        .ot-icon { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; background: #FFF0E4; color: var(--coral-d); margin-bottom: 22px; }
        .ot-email { color: var(--ink); font-weight: 700; word-break: break-word; }
        .ot-row { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; margin-bottom: 18px; }
        .ot-box { width: 100%; height: 60px; border: 0; border-radius: 16px; background: var(--gray1); box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-family: var(--font); font-size: 24px; font-weight: 700; color: var(--ink); text-align: center; outline: none; caret-color: var(--ink);
          transition: box-shadow .15s, background .15s, transform .15s; -webkit-appearance: none; appearance: none; }
        .ot-box.filled { background: #fff; box-shadow: inset 0 0 0 2px var(--ink); }
        .ot-box:focus { background: #fff; box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); transform: translateY(-1px); }
        .ot-box.error { background: #fff; box-shadow: inset 0 0 0 2px #E5484D, 0 0 0 4px rgba(229,72,77,.1); }
        .ot-box::-webkit-outer-spin-button, .ot-box::-webkit-inner-spin-button { -webkit-appearance: none; }
        /* Fill "settle" motion: transform only */
        @keyframes otpSettle {
          0%   { transform: translateY(-7px) rotate(-4deg) scale(1.06); }
          55%  { transform: translateY(2px) rotate(2.5deg) scale(1); }
          100% { transform: translateY(0) rotate(0deg) scale(1); }
        }
        .ot-box.pop { animation: otpSettle .35s cubic-bezier(.34, 1.56, .64, 1); }
        .au-err { display: flex; gap: 8px; align-items: flex-start; font-size: 14px; font-weight: 500; line-height: 1.45; color: #C8323A; background: #FDECEC; border-radius: 12px; padding: 10px 12px; margin-bottom: 16px; }
        .au-err svg { flex-shrink: 0; margin-top: 1px; }
        .ot-timer { color: var(--ink); font-weight: 700; font-variant-numeric: tabular-nums; }
        .ot-resend-btn { background: none; border: 0; padding: 0; font-family: var(--font); font-size: 15px; font-weight: 700; color: var(--coral-d); cursor: pointer; }
        .ot-resend-btn:hover { text-decoration: underline; }
        .ot-load { display: grid; place-items: center; min-height: 300px; color: var(--gray4); font-size: 15px; }
        @media (max-width: 640px) {
          .ot-row { gap: 8px; }
          .ot-box { height: 56px; font-size: 22px; border-radius: 14px; }
        }
        @media (max-width: 360px) {
          .ot-row { gap: 6px; }
          .ot-box { height: 50px; font-size: 20px; border-radius: 12px; }
        }
      `}</style>

      <main className="au">
        <Suspense fallback={
          <div className="an-card au-card ot-load">Loading…</div>
        }>
          <VerifyOtpForm />
        </Suspense>
      </main>
    </>
  );
}