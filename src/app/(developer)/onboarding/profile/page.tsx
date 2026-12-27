"use client";

import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import OnboardingStepper from "@/components/developer/OnboardingStepper";
import { ONBOARDING_STEPS } from "@/components/developer/OnboardingStepper";
import {
  updateProfile,
  uploadProfilePhoto,
} from "@/services/developer.service";

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────

interface ProfileForm {
  name: string;
  city: string;
  currentRole: string;
  bio: string;
}

interface MascotPhase {
  /** Path to the mascot image for this phase. Drop your PNG in /public
   *  and point this at it, e.g. "/preonboarding_1_image.png".
   *  IMPORTANT: export every phase PNG with a transparent background,
   *  the same way as the first one — no white/colored box baked in. */
  image: string;
  /** Emoji fallback shown if the image above fails to load / isn't added yet */
  fallback: string;
  title: string;
  message: string;
}

// ─────────────────────────────────────────────
// Indian cities — extend as needed
// ─────────────────────────────────────────────

const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
  "Kolkata",
  "Ahmedabad",
  "Jaipur",
  "Noida",
  "Gurgaon",
  "Kochi",
  "Chandigarh",
  "Indore",
  "Coimbatore",
  "Remote",
  "Other",
];

const BIO_LIMIT = 150;
const MAX_PHOTO_SIZE = 0.2 * 1024 * 1024; // 200kb
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

// ─────────────────────────────────────────────
// Mascot intro — 4 phases, mascot centered with a
// speech bubble above it carrying the copy.
// Swap the `image` paths for your real artwork.
// ─────────────────────────────────────────────

const MASCOT_PHASES: MascotPhase[] = [
  {
    image: "/preonboarding_image.png",
    fallback: "👋",
    title: "Hi! I'm Ant 👋",
    message: "Can I help you find your next opportunity?",
  },
  {
    image: "/preonboarding_1_image.png",
    fallback: "🙂",
    title: "Finding the right job isn't easy...",
    message: "Every company wants something different, and every application takes time.",
  },
  {
    image: "/preonboarding_2_image.png",
    fallback: "✍️",
    title: "You spend hours tweaking your resume...",
    message: "..only to hear nothing back.",
  },
  {
    image: "/preonboarding_3_image.png",
    fallback: "🎉",
    title: "What if you built your profile just once...",
    message: "...and I do this tedious task for you?",
  },
];

// ─────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────

export default function OnboardingProfilePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<ProfileForm>({
    name: "",
    city: "",
    currentRole: "",
    bio: "",
  });

  const [touched, setTouched] = useState<Partial<Record<keyof ProfileForm, boolean>>>({});
  const [loading, setLoading] = useState(false);

  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState("");

  // ── Mascot intro state ──────────────────────
  const [mascotOpen, setMascotOpen] = useState(true);
  const [mascotClosing, setMascotClosing] = useState(false);
  const [mascotStep, setMascotStep] = useState(0);
  const [mascotImgFailed, setMascotImgFailed] = useState<Record<number, boolean>>({});

  const isLastMascotPhase = mascotStep === MASCOT_PHASES.length - 1;

  const closeMascot = () => {
    setMascotClosing(true);
    window.setTimeout(() => {
      setMascotOpen(false);
      setMascotClosing(false);
    }, 380);
  };

  const handleMascotNext = () => {
    if (isLastMascotPhase) {
      closeMascot();
    } else {
      setMascotStep((s) => Math.min(s + 1, MASCOT_PHASES.length - 1));
    }
  };

  const handleMascotSkip = () => {
    closeMascot();
  };

  // lock background scroll while the mascot intro is up
  useEffect(() => {
    if (mascotOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mascotOpen]);

  // ── Validation ──────────────────────────────

  const errors: Partial<Record<keyof ProfileForm, string>> = {};
  if (touched.name && !form.name.trim()) errors.name = "Name is required";
  if (touched.city && !form.city) errors.city = "Please select a city";
  if (touched.currentRole && !form.currentRole.trim())
    errors.currentRole = "Current role is required";
  if (touched.bio && form.bio.length > BIO_LIMIT)
    errors.bio = `Keep it under ${BIO_LIMIT} characters`;

  const isValid =
    form.name.trim() &&
    form.city &&
    form.currentRole.trim() &&
    form.bio.length <= BIO_LIMIT;

  // ── Handlers ────────────────────────────────

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleBlur = (field: keyof ProfileForm) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const handlePhotoClick = () => {
    fileInputRef.current?.click();
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAvatarError("");

    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setAvatarError("Use a JPEG, PNG, or WEBP image");
      return;
    }
    if (file.size > MAX_PHOTO_SIZE) {
      setAvatarError("Image must be under 200kb");
      return;
    }

    // instant local preview
    const localPreview = URL.createObjectURL(file);
    setAvatarPreview(localPreview);
    setAvatarUploading(true);

    try {
      const uploadedUrl = await uploadProfilePhoto(file);
      setAvatarPreview(uploadedUrl);
    } catch {
      setAvatarError("Upload failed. Please try again.");
      setAvatarPreview(null);
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Touch all fields to show any errors
    setTouched({ name: true, city: true, currentRole: true, bio: true });
    if (!isValid) return;

    setLoading(true);

    try {
      await updateProfile({
        name: form.name,
        city: form.city,
        current_role: form.currentRole,
        bio: form.bio,
      });

      router.push("/onboarding/resume");
    } catch {
      alert("Failed to save profile. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const bioRemaining = BIO_LIMIT - form.bio.length;
  const phase = MASCOT_PHASES[mascotStep];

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

        /* ================= THIS PAGE: onboarding profile ================= */
        .ob { min-height: 100vh; min-height: 100dvh; width: 100%; display: flex; align-items: center; justify-content: center; padding: 32px 18px; background: var(--gray1); }

        /* wraps the card so the mascot sits centered above it,
           in normal flow — no absolute positioning, no clipping */
        .ob-stage { position: relative; width: 100%; max-width: 440px; display: flex; flex-direction: column; align-items: center; }

        .ob-card { width: 100%; padding: 34px 32px 30px; border-radius: 28px; transition: filter .5s ease, transform .5s ease; animation: obIn .45s var(--ease) backwards; }
        .ob-card.is-blurred { filter: blur(6px) saturate(85%); transform: scale(.985); pointer-events: none; user-select: none; }
        @keyframes obIn { from { opacity: 0; transform: translateY(12px); } }

        .ob-logo { display: inline-block; margin-bottom: 24px; font-size: 24px; font-weight: 800; letter-spacing: -.03em; line-height: 1.1; text-decoration: none;
          background: var(--grad-90); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
        .ob-title { font-size: 28px; font-weight: 700; letter-spacing: -.03em; line-height: 1.15; }
        .ob-sub { margin: 6px 0 24px; font-size: 16px; color: var(--gray4); line-height: 1.5; }

        /* Avatar upload */
        .ob-av-row { display: flex; align-items: center; gap: 16px; margin-bottom: 24px; }
        .ob-av { position: relative; width: 76px; height: 76px; flex-shrink: 0; border-radius: 50%; display: grid; place-items: center; overflow: hidden; cursor: pointer;
          background: var(--gray1); box-shadow: inset 0 0 0 1.5px var(--gray2); transition: box-shadow .2s, transform .18s var(--ease); }
        .ob-av:hover { box-shadow: inset 0 0 0 2px var(--ink); }
        .ob-av:active { transform: scale(.96); }
        .ob-av img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .ob-av-ph { color: var(--gray4); }
        .ob-av-busy { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(255,255,255,.75); }
        .ob-av-meta { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
        .ob-av-label { font-size: 16px; font-weight: 700; color: var(--ink); }
        .ob-av-hint { font-size: 14px; color: var(--gray4); line-height: 1.4; }
        .ob-av-hint.is-error { font-weight: 600; color: #C2412D; }

        /* Fields */
        .ob-field { display: flex; flex-direction: column; gap: 8px; margin-bottom: 18px; }
        .ob-label { font-size: 15px; font-weight: 700; color: var(--ink); }
        .ob-input, .ob-select, .ob-textarea { width: 100%; border: 0; border-radius: 16px; padding: 0 16px; background: var(--gray1); box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-family: var(--font); font-size: 16px; font-weight: 500; color: var(--ink); outline: none; text-overflow: ellipsis; -webkit-appearance: none; appearance: none; transition: box-shadow .2s, background .2s; }
        .ob-input, .ob-select { height: 54px; }
        .ob-textarea { height: 110px; padding: 14px 16px; resize: none; line-height: 1.55; }
        .ob-input::placeholder, .ob-textarea::placeholder { color: var(--gray4); opacity: .7; font-weight: 400; }
        .ob-input:focus, .ob-select:focus, .ob-textarea:focus { background: #fff; box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .ob-input.is-error, .ob-select.is-error, .ob-textarea.is-error { background: #FFFBFA; box-shadow: inset 0 0 0 2px #E0533D, 0 0 0 4px rgba(224,83,61,.12); }
        .ob-select-wrap { position: relative; }
        .ob-select { padding-right: 44px; cursor: pointer; }
        .ob-select-arrow { position: absolute; right: 16px; top: 50%; transform: translateY(-50%); display: grid; color: var(--gray4); pointer-events: none; }
        .ob-error { margin-top: -2px; font-size: 13.5px; font-weight: 600; color: #C2412D; }
        .ob-bio-foot { display: flex; justify-content: flex-end; margin-top: -2px; }
        .ob-bio-count { font-size: 13px; font-weight: 600; color: var(--gray4); font-variant-numeric: tabular-nums; }
        .ob-bio-count.warn { color: #B45309; }
        .ob-bio-count.over { color: #C2412D; }

        .ob-next { width: 100%; height: 54px; margin-top: 8px; font-size: 16.5px; }
        .ob-next:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; }
        .ob-next svg { flex-shrink: 0; transition: transform .2s var(--ease); }
        .ob-next:hover:not(:disabled) svg { transform: translateX(3px); }
        .ob-spin { width: 18px; height: 18px; border-radius: 50%; border: 2px solid currentColor; border-top-color: transparent; animation: obSpin .7s linear infinite; }
        @keyframes obSpin { to { transform: rotate(360deg); } }

        /* Mascot intro — normal document flow, centered.
           Speech bubble on top (tail pointing down), mascot
           centered beneath the tail, controls below the mascot. */
        .ob-mascot { display: flex; flex-direction: column; align-items: center; width: 100%; margin: 12px 0 24px; animation: obMascotIn .45s var(--ease) both; }
        .ob-mascot.is-closing { animation: obMascotOut .38s ease forwards; }
        @keyframes obMascotIn { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: none; } }
        @keyframes obMascotOut { to { opacity: 0; transform: translateY(-10px); } }

        .ob-m-bubble-wrap { position: relative; max-width: 340px; margin-bottom: 10px; animation: obTextIn .4s var(--ease) both; }
        .ob-m-bubble { position: relative; padding: 18px 22px; border-radius: 22px; background: #fff; box-shadow: var(--sh-1); text-align: center; }
        /* tail pointing straight down at the mascot's head */
        .ob-m-bubble::after { content: ""; position: absolute; left: 50%; bottom: -9px; transform: translateX(-50%); width: 20px; height: 11px; background: #fff;
          clip-path: polygon(50% 100%, 0 0, 100% 0); }
        .ob-m-title { margin-bottom: 4px; font-size: 17px; font-weight: 700; letter-spacing: -.01em; color: var(--ink); }
        .ob-m-msg { font-size: 15px; font-weight: 500; color: var(--gray4); line-height: 1.5; }
        @keyframes obTextIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }

        /* fixed box so phases don't jump around; no background behind the art */
        .ob-m-stage { position: relative; width: 220px; height: 220px; margin-top: 4px; background: transparent; }
        .ob-m-stage img, .ob-m-stage .ob-m-fallback { position: absolute; inset: 0; width: 100%; height: 100%; background: transparent; }
        .ob-m-stage img { object-fit: contain; display: block; animation: obCross .5s cubic-bezier(.34, 1.15, .4, 1) both; }
        .ob-m-fallback { display: flex; align-items: center; justify-content: center; font-size: 84px; animation: obCross .5s cubic-bezier(.34, 1.15, .4, 1) both; }
        @keyframes obCross { from { opacity: 0; transform: scale(.92); } to { opacity: 1; transform: scale(1); } }

        .ob-m-controls { display: flex; align-items: center; justify-content: center; gap: 18px; margin-top: 8px; }
        .ob-m-dots { display: flex; gap: 6px; }
        .ob-m-dot { width: 8px; height: 8px; border-radius: 999px; background: var(--gray2); transition: width .35s var(--ease), background .35s; }
        .ob-m-dot.active { width: 22px; background: var(--ink); }
        .ob-m-actions { display: flex; align-items: center; gap: 6px; }
        .ob-m-skip { height: 40px; padding: 0 14px; border: 0; border-radius: 999px; background: none; font-family: var(--font); font-size: 15px; font-weight: 600; color: var(--gray4);
          cursor: pointer; transition: background .2s, color .2s; }
        .ob-m-skip:hover { background: #fff; color: var(--ink); }
        .ob-m-next { display: inline-flex; align-items: center; gap: 6px; height: 42px; padding: 0 18px; border: 0; border-radius: 999px; background: var(--coral); color: #fff;
          font-family: var(--font); font-size: 15px; font-weight: 700; cursor: pointer; box-shadow: 0 8px 18px -8px rgba(229,84,47,.8);
          transition: transform .18s var(--ease), background .2s; }
        .ob-m-next:hover { background: var(--coral-d); }
        .ob-m-next:active { transform: scale(.96); }
        .ob-m-next svg { flex-shrink: 0; }

        @media (max-width: 640px) {
          .ob { align-items: flex-start; padding: calc(20px + env(safe-area-inset-top)) 16px calc(28px + env(safe-area-inset-bottom)); }
          .ob-card { padding: 26px 20px 22px; border-radius: 22px; }
          .ob-title { font-size: 26px; }
          .ob-sub { font-size: 15.5px; }
          .ob-mascot { margin: 4px 0 18px; }
          .ob-m-stage { width: 170px; height: 170px; }
          .ob-m-bubble-wrap { max-width: 290px; }
          .ob-m-bubble { padding: 16px 18px; }
          .ob-m-title { font-size: 16px; }
          .ob-m-msg { font-size: 14.5px; }
          .ob-m-fallback { font-size: 72px; }
        }
        @media (max-width: 380px) {
          .ob-title { font-size: 24px; }
          .ob-av-row { gap: 14px; }
          .ob-av { width: 68px; height: 68px; }
          .ob-m-stage { width: 150px; height: 150px; }
          .ob-m-controls { gap: 12px; }
        }
      `}</style>

      <div className="ob">
        <div className="ob-stage">

          {mascotOpen && (
            <div className={`ob-mascot${mascotClosing ? " is-closing" : ""}`}>
              <div className="ob-m-bubble-wrap" key={`bubble-${mascotStep}`}>
                <div className="ob-m-bubble">
                  <div className="ob-m-title">{phase.title}</div>
                  <div className="ob-m-msg">{phase.message}</div>
                </div>
              </div>

              <div className="ob-m-stage">
                {!mascotImgFailed[mascotStep] ? (
                  <img
                    key={mascotStep}
                    src={phase.image}
                    alt={phase.title}
                    onError={() =>
                      setMascotImgFailed((prev) => ({ ...prev, [mascotStep]: true }))
                    }
                  />
                ) : (
                  <span key={mascotStep} className="ob-m-fallback">
                    {phase.fallback}
                  </span>
                )}
              </div>

              <div className="ob-m-controls">
                <div className="ob-m-dots">
                  {MASCOT_PHASES.map((_, i) => (
                    <span
                      key={i}
                      className={`ob-m-dot${i === mascotStep ? " active" : ""}`}
                    />
                  ))}
                </div>
                <div className="ob-m-actions">
                  <button type="button" className="ob-m-skip" onClick={handleMascotSkip}>
                    Skip
                  </button>
                  <button type="button" className="ob-m-next" onClick={handleMascotNext}>
                    {isLastMascotPhase ? "Let's go" : "Next"}
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className={`an-card ob-card${mascotOpen ? " is-blurred" : ""}`}>
            <Link href="/" className="ob-logo">Antyl</Link>

            {/* ── Stepper ── */}
            <OnboardingStepper currentStep={1} steps={ONBOARDING_STEPS} />

            <h1 className="ob-title">Set up your profile</h1>
            <p className="ob-sub">Tell companies a little about yourself</p>

            {/* Avatar upload */}
            <div className="ob-av-row">
              <div className="ob-av" onClick={handlePhotoClick}>
                {avatarPreview ? (
                  <img src={avatarPreview} alt="Profile photo" />
                ) : (
                  <svg className="ob-av-ph" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                )}
                {avatarUploading && (
                  <div className="ob-av-busy">
                    <span className="ob-spin" style={{ color: "#1A1A1A" }} />
                  </div>
                )}
              </div>
              <div className="ob-av-meta">
                <span className="ob-av-label">Profile photo</span>
                <span className={`ob-av-hint${avatarError ? " is-error" : ""}`}>
                  {avatarError || "JPEG, PNG, or WEBP · up to 200kb"}
                </span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                style={{ display: "none" }}
              />
            </div>

            <form onSubmit={handleSubmit} noValidate>

              {/* Name */}
              <div className="ob-field">
                <label className="ob-label" htmlFor="name">Full name</label>
                <input
                  id="name"
                  name="name"
                  className={`ob-input${errors.name ? " is-error" : ""}`}
                  type="text"
                  placeholder="Vanshika Singh"
                  value={form.name}
                  onChange={handleChange}
                  onBlur={() => handleBlur("name")}
                  autoComplete="name"
                />
                {errors.name && <span className="ob-error">{errors.name}</span>}
              </div>

              {/* City */}
              <div className="ob-field">
                <label className="ob-label" htmlFor="city">City</label>
                <div className="ob-select-wrap">
                  <select
                    id="city"
                    name="city"
                    className={`ob-select${errors.city ? " is-error" : ""}`}
                    value={form.city}
                    onChange={handleChange}
                    onBlur={() => handleBlur("city")}
                  >
                    <option value="">Select your city</option>
                    {CITIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <span className="ob-select-arrow">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </span>
                </div>
                {errors.city && <span className="ob-error">{errors.city}</span>}
              </div>

              {/* Current Role */}
              <div className="ob-field">
                <label className="ob-label" htmlFor="currentRole">Current role</label>
                <input
                  id="currentRole"
                  name="currentRole"
                  className={`ob-input${errors.currentRole ? " is-error" : ""}`}
                  type="text"
                  placeholder="e.g. Frontend Engineer, Fullstack Dev"
                  value={form.currentRole}
                  onChange={handleChange}
                  onBlur={() => handleBlur("currentRole")}
                />
                {errors.currentRole && (
                  <span className="ob-error">{errors.currentRole}</span>
                )}
              </div>

              {/* Bio */}
              <div className="ob-field">
                <label className="ob-label" htmlFor="bio">
                  Bio <span style={{ color: "#6B6560", fontWeight: 400 }}></span>
                </label>
                <textarea
                  id="bio"
                  name="bio"
                  className={`ob-textarea${errors.bio ? " is-error" : ""}`}
                  placeholder="A short intro — what you build, what you care about…"
                  value={form.bio}
                  onChange={handleChange}
                  onBlur={() => handleBlur("bio")}
                />
                <div className="ob-bio-foot">
                  <span
                    className={`ob-bio-count${
                      bioRemaining < 0
                        ? " over"
                        : bioRemaining <= 20
                        ? " warn"
                        : ""
                    }`}
                  >
                    {bioRemaining < 0
                      ? `${Math.abs(bioRemaining)} over limit`
                      : `${bioRemaining} left`}
                  </span>
                </div>
                {errors.bio && <span className="ob-error">{errors.bio}</span>}
              </div>

              <button
                type="submit"
                className="an-btn an-btn-primary ob-next"
                disabled={loading}
              >
                {loading ? (
                  <span className="ob-spin" />
                ) : (
                  <>
                    Next step
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </>
                )}
              </button>

            </form>
          </div>
        </div>
      </div>
    </>
  );
}