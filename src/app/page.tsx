"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { useState, useEffect, useRef } from "react";
import {
  ChevronRight,
  Check,
  Star,
  Info,
  ShieldCheck,
  Briefcase,
  Send,
  Gauge,
  ListChecks,
  Lightbulb,
  Eye,
} from "lucide-react";

// Reveals a section once, the first time it scrolls into view.
function useLazySection() {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, visible };
}

// ─── Pixel (dot-matrix) artwork ───────────────────────────────────────────────
// Icons are drawn from 24×24 line paths, then re-drawn as a grid of small
// squares so they read like an LED board.

const PX_SWIPE = ["M18 8l4 4-4 4", "M2 12h20", "M6 8l-4 4 4 4"];
const PX_SEND = ["M22 2 11 13", "M22 2 15 22 11 13 2 9 22 2z"];
const PX_GITHUB = ["M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"];
const PX_LOCK = ["M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z", "M7 11V7a5 5 0 0 1 10 0v4", "M12 15v3"];
const PX_PREFS = ["M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", "M19.07 4.93a10 10 0 0 1 0 14.14", "M4.93 4.93a10 10 0 0 0 0 14.14"];
const PX_TREND = ["M23 6l-9.5 9.5-5-5L1 18", "M17 6h6v6"];

type Cell = { x: number; y: number; on: boolean; acc: boolean; delay: number };

function PixelIcon({ paths, play, className }: { paths: string[]; play: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const N = 18;
    const S = 108;
    const off = document.createElement("canvas");
    off.width = S;
    off.height = S;
    const o = off.getContext("2d");
    if (!o) return;
    o.scale(S / 24, S / 24);
    o.lineWidth = 2.3;
    o.lineCap = "round";
    o.lineJoin = "round";
    o.strokeStyle = "#000";
    paths.forEach((d) => o.stroke(new Path2D(d)));
    const data = o.getImageData(0, 0, S, S).data;
    const step = S / N;
    const cells: Cell[] = [];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const px = Math.floor(x * step + step / 2);
        const py = Math.floor(y * step + step / 2);
        const a = data[(py * S + px) * 4 + 3];
        cells.push({ x, y, on: a > 90, acc: Math.random() < 0.18, delay: Math.random() * 0.7 });
      }
    }
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const draw = (t: number) => {
      const dpr = window.devicePixelRatio || 1;
      const size = cv.clientWidth || 96;
      if (cv.width !== Math.round(size * dpr)) {
        cv.width = Math.round(size * dpr);
        cv.height = Math.round(size * dpr);
      }
      const c = cv.width / N;
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (const cell of cells) {
        if (!cell.on) {
          ctx.fillStyle = "rgba(26,26,26,.08)";
          const s = c * 0.28;
          ctx.fillRect(cell.x * c + (c - s) / 2, cell.y * c + (c - s) / 2, s, s);
          continue;
        }
        const k = Math.max(0, Math.min(1, (t - cell.delay) / 0.35));
        if (k <= 0) continue;
        const e = k < 1 ? 1 + 0.35 * Math.sin(k * Math.PI) : 1;
        const s = c * 0.78 * k * e;
        ctx.fillStyle = cell.acc ? "#FF6B4D" : "#1A1A1A";
        ctx.fillRect(cell.x * c + (c - s) / 2, cell.y * c + (c - s) / 2, s, s);
      }
    };
    if (!play) {
      draw(-1);
      return;
    }
    const t0 = performance.now();
    const frame = (now: number) => {
      const t = (now - t0) / 900;
      draw(t);
      if (t < 1.4) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const onResize = () => draw(2);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [paths, play]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

// The Antyl mark, sampled from the logo image and drawn as twinkling squares.
function PixelMark({ className, live }: { className?: string; live: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const N = 30;
    const img = new window.Image();
    img.src = "/Antyl.png";
    let raf = 0;
    let cells: { x: number; y: number; col: string; tw: number }[] = [];
    let stopped = false;
    img.onload = () => {
      const off = document.createElement("canvas");
      off.width = N;
      off.height = N;
      const o = off.getContext("2d");
      if (!o) return;
      o.drawImage(img, 0, 0, N, N);
      const d = o.getImageData(0, 0, N, N).data;
      cells = [];
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const i = (y * N + x) * 4;
          if (d[i + 3] < 120) continue;
          const light = d[i + 1] > 170;
          cells.push({ x, y, col: light ? "#FF6B4D" : Math.random() < 0.25 ? "#FFF1E0" : "#FFFFFF", tw: Math.random() * Math.PI * 2 });
        }
      }
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      const frame = (now: number) => {
        if (stopped) return;
        const dpr = window.devicePixelRatio || 1;
        const size = cv.clientWidth || 300;
        if (cv.width !== Math.round(size * dpr)) {
          cv.width = Math.round(size * dpr);
          cv.height = Math.round(size * dpr);
        }
        const c = cv.width / N;
        ctx.clearRect(0, 0, cv.width, cv.height);
        for (const cell of cells) {
          const a = live ? 0.86 + 0.14 * Math.sin(now / 520 + cell.tw) : 1;
          ctx.globalAlpha = a;
          ctx.fillStyle = cell.col;
          const s = c * 0.8;
          ctx.fillRect(cell.x * c + (c - s) / 2, cell.y * c + (c - s) / 2, s, s);
        }
        ctx.globalAlpha = 1;
        if (live) raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
    };
  }, [live]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

// Opening: a dot-matrix screen. Rings ripple out from the middle and the
// Antyl mark assembles from squares. Plays once per visit and can be skipped.
function Intro({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [leaving, setLeaving] = useState(false);
  const doneRef = useRef(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setLeaving(true);
    setTimeout(onDone, 520);
  };

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const LOGO = 22;
    let logo: { x: number; y: number; col: string; delay: number }[] = [];
    const img = new window.Image();
    img.src = "/Antyl.png";
    img.onload = () => {
      const off = document.createElement("canvas");
      off.width = LOGO;
      off.height = LOGO;
      const o = off.getContext("2d");
      if (!o) return;
      o.drawImage(img, 0, 0, LOGO, LOGO);
      const d = o.getImageData(0, 0, LOGO, LOGO).data;
      logo = [];
      for (let y = 0; y < LOGO; y++) {
        for (let x = 0; x < LOGO; x++) {
          const i = (y * LOGO + x) * 4;
          if (d[i + 3] < 120) continue;
          logo.push({ x, y, col: d[i + 1] > 170 ? "#FFFFFF" : "#FF6B4D", delay: Math.random() * 0.55 });
        }
      }
    };
    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      const t = (now - t0) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = window.innerWidth;
      const H = window.innerHeight;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#FFF8ED";
      ctx.fillRect(0, 0, W, H);
      const cell = W < 640 ? 9 : 11;
      const cols = Math.ceil(W / cell);
      const rows = Math.ceil(H / cell);
      const cx = W / 2;
      const cy = H / 2;
      const front = t * 560;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cell + cell / 2;
          const y = r * cell + cell / 2;
          const d = Math.hypot(x - cx, y - cy);
          const reach = Math.max(0, Math.min(1, (front - d) / 220));
          if (reach <= 0) continue;
          const wave = Math.max(0, Math.sin((d - t * 300) / 46));
          const glow = Math.max(0, 1 - d / Math.max(W, H));
          const s = cell * (0.16 + 0.42 * wave * glow) * reach;
          ctx.fillStyle = `rgba(255,${107 + Math.round(72 * wave)},${77 - Math.round(6 * wave)},${(0.22 + 0.62 * wave * glow) * reach})`;
          ctx.fillRect(x - s / 2, y - s / 2, s, s);
        }
      }
      if (logo.length) {
        const lc = Math.min(W, H) < 700 ? 6 : 8;
        const size = LOGO * lc;
        const lx = cx - size / 2;
        const ly = cy - size / 2;
        for (const p of logo) {
          const k = Math.max(0, Math.min(1, (t - 0.45 - p.delay) / 0.3));
          if (k <= 0) continue;
          const e = k < 1 ? 1 + 0.4 * Math.sin(k * Math.PI) : 1;
          const s = lc * 0.84 * k * e;
          ctx.fillStyle = p.col;
          ctx.fillRect(lx + p.x * lc + (lc - s) / 2, ly + p.y * lc + (lc - s) / 2, s, s);
        }
      }
      if (t > 2.9) {
        finish();
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`dv-intro${leaving ? " is-leaving" : ""}`} role="img" aria-label="Antyl opening animation">
      <canvas ref={ref} />
      <button type="button" className="dv-skip" onClick={finish}>Skip</button>
    </div>
  );
}

// ─── This is the DEVELOPER landing page (root "/"). ───
// The recruiter counterpart lives at "/recruiters" (see recruiters/page.tsx).
export default function DeveloperLandingPage() {
  const [scrolled, setScrolled] = useState(false);
  const [counted, setCounted] = useState(false);
  const [counts, setCounts] = useState({ devs: 0, companies: 0, match: 0 });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);

  // Opening animation, shown once per visit (skipped for reduced motion).
  const [introOn, setIntroOn] = useState(true);
  const [heroIn, setHeroIn] = useState(false);

  // Pinned sections: which big line and which step are lit right now.
  const [activeRow, setActiveRow] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const twoRef = useRef<HTMLDivElement>(null);
  const howRef = useRef<HTMLDivElement>(null);

  // Features showcase: which feature is open, and whether the visitor has taken over.
  const [feat, setFeat] = useState(0);
  const [wide, setWide] = useState(true);
  const featItems = useRef<(HTMLLIElement | null)[]>([]);

  // Which developer story card is flipped over (tap to flip on phones).
  const [flipped, setFlipped] = useState<number | null>(null);

  // YouTube demo video: https://youtu.be/vkfsK6x30i4
  const VIDEO_ID = "vkfsK6x30i4";

  // maxresdefault only exists for videos uploaded at 720p+. When it's missing,
  // YouTube returns a 120x90 grey placeholder with a 200 status, so we step down
  // the chain on either an error or a suspiciously small image.
  const THUMB_FALLBACKS = [
    `https://img.youtube.com/vi/${VIDEO_ID}/maxresdefault.jpg`,
    `https://img.youtube.com/vi/${VIDEO_ID}/sddefault.jpg`,
    `https://img.youtube.com/vi/${VIDEO_ID}/hqdefault.jpg`,
  ];
  const [thumbIndex, setThumbIndex] = useState(0);
  const thumbSrc = THUMB_FALLBACKS[thumbIndex];
  const handleThumbFallback = () =>
    setThumbIndex((i) => (i < THUMB_FALLBACKS.length - 1 ? i + 1 : i));

  const lazyTwo = useLazySection();
  const lazyStats = useLazySection();
  const lazyGo = useLazySection();
  const lazyWhy = useLazySection();
  const lazyHowItWorks = useLazySection();
  const lazyScore = useLazySection();
  const [scoreCount, setScoreCount] = useState(0);
  const lazyProof = useLazySection();
  const lazyEnd = useLazySection();

  // Decide on the opening once we're in the browser.
  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem("antyl_intro_seen") === "1";
    } catch {
      seen = false;
    }
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (seen || reduce) {
      setIntroOn(false);
      setHeroIn(true);
    }
  }, []);

  // Freeze the page behind the opening.
  useEffect(() => {
    document.documentElement.classList.toggle("dv-opening", introOn);
    return () => document.documentElement.classList.remove("dv-opening");
  }, [introOn]);

  const endIntro = () => {
    try {
      sessionStorage.setItem("antyl_intro_seen", "1");
    } catch {
      /* private mode */
    }
    setIntroOn(false);
    setTimeout(() => setHeroIn(true), 60);
  };

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
      const vh = window.innerHeight;
      const prog = (el: HTMLElement | null) => {
        if (!el) return 0;
        const r = el.getBoundingClientRect();
        const span = Math.max(1, r.height - vh);
        return Math.min(1, Math.max(0, -r.top / span));
      };
      const p1 = prog(twoRef.current);
      setActiveRow(p1 < 0.5 ? 0 : 1);
      // Features: on laptop, the feature nearest the middle of the screen is the one shown.
      if (window.innerWidth > 900) {
        let best = 0;
        let bestGap = Infinity;
        featItems.current.forEach((el, i) => {
          if (!el) return;
          const r = el.getBoundingClientRect();
          const gap = Math.abs(r.top + r.height / 2 - vh * 0.5);
          if (gap < bestGap) {
            bestGap = gap;
            best = i;
          }
        });
        setFeat(best);
      }
      if (window.innerWidth <= 900) {
        const items = howRef.current ? Array.from(howRef.current.querySelectorAll("li")) : [];
        const lit = items.filter((li) => li.getBoundingClientRect().top < vh * 0.78).length;
        setActiveStep(Math.max(0, Math.min(3, lit - 1)));
      } else {
        const p2 = prog(howRef.current);
        setActiveStep(Math.min(3, Math.floor(p2 * 4.2)));
      }
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  // Laptop shows the big preview panel; phones show the preview inside the list.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 901px)");
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  // Close mobile menu on resize back to desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 900) setMobileMenuOpen(false);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Lock body scroll while the mobile menu is open
  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  const animateCount = (
    key: "devs" | "companies" | "match",
    from: number,
    to: number,
    duration: number
  ) => {
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setCounts((prev) => ({ ...prev, [key]: Math.floor(from + (to - from) * ease) }));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  // Count the stats up the first time they come into view
  useEffect(() => {
    if (lazyStats.visible && !counted) {
      setCounted(true);
      animateCount("devs", 0, 2000, 1600);
      animateCount("companies", 0, 38, 1200);
      animateCount("match", 0, 92, 1000);
    }
  }, [lazyStats.visible, counted]);

  // Drag the floating tags in the hero.
  const dragRef = useRef<{ el: HTMLElement; sx: number; sy: number; ox: number; oy: number } | null>(null);
  const onTagDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const ox = parseFloat(el.dataset.dx || "0");
    const oy = parseFloat(el.dataset.dy || "0");
    dragRef.current = { el, sx: e.clientX, sy: e.clientY, ox, oy };
    el.classList.add("is-held");
  };
  const onTagMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.el !== e.currentTarget) return;
    const dx = d.ox + e.clientX - d.sx;
    const dy = d.oy + e.clientY - d.sy;
    d.el.dataset.dx = String(dx);
    d.el.dataset.dy = String(dy);
    d.el.style.setProperty("--dx", `${dx}px`);
    d.el.style.setProperty("--dy", `${dy}px`);
  };
  const onTagUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    d.el.classList.remove("is-held");
    try {
      d.el.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    dragRef.current = null;
  };

  // Developer-only 4-step flow
  const steps = [
    {
      num: "01",
      title: "Connect GitHub",
      desc: "Link your repos. Antyl's AI reads your actual code and your resume.",
      icon: PX_GITHUB,
    },
    {
      num: "02",
      title: "Get verified",
      desc: "Answer 7 questions about your own projects. Takes 5 minutes.",
      icon: PX_LOCK,
    },
    {
      num: "03",
      title: "Set preferences",
      desc: "Choose role, location, salary and skills. That's it.",
      icon: PX_PREFS,
    },
    {
      num: "04",
      title: "Auto-apply runs for you",
      desc: "Every 6 hours, Antyl finds matching jobs and applies for you. Less applying. More interviews.",
      icon: PX_TREND,
    },
  ];

  const logos: Record<string, React.ReactElement> = {
    nextjs: (
      <svg width="28" height="28" viewBox="0 0 180 180" fill="none" xmlns="http://www.w3.org/2000/svg">
        <mask id="nxt-m" style={{ maskType: "alpha" }} maskUnits="userSpaceOnUse" x="0" y="0" width="180" height="180">
          <circle cx="90" cy="90" r="90" fill="black" />
        </mask>
        <g mask="url(#nxt-m)">
          <circle cx="90" cy="90" r="90" fill="black" />
          <path d="M149.508 157.52L69.142 54H54V125.97H66.12V69.38L140 164.845C143.333 162.614 146.51 160.165 149.508 157.52Z" fill="url(#nxt-g1)" />
          <rect x="115" y="54" width="12" height="72" fill="url(#nxt-g2)" />
        </g>
        <defs>
          <linearGradient id="nxt-g1" x1="109" y1="116.5" x2="144.5" y2="160.5" gradientUnits="userSpaceOnUse">
            <stop stopColor="white" /><stop offset="1" stopColor="white" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="nxt-g2" x1="121" y1="54" x2="120.8" y2="106.875" gradientUnits="userSpaceOnUse">
            <stop stopColor="white" /><stop offset="1" stopColor="white" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
    ),
    nodejs: (
      <svg width="28" height="32" viewBox="0 0 256 289" xmlns="http://www.w3.org/2000/svg">
        <path fill="#539E43" d="M128 288.5c-4 0-7.7-1.1-11.1-2.9l-35.3-20.9c-5.3-3-2.7-4-1-4.7 7.2-2.4 8.6-3 16.2-7.2.8-.4 1.9-.3 2.7.2l27.1 16.1c1.1.6 2.5.6 3.4 0l105.8-61.1c1.1-.6 1.8-1.9 1.8-3.1V83c0-1.3-.7-2.5-1.8-3.2L130.4 18.7c-1.1-.6-2.5-.6-3.4 0L21.3 79.8c-1.1.6-1.8 1.9-1.8 3.2v122.1c0 1.2.7 2.5 1.8 3.1l29 16.8c15.8 7.9 25.4-1.4 25.4-10.8V93.4c0-1.7 1.3-2.9 2.9-2.9h12.8c1.7 0 2.9 1.3 2.9 2.9v120.8c0 21-11.5 33.2-31.4 33.2-6.1 0-10.9 0-24.5-6.6l-27.9-16C4.4 220.5 0 212.9 0 204.8V82.7C0 74.5 4.4 67 11.6 63L117.4 1.9c7-4 16.3-4 23.2 0L246.4 62.9C253.6 67 258 74.5 258 82.7v122.1c0 8.1-4.4 15.7-11.6 19.7L140.6 285.5c-3.4 1.9-7.1 2.9-11.1 2.9h-1.5z"/>
      </svg>
    ),
    php: (
      <svg width="32" height="18" viewBox="0 0 256 92" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="128" cy="46" rx="128" ry="46" fill="#8892BF"/>
        <path fill="#fff" d="M35.88 22h18.8l-3.1 16h9.4c8.8 0 14.8 1.8 18 5.4 3 3.4 3.8 8.4 2.4 15-1.5 7.2-4.6 12.7-9.2 16.4-4.6 3.7-10.8 5.5-18.8 5.5H30L35.88 22zM52 64.5h6.7c3.4 0 5.9-.7 7.5-2.2 1.5-1.4 2.7-3.9 3.4-7.3.6-3.2.3-5.4-.9-6.6-1.2-1.2-3.7-1.8-7.5-1.8H55L52 64.5z"/>
        <path fill="#fff" d="M89.1 22h18.8l-3.1 16h9.4c8.8 0 14.8 1.8 18 5.4 3 3.4 3.8 8.4 2.4 15-1.5 7.2-4.6 12.7-9.2 16.4-4.6 3.7-10.8 5.5-18.8 5.5H83.2L89.1 22zM105.3 64.5H112c3.4 0 5.9-.7 7.5-2.2 1.5-1.4 2.7-3.9 3.4-7.3.6-3.2.3-5.4-.9-6.6-1.2-1.2-3.7-1.8-7.5-1.8h-6.2l-3 15.9z"/>
        <path fill="#fff" d="M145.3 22h18.5l-1.9 10h9.7c6.6 0 11.1 1.4 13.5 4.2 2.4 2.8 2.9 7 1.4 12.6l-5.5 26.8h-18.8l5.2-25.3c.6-2.8.4-4.6-.5-5.5-.9-.9-2.9-1.3-6-1.3h-7.8l-6.5 32.1h-18.5L145.3 22z"/>
      </svg>
    ),
    git: (
      <svg width="28" height="28" viewBox="0 0 92 92" xmlns="http://www.w3.org/2000/svg">
        <path fill="#F05133" d="M90.156 41.965L50.036 1.848a5.912 5.912 0 0 0-8.364 0l-8.33 8.33 10.566 10.566a7.03 7.03 0 0 1 7.23 1.684 7.043 7.043 0 0 1 1.673 7.277l10.183 10.184a7.026 7.026 0 0 1 7.278 1.672 7.04 7.04 0 0 1 0 9.957 7.045 7.045 0 0 1-9.961 0 7.038 7.038 0 0 1-1.532-7.66l-9.5-9.497V59.36a7.04 7.04 0 0 1 1.86 11.29 7.04 7.04 0 0 1-9.957 0 7.04 7.04 0 0 1 0-9.958 7.034 7.034 0 0 1 2.308-1.539V33.926a7.001 7.001 0 0 1-2.308-1.535 7.049 7.049 0 0 1-1.516-7.698L29.242 14.126 1.734 41.633a5.918 5.918 0 0 0 0 8.367l40.12 40.116a5.908 5.908 0 0 0 8.364 0l39.938-39.938a5.92 5.92 0 0 0 0-8.213"/>
      </svg>
    ),
    typescript: (
      <svg width="28" height="28" viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg">
        <rect width="256" height="256" rx="20" fill="#3178C6"/>
        <path fill="#fff" d="M150.518 200.475v27.62c4.492 2.302 9.805 4.028 15.938 5.179 6.133 1.151 12.597 1.726 19.393 1.726 6.622 0 12.914-.633 18.874-1.899 5.96-1.266 11.187-3.352 15.678-6.257 4.492-2.906 8.048-6.704 10.669-11.394 2.62-4.689 3.93-10.486 3.93-17.391 0-5.006-.749-9.394-2.246-13.163a30.748 30.748 0 0 0-6.479-10.055c-2.821-2.935-6.205-5.567-10.149-7.898-3.945-2.33-8.394-4.531-13.347-6.602-3.628-1.497-6.881-2.949-9.761-4.354-2.879-1.405-5.327-2.839-7.342-4.303-2.016-1.463-3.571-3.025-4.665-4.686-1.094-1.66-1.641-3.564-1.641-5.712 0-1.956.489-3.717 1.468-5.282.979-1.565 2.362-2.921 4.151-4.067 1.79-1.146 3.945-2.043 6.465-2.691 2.52-.647 5.327-.971 8.421-.971 2.248 0 4.581.158 6.999.475 2.418.317 4.836.793 7.255 1.429 2.419.636 4.75 1.457 6.998 2.462a33.256 33.256 0 0 1 6.134 3.633v-25.772c-4.09-1.566-8.584-2.717-13.482-3.452-4.899-.734-10.524-1.101-16.876-1.101-6.564 0-12.798.705-18.703 2.117-5.904 1.411-11.1 3.591-15.591 6.539-4.492 2.949-8.048 6.776-10.668 11.483-2.622 4.707-3.932 10.317-3.932 16.83 0 8.326 2.417 15.48 7.253 21.459 4.836 5.979 12.088 11.101 21.755 15.366 3.802 1.566 7.3 3.103 10.493 4.611 3.194 1.509 5.96 3.048 8.3 4.615 2.34 1.568 4.177 3.265 5.511 5.092 1.334 1.827 2.001 3.923 2.001 6.291 0 1.899-.404 3.659-1.211 5.282-.807 1.622-2.076 3.03-3.807 4.22-1.732 1.19-3.917 2.131-6.552 2.823-2.636.692-5.731 1.038-9.282 1.038-6.075 0-12.149-1.066-18.223-3.198-6.074-2.132-11.631-5.335-16.67-9.608zm-46.139-91.91H140.65v-23.675H41v23.675h35.345V233h28.034V108.565z"/>
      </svg>
    ),
    tailwind: (
      <svg width="28" height="18" viewBox="0 0 54 33" xmlns="http://www.w3.org/2000/svg">
        <path fillRule="evenodd" clipRule="evenodd" d="M27 0C19.8 0 15.3 3.6 13.5 10.8c2.7-3.6 5.85-4.95 9.45-4.05 2.054.514 3.522 2.004 5.147 3.653C30.744 13.09 33.808 16.2 40.5 16.2c7.2 0 11.7-3.6 13.5-10.8-2.7 3.6-5.85 4.95-9.45 4.05-2.054-.514-3.522-2.004-5.147-3.653C36.756 3.11 33.692 0 27 0zM13.5 16.2C6.3 16.2 1.8 19.8 0 27c2.7-3.6 5.85-4.95 9.45-4.05 2.054.514 3.522 2.004 5.147 3.653C17.244 29.29 20.308 32.4 27 32.4c7.2 0 11.7-3.6 13.5-10.8-2.7 3.6-5.85 4.95-9.45 4.05-2.054-.514-3.522-2.004-5.147-3.653C23.256 19.31 20.192 16.2 13.5 16.2z" fill="#38BDF8"/>
      </svg>
    ),
    sqlite: (
      <svg width="28" height="28" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <path fill="#0F7ACF" d="M79.998 1.428c-8.23 1.39-20.007 15.145-21.876 26.576-.944 5.754.586 10.157 4.514 12.847l1.97 1.315-1.126 1.386c-3.437 4.228-4.565 8.818-3.51 14.296 1.05 5.434.19 9.08-2.824 11.916-1.506 1.413-3.527 2.458-6.617 3.412l-2.047.63 1.25 2.1c4.41 7.406 3.843 15.668-1.496 21.615-2.24 2.49-2.024 2.475 3.97.278 17.484-6.37 34.267-22.015 42.097-39.68 4.15-9.418 5.407-18.61 3.695-26.97-1.575-7.696-5.37-12.787-11.26-15.01l-2.378-.9.784-1.52c2.023-3.93 2.652-8.918 1.718-13.647l-.518-2.643-1.346 2.199z"/>
        <path fill="#003B57" d="M32.067 10.172c-12.22 1.57-22.698 10.47-26.52 22.62-1.294 4.1-1.444 11.196-.338 15.6 2.4 9.6 10.07 17.836 20.028 21.574l2.37.895-.595 2.014c-1.83 6.19-1.41 13.4 1.14 19.83.83 2.1 1.61 3.63 1.74 3.4.12-.22-.11-1.9-.51-3.72-1.24-5.56-.31-12.3 2.44-17.57l1.43-2.74-2.18-1.16c-8.12-4.33-12.83-12.09-12.83-21.12 0-8.27 3.81-15.02 11.05-19.58 3.45-2.17 9.36-3.97 13.74-4.17 2.11-.1 2.2-.14 1.56-.72-3.39-3.1-5.42-7.63-5.67-12.61l-.13-2.58-2.44.31z"/>
      </svg>
    ),
    angular: (
      <svg width="28" height="28" viewBox="0 0 250 250" xmlns="http://www.w3.org/2000/svg">
        <path fill="#DD0031" d="M125 30L31.9 63.2l14.2 123.1L125 230l78.9-43.7 14.2-123.1z"/>
        <path fill="#C3002F" d="M125 30v22.2-.1V230l78.9-43.7 14.2-123.1L125 30z"/>
        <path fill="#fff" d="M125 52.1L66.8 182.6h21.7l11.7-29.2h49.4l11.7 29.2H183L125 52.1zm17 83.3h-34l17-40.9 17 40.9z"/>
      </svg>
    ),
    sql: (
      <svg width="28" height="28" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="50" cy="25" rx="38" ry="12" fill="#00758F"/>
        <path fill="#00758F" d="M12 25v15c0 6.627 17.013 12 38 12s38-5.373 38-12V25c0 6.627-17.013 12-38 12S12 31.627 12 25z"/>
        <path fill="#F29111" d="M12 40v15c0 6.627 17.013 12 38 12s38-5.373 38-12V40c0 6.627-17.013 12-38 12S12 46.627 12 40z"/>
        <path fill="#00758F" d="M12 55v15c0 6.627 17.013 12 38 12s38-5.373 38-12V55c0 6.627-17.013 12-38 12S12 61.627 12 55z"/>
      </svg>
    ),
  };

  const carouselSkills = [
    { key: "nextjs",      name: "Next.js" },
    { key: "nodejs",      name: "Node.js" },
    { key: "php",         name: "PHP" },
    { key: "git",         name: "Git" },
    { key: "sql",         name: "MySQL" },
    { key: "tailwind",    name: "Tailwind CSS" },
    { key: "typescript",  name: "TypeScript" },
    { key: "sqlite",      name: "SQLite" },
    { key: "angular",     name: "Angular" },
  ];

  // Developer-only testimonials for the photo cards
  const carouselTestimonials = [
    {
      quote: "Got 3 interview calls in the first week - without applying to a single job manually.",
      name: "Vanshika K.",
      role: "Frontend Engineer",
      company: "Razorpay",
      initials: "VK",
      score: 88,
      tier: "Expert",
      bg: "#FFE8E3",
      color: "#FF6B4D",
      photo: "/Girl.jpeg",
    },
    {
      quote: "Antyl proved my skills without a whiteboard test. My score opened doors I couldn't before.",
      name: "Priya S.",
      role: "Full-Stack Dev",
      company: "PhonePe",
      initials: "PS",
      score: 79,
      tier: "Advanced",
      bg: "#FFF4E3",
      color: "#FFB347",
      photo: "/girl2.jpeg",
    },
    {
      quote: "Auto-apply saved me hours every week. Woke up one morning with 2 interview requests waiting.",
      name: "Rahul M.",
      role: "Backend Engineer",
      company: "Swiggy",
      initials: "RM",
      score: 91,
      tier: "Expert",
      bg: "#EAFAF0",
      color: "#22C55E",
      photo: "/Boy.jpeg",
    },
    {
      quote: "I was skeptical, but the AI verification session actually asked smart questions about my own code.",
      name: "Dev P.",
      role: "DevOps Engineer",
      company: "CRED",
      initials: "DP",
      score: 83,
      tier: "Advanced",
      bg: "#E6F4FF",
      color: "#3B82F6",
      photo: "/boy2.jpeg",
    },
  ];

  // Animate the score number the first time the score section comes into view
  useEffect(() => {
    if (!lazyScore.visible) return;
    const target = 78;
    const duration = 1800;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setScoreCount(Math.floor(target * ease));
      if (progress < 1) requestAnimationFrame(tick);
      else setScoreCount(target);
    };
    requestAnimationFrame(tick);
  }, [lazyScore.visible]);

  const scoreDimensions = [
    { label: "Technical depth", value: 82 },
    { label: "Code quality", value: 74 },
    { label: "Project complexity", value: 80 },
    { label: "Communication", value: 68 },
  ];

  // Score tiers. The developer in the preview sits at 78 (Advanced).
  const tiers = [
    { name: "Beginner", range: "0–40", start: 0, end: 40, state: "done" },
    { name: "Mid", range: "41–65", start: 40, end: 65, state: "done" },
    { name: "Advanced", range: "66–85", start: 65, end: 85, state: "current" },
    { name: "Expert", range: "86–100", start: 85, end: 100, state: "next" },
  ];

  // The six features, each with a live preview.
  const features: { title: string; desc: React.ReactNode; icon: React.ReactNode; preview: React.ReactNode }[] = [
    {
      title: "Connect your portfolio",
      desc: "We securely connect with your portfolio to understand your real work and projects.",
      icon: <Briefcase size={22} strokeWidth={2.1} />,
      preview: (
        <div className="dv-pv dv-pv-connect">
          <span className="dv-pv-secure">
            <ShieldCheck size={16} strokeWidth={2.2} />
            Secure connection
          </span>
          <div className="dv-pv-nodes">
            <div className="dv-pv-node">
              <div>
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#FF6B4D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
              </div>
              <span>Portfolio</span>
            </div>
            <svg viewBox="0 0 48 14" fill="none" className="dv-pv-arrow" aria-hidden="true"><path d="M2 7h40m0 0l-5-5m5 5l-5 5" stroke="url(#pv-arrow-g)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/><defs><linearGradient id="pv-arrow-g" x1="0" y1="7" x2="48" y2="7" gradientUnits="userSpaceOnUse"><stop stopColor="#FF6B4D"/><stop offset="1" stopColor="#FFB347"/></linearGradient></defs></svg>
            <div className="dv-pv-node">
              <div>
                <Image src="/Antyl.png" alt="Antyl" width={44} height={44} style={{ objectFit: "contain" }} />
              </div>
              <span>Antyl</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: "Auto-apply runs for you",
      desc: "Every 6 hours, Antyl applies you to matching jobs automatically.",
      icon: <Send size={21} strokeWidth={2.1} />,
      preview: (
        <div className="dv-pv">
          {[{ text: "Applied to Frontend @ Microsoft", time: "2h ago" },{ text: "Applied to SDE II @ Meta", time: "4h ago" },{ text: "Applied to Full Stack @ SAP", time: "6h ago" }].map((item) => (
            <div key={item.text} className="dv-pv-row">
              <span className="dv-pv-check"><Check size={15} strokeWidth={3} /></span>
              <span className="dv-pv-t dv-pv-grow">{item.text}</span>
              <span className="dv-pv-time">{item.time}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      title: "Antyl Score",
      desc: "One score from 0–100 that tells the whole story. Carries across every job application on Antyl.",
      icon: <Gauge size={22} strokeWidth={2.1} />,
      preview: (
        <div className="dv-pv">
          <div className="dv-pv-score">
            <div className="dv-pv-ring">
              <svg width="112" height="112" viewBox="0 0 100 100" style={{ transform: "rotate(-90deg)" }}><circle cx="50" cy="50" r="42" fill="none" stroke="#F1ECE6" strokeWidth="9" /><circle className="v" cx="50" cy="50" r="42" fill="none" stroke="url(#pv-ring-g)" strokeWidth="9" strokeDasharray="206 58" strokeLinecap="round" /><defs><linearGradient id="pv-ring-g" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stopColor="#FF6B4D"/><stop offset="100%" stopColor="#FFB347"/></linearGradient></defs></svg>
              <div className="dv-pv-ring-num"><b>78</b><span>/ 100</span></div>
            </div>
            <div className="dv-pv-bars">
              {[{ label: "Code quality", value: 82 },{ label: "Architecture", value: 75 },{ label: "Consistency", value: 80 },{ label: "Impact", value: 74 }].map((d) => (
                <div key={d.label}>
                  <div className="dv-pv-bar-top"><span>{d.label}</span><b>{d.value}%</b></div>
                  <div className="dv-pv-bar"><i style={{ width: `${d.value}%` }} /></div>
                </div>
              ))}
            </div>
          </div>
          <div className="dv-pv-tags">
            <span className="an-tier">Advanced</span>
            <span className="dv-pv-top">Top 18% of developers</span>
          </div>
        </div>
      ),
    },
    {
      title: "Application tracking",
      desc: "See every job you've been auto-applied to and its live status, in one dashboard.",
      icon: <ListChecks size={22} strokeWidth={2.1} />,
      preview: (
        <div className="dv-pv">
          {[{ company: "Microsoft", role: "Frontend Engineer", time: "Applied 2h ago", status: "Interview", statusColor: "#6D28D9", statusBg: "#F1ECFE" },{ company: "Google", role: "SDE II", time: "Applied 5h ago", status: "Offer", statusColor: "#047857", statusBg: "#E7F8F0" },{ company: "McKinsey", role: "Full Stack Dev", time: "Applied 8h ago", status: "Applied", statusColor: "#B45309", statusBg: "#FFF1DC" }].map((item) => (
            <div key={item.company} className="dv-pv-row">
              <span className="dv-pv-co">{item.company[0]}</span>
              <div className="dv-pv-txt">
                <div className="dv-pv-t">{item.company}</div>
                <div className="dv-pv-s">{item.role} · {item.time}</div>
              </div>
              <span className="dv-pv-pill" style={{ color: item.statusColor, background: item.statusBg }}>{item.status}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      title: "Score improvement tips",
      desc: (
        <>
          Get <strong className="ft-strong">AI-powered</strong> suggestions based on <strong className="ft-strong">current industry demands</strong> and what top companies are hiring for.
        </>
      ),
      icon: <Lightbulb size={22} strokeWidth={2.1} />,
      preview: (
        <div className="dv-pv">
          {[{ icon: "🎯", text: "Learn System Design — required by Meta, Google", priority: "High", color: "#FFFFFF", bg: "#FF6B4D" },{ icon: "📊", text: "Add AWS/Cloud certs — trending at SAP, Microsoft", priority: "Med", color: "#B45309", bg: "#FFF1DC" },{ icon: "🤖", text: "Build AI/ML projects — top demand in industry", priority: "Hot", color: "#047857", bg: "#E7F8F0" }].map((tip) => (
            <div key={tip.text} className="dv-pv-row">
              <span className="dv-pv-emoji">{tip.icon}</span>
              <span className="dv-pv-t dv-pv-grow">{tip.text}</span>
              <span className="dv-pv-pill" style={{ color: tip.color, background: tip.bg }}>{tip.priority}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      title: "Seen by real recruiters",
      desc: "Verified companies filter candidates by Antyl Score - your profile surfaces to people actively hiring.",
      icon: <Eye size={22} strokeWidth={2.1} />,
      preview: (
        <div className="dv-pv">
          {[{ name: "Priya M.", company: "Google", action: "Viewed your profile", time: "1h ago" },{ name: "Rahul K.", company: "Microsoft", action: "Shortlisted you", time: "3h ago" },{ name: "Anika S.", company: "McKinsey", action: "Sent interview invite", time: "5h ago" }].map((r) => (
            <div key={r.name} className="dv-pv-row">
              <span className="dv-pv-av">{r.name.split(" ").map((n) => n[0]).join("")}</span>
              <div className="dv-pv-txt">
                <div className="dv-pv-t">{r.name} <span className="dv-pv-muted">· {r.company}</span></div>
                <div className="dv-pv-act">{r.action}</div>
              </div>
              <span className="dv-pv-time">{r.time}</span>
            </div>
          ))}
        </div>
      ),
    },
  ];

  // Cards that drop into the hero and pile up (drag them around).
  // x = left %, b = distance from the floor (in card text sizes), d = drop delay.
  // xs / bs are the phone positions; phone: false hides the card on small screens.
  const tags = [
    { tone: "wh", label: "Antyl Score", value: "78", x: 5, b: 2.4, xs: 3, bs: 2.6, r: -6, size: 1.2, d: 0, phone: true },
    { tone: "bk", label: "Microsoft · Frontend", value: "Interview", x: 23, b: 2.1, xs: 0, bs: 0, r: 4, size: 1, d: 0.16, phone: false },
    { tone: "wh", label: "Google · SDE II", value: "Offer", x: 41, b: 2.3, xs: 0, bs: 0, r: -3, size: 1.05, d: 0.3, phone: false },
    { tone: "bk", label: "Auto-apply", value: "Every 6 hours", x: 57, b: 2.1, xs: 47, bs: 2.4, r: 5, size: 1.05, d: 0.1, phone: true },
    { tone: "pe", label: "Match accuracy", value: "92%", x: 78, b: 2.5, xs: 57, bs: 7.4, r: -5, size: 1.1, d: 0.22, phone: true },
    { tone: "pe", label: "SDE II @ Meta", value: "Applied", x: 30, b: 7.1, xs: 10, bs: 9.3, r: -8, size: 1.08, d: 0.55, phone: true },
    { tone: "wh", label: "Verified developers", value: "2000+", x: 66, b: 6.9, xs: 0, bs: 0, r: 7, size: 1, d: 0.68, phone: false },
  ];

  const rv = (v: boolean) => `dv-rv${v ? " is-in" : ""}`;
  const dimsOn = lazyScore.visible;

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

        /* ================= THIS PAGE: developer home (Antyl orange + cream, dot-matrix motion) ================= */

        /* One font for every bit of this page, even if a global stylesheet sets another */
        .dv, .dv *, .dv-top, .dv-top *, .an-menu, .an-menu *, .dv-intro, .dv-intro * { font-family: var(--font); }

        html, body { background: #FFF8ED; }
        html.dv-opening { overflow: hidden; }

        .dv { --hot: #FF6B4D; --mute: #6B6560; --line: #E8E4DF; --m: max(20px, 5vw, calc((100vw - 1440px) / 2));
          --orange: radial-gradient(80% 55% at 50% 108%, rgba(255,216,77,.55), rgba(255,216,77,0) 70%), linear-gradient(#FF6B4D, #FF6B4D 34%, #FF8A5B 68%, #FFB347);
          --grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.16'/%3E%3C/svg%3E");
          background: #FFF8ED; color: var(--ink); overflow-x: clip; letter-spacing: -.012em; }
        .dv-in { margin-inline: var(--m); }
        .dv h1, .dv h2, .dv h3 { font-weight: 600; text-wrap: balance; }
        .dv h2 { font-size: clamp(38px, 5.2vw, 84px); line-height: 1; letter-spacing: -.045em; max-width: 14em; }
        .dv-lbl { font-size: 15px; font-weight: 700; letter-spacing: -.01em; }
        .dv-lead { font-size: clamp(17px, 1.35vw, 21px); line-height: 1.45; color: var(--mute); }

        .dv-b { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 54px; padding: 12px 28px; border: 1.5px solid #fff; border-radius: 99px; background: #fff;
          color: var(--ink); font-size: 16.5px; font-weight: 600; letter-spacing: -.01em; text-decoration: none; white-space: nowrap; cursor: pointer;
          box-shadow: 0 10px 24px -14px rgba(140,60,20,.55); transition: background .25s ease, color .25s ease, border-color .25s ease, transform .2s var(--ease); }
        .dv-b:hover { background: var(--ink); border-color: var(--ink); color: #fff; }
        .dv-b:active { transform: scale(.97); }
        .dv-b.o { background: transparent; color: #fff; border-color: rgba(255,255,255,.85); box-shadow: none; }
        .dv-b.o:hover { background: #fff; border-color: #fff; color: var(--ink); }
        .dv-b svg { flex-shrink: 0; }

        /* ── Opening ── */
        .dv-intro { position: fixed; inset: 0; z-index: 200; background: #FFF8ED; transition: opacity .5s ease, transform .5s var(--ease); }
        .dv-intro canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
        .dv-intro.is-leaving { opacity: 0; transform: scale(1.04); pointer-events: none; }
        .dv-skip { position: absolute; right: 22px; bottom: calc(22px + env(safe-area-inset-bottom)); min-height: 44px; padding: 8px 24px; border: 1px solid rgba(26,26,26,.25); border-radius: 99px;
          background: rgba(255,255,255,.88); color: var(--ink); font-size: 15px; font-weight: 600; cursor: pointer; -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
          transition: background .2s, color .2s, border-color .2s; }
        .dv-skip:hover { background: var(--ink); border-color: var(--ink); color: #fff; }

        /* ── Header ── */
        .dv-top { position: sticky; top: 0; z-index: 60; background: #fff; color: var(--ink); transition: box-shadow .25s; }
        .dv-top.is-scrolled { box-shadow: 0 1px 0 rgba(17,17,26,.08), 0 10px 30px -18px rgba(17,17,26,.3); }
        .dv-top-in { display: flex; align-items: center; gap: 34px; min-height: 76px; margin-inline: max(20px, 5vw, calc((100vw - 1440px) / 2)); }
        .dv-logo { display: flex; align-items: center; flex-shrink: 0; }
        .dv-nav { display: flex; align-items: center; gap: 30px; margin-left: auto; }
        .dv-nav a { padding: 8px 0; border-bottom: 2px solid transparent; font-size: 15.5px; font-weight: 600; color: var(--ink); text-decoration: none; transition: border-color .2s; }
        .dv-nav a:hover { border-color: var(--coral); }
        .dv-top-act { display: flex; align-items: center; gap: 10px; }
        .dv-login { padding: 8px 6px; font-size: 15.5px; font-weight: 600; color: var(--ink); text-decoration: none; }
        .dv-login:hover { text-decoration: underline; text-underline-offset: 4px; }
        .dv-cta-top { display: inline-flex; align-items: center; min-height: 46px; padding: 0 22px; border-radius: 99px; background: var(--coral); color: #fff; font-size: 15px; font-weight: 600;
          text-decoration: none; white-space: nowrap; box-shadow: 0 8px 18px -10px rgba(255,107,77,.85); transition: background .2s, box-shadow .2s; }
        .dv-cta-top:hover { background: var(--ink); box-shadow: none; }
        .dv-top .an-burger { box-shadow: none; background: transparent; }

        /* ── Hero ── */
        .dv-hero { position: relative; isolation: isolate; overflow: hidden; height: calc(100svh - 76px); min-height: 640px; color: #fff; background: var(--grain), var(--orange); }
        .dv-hc { position: relative; z-index: 3; padding: clamp(30px, 6svh, 64px) var(--m) 0; text-align: center; pointer-events: none; }
        .dv-eye { display: inline-flex; align-items: center; gap: 9px; min-height: 36px; margin-bottom: 22px; padding: 0 16px 0 12px; border-radius: 99px; background: rgba(255,255,255,.18);
          box-shadow: inset 0 0 0 1px rgba(255,255,255,.4); font-size: 15px; font-weight: 600; opacity: 0; transform: translateY(10px); transition: opacity .6s ease .1s, transform .6s var(--ease) .1s; }
        .dv-eye i { width: 8px; height: 8px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 4px rgba(255,255,255,.28); }
        .dv-h1 { font-size: clamp(36px, min(5.7vw, 9svh), 100px); line-height: .98; letter-spacing: -.045em; }
        .dv-h1 > span { display: block; overflow: hidden; padding: 0 .1em .06em; margin: 0 -.1em -.06em; }
        .dv-h1 b { display: block; font-weight: inherit; transform: translateY(112%); transition: transform .85s cubic-bezier(.2, .8, .2, 1) var(--d); }
        .dv-sub { overflow: hidden; margin-top: clamp(10px, 1.8svh, 18px); padding-bottom: .08em; font-size: clamp(20px, min(2.1vw, 3.6svh), 32px); font-weight: 600; letter-spacing: -.03em; line-height: 1.15; }
        .dv-sub b { display: block; font-weight: inherit; transform: translateY(115%); transition: transform .85s cubic-bezier(.2, .8, .2, 1) .26s; }
        .dv-hero.is-in .dv-sub b { transform: none; }
        .dv-foot { display: flex; justify-content: center; align-items: center; flex-wrap: wrap; gap: 14px 22px; margin-top: clamp(20px, 3.4svh, 34px); opacity: 0; transition: opacity .6s ease .45s; }
        .dv-foot .dv-b { pointer-events: auto; }
        .dv-proof { display: flex; align-items: center; gap: 12px; font-size: 15.5px; font-weight: 600; }
        .dv-av { display: flex; }
        .dv-av span { width: 32px; height: 32px; border-radius: 50%; border: 2px solid #FF6B4D; display: grid; place-items: center; margin-left: -8px; font-size: 11px; font-weight: 800; }
        .dv-av span:first-child { margin-left: 0; }
        .dv-hero.is-in .dv-eye { opacity: 1; transform: none; }
        .dv-hero.is-in .dv-h1 b { transform: none; }
        .dv-hero.is-in .dv-foot { opacity: 1; }
        .dv-promise { margin-top: 18px; font-size: 14.5px; font-weight: 600; color: #fff; opacity: 0; transition: opacity .6s ease .6s; }
        .dv-hero.is-in .dv-promise { opacity: .92; }

        .dv-floor { position: absolute; z-index: 1; inset: auto 0 0; height: 52%; pointer-events: none; opacity: 0; transition: opacity 1.2s ease .3s;
          background-image: radial-gradient(rgba(255,255,255,.42) 1.4px, transparent 1.7px); background-size: 22px 22px; animation: dvFloor 14s linear infinite;
          -webkit-mask-image: linear-gradient(transparent, #000 75%); mask-image: linear-gradient(transparent, #000 75%); }
        .dv-hero.is-in .dv-floor { opacity: .6; }
        .dv-tags { position: absolute; inset: 0; z-index: 2; }
        .dv-tag { position: absolute; left: calc(var(--x) * 1%); bottom: calc(var(--b) * 1em); font-size: calc(clamp(12.5px, 1.18vw, 19px) * var(--s)); cursor: grab; touch-action: none;
          user-select: none; -webkit-user-select: none; transform: translate(var(--dx, 0px), var(--dy, 0px)) rotate(calc(var(--r) * 1deg)); transition: transform .3s var(--ease); }
        .dv-tag.is-held { cursor: grabbing; transition: none; transform: translate(var(--dx, 0px), var(--dy, 0px)) rotate(0deg) scale(1.06); z-index: 5; }
        .dv-tag-fall { display: block; transform: translateY(-140svh); }
        .dv-hero.is-in .dv-tag-fall { animation: dvFall 1.35s var(--d) both; }
        .dv-tag-in { display: flex; flex-direction: column; justify-content: space-between; gap: .9em; min-width: 9.5em; padding: 1em 1.15em; border-radius: .9em; line-height: 1.15;
          box-shadow: 0 .8em 1.8em rgba(150,60,20,.3); animation: dvBob 6s ease-in-out infinite; animation-delay: var(--bob); }
        .dv-tag.is-held .dv-tag-in { animation-play-state: paused; box-shadow: 0 1.4em 2.6em rgba(150,60,20,.38); }
        .dv-tag-in span { font-size: .92em; font-weight: 600; white-space: nowrap; }
        .dv-tag-in strong { font-size: 1.7em; font-weight: 600; letter-spacing: -.05em; line-height: 1; white-space: nowrap; }
        .dv-tag.wh .dv-tag-in { background: #fff; color: var(--ink); }
        .dv-tag.wh strong { color: var(--coral); }
        .dv-tag.bk .dv-tag-in { background: var(--ink); color: #fff; }
        .dv-tag.bk strong { color: #FFB347; }
        .dv-tag.pe .dv-tag-in { background: #FFE9DA; color: var(--ink); }
        .dv-drag { position: absolute; left: 50%; bottom: 12px; z-index: 3; transform: translateX(-50%); font-size: 14px; font-weight: 600; white-space: nowrap;
          color: rgba(26,26,26,.62); opacity: 0; transition: opacity .6s ease 2.4s; pointer-events: none; }
        .dv-hero.is-in .dv-drag { opacity: 1; }

        /* ── Pinned: Swipe / Auto-apply + phone ── */
        .dv-two-wrap { position: relative; height: 230svh; background: #FFF8ED; }
        .dv-two { position: sticky; top: 76px; height: calc(100svh - 76px); min-height: 620px; overflow: hidden; display: flex; align-items: center; justify-content: space-between; gap: 40px;
          padding: 40px var(--m);
          background: radial-gradient(44% 62% at 84% 55%, rgba(255,179,71,.42), rgba(255,179,71,0) 72%), radial-gradient(40% 50% at 8% 100%, rgba(255,107,77,.14), rgba(255,107,77,0) 70%), #FFF8ED; }
        .dv-sky { position: absolute; inset: 0; z-index: 0; pointer-events: none; opacity: .55;
          background-image: radial-gradient(rgba(255,107,77,.4) 1.2px, transparent 1.4px); background-size: 26px 26px;
          -webkit-mask-image: radial-gradient(60% 60% at 30% 40%, #000, transparent 80%); mask-image: radial-gradient(60% 60% at 30% 40%, #000, transparent 80%); animation: dvSky 18s linear infinite; }
        .dv-two-txt { position: relative; z-index: 1; max-width: 860px; }
        .dv-rows { font-size: clamp(42px, min(6.2vw, 10.5svh), 108px); line-height: 1; letter-spacing: -.045em; max-width: none !important; }
        .dv-rw { display: flex; align-items: center; flex-wrap: wrap; opacity: .26; transition: opacity .6s ease; }
        .dv-rw + .dv-rw { margin-top: .22em; }
        .dv-rw > .dv-ph { flex-basis: 100%; }
        .dv-rw.on { opacity: 1; }
        .dv-ip { flex: none; width: 1.1em; height: 1.1em; margin: 0 .18em 0 .2em; transition: transform .6s cubic-bezier(.2, 1.6, .4, 1); }
        .dv-rw.on .dv-ip { transform: scale(1.14); }
        .dv-two-lead { max-width: 30em; margin-top: 30px; }

        .dv-phw { position: relative; z-index: 1; flex: none; width: 20em; height: 41.7em; font-size: min(calc((100svh - 160px) / 41.7), 1.55vw, 20px); }
        .dv-phone { position: relative; width: 100%; height: 100%; padding: .75em; border-radius: 3.3em; background: #0b0b0b; box-shadow: 0 0 0 .14em #d6cfc6, 0 1.6em 3em rgba(140,60,20,.28);
          color: #111; font-weight: 600; line-height: 1.25; }
        .dv-scr { position: relative; height: 100%; overflow: hidden; border-radius: 2.65em; background: #fff; }
        .dv-isl { position: absolute; z-index: 6; left: 50%; top: .5em; width: 5.9em; height: 1.75em; margin-left: -2.95em; border-radius: 1em; background: #000; }
        .dv-st { position: absolute; z-index: 5; inset: 0 0 auto; height: 3em; display: flex; justify-content: space-between; padding: .95em 1.3em 0 2.2em; background: #fff; }
        .dv-st b { font-size: .8em; }
        .dv-st i { display: block; width: 3.2em; height: .7em; border-radius: .2em; background: linear-gradient(90deg, #111 0 30%, transparent 30% 38%, #111 38% 60%, transparent 60% 68%, #111 68%); }
        .dv-sc { position: absolute; inset: 3em 0 3.9em; display: block; padding: .2em 1em 0; background: #fff; }
        .dv-hd { display: flex; justify-content: space-between; align-items: center; }
        .dv-hd b { font-size: 1.55em; font-weight: 600; letter-spacing: -.05em; }
        .dv-hd span { padding: .6em 1em; border-radius: 9em; background: #f1f0ec; font-size: .55em; }
        .dv-sub2 { margin: 1.2em 0 .8em; font-size: .76em; color: #555; }
        .dv-oc { position: relative; height: 14.6em; overflow: hidden; display: flex; flex-direction: column; padding: 1em 1.1em 1em; border-radius: 1.15em; background: #111; color: #fff;
          box-shadow: 0 0 0 .2em #FF6B4D; }
        .dv-oc .rg { position: absolute; width: 5em; height: 5em; right: -1.1em; top: -1.3em; border: .52em solid #FF6B4D; border-radius: 50%; }
        .dv-oc .n { display: flex; align-items: center; gap: .5em; font-size: .76em; }
        .dv-oc .n i { width: 1.75em; height: 1.75em; border-radius: 50%; display: grid; place-items: center; background: #fff; color: #111; font-style: normal; font-weight: 600; font-size: .95em; }
        .dv-oc .v { margin-top: .32em; font-size: 3.6em; font-weight: 600; letter-spacing: -.07em; line-height: 1; }
        .dv-oc .v small { font-size: .3em; letter-spacing: 0; font-weight: 500; color: #bbb; }
        .dv-oc .e { margin-top: .5em; font-size: .86em; font-weight: 500; white-space: nowrap; color: #e8e8e8; }
        .dv-oc .f { margin-top: auto; display: flex; align-items: center; gap: .5em; padding-top: .9em; border-top: .08em solid rgba(255,255,255,.16); font-size: .72em; }
        .dv-oc .f svg { width: 1.25em; height: 1.25em; color: #34D399; flex: none; }
        .dv-oc .f span { margin-left: auto; font-weight: 400; color: #cfcfcf; }
        .dv-li { display: flex; align-items: center; gap: .7em; height: 4.3em; margin-top: .7em; padding: .8em; border: .08em solid #e6e4df; border-radius: 1em; }
        .dv-li > i { width: 2.6em; height: 2.6em; border-radius: .5em; display: grid; place-items: center; flex: none; background: #FF6B4D; color: #fff; font-style: normal; font-weight: 600; }
        .dv-li b { display: block; font-size: .72em; }
        .dv-li span { font-size: .6em; font-weight: 400; color: #6a6a6a; }
        .dv-s2 { overflow: hidden; }
        .dv-gd { display: grid; gap: .6em; margin-top: 1em; }
        .dv-gr { display: flex; align-items: center; gap: .6em; padding: .75em; border-radius: .9em; background: #f5f4f1; }
        .dv-gr > i { width: 2.3em; height: 2.3em; border-radius: .55em; display: grid; place-items: center; flex: none; background: #fff; box-shadow: 0 0 0 .08em #e6e4df; font-style: normal; font-weight: 600; font-size: .9em; }
        .dv-gr div { flex: 1; min-width: 0; }
        .dv-gr b { display: block; font-size: .72em; }
        .dv-gr span { display: block; font-size: .56em; font-weight: 400; color: #6a6a6a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .dv-gr em { flex: none; padding: .35em .6em; border-radius: .5em; font-size: .55em; font-style: normal; }
        .dv-tap { position: absolute; z-index: 4; left: 9em; top: 16.5em; width: 2.4em; height: 2.4em; border: .12em solid #fff; border-radius: 50%; background: rgba(255,255,255,.5); opacity: 0; }
        .dv-tst { position: absolute; z-index: 4; left: .85em; right: .85em; bottom: 4.4em; display: flex; align-items: center; gap: .6em; padding: .65em .7em; border-radius: .8em; background: #111; color: #fff;
          box-shadow: 0 .5em 1.4em rgba(0,0,0,.3); }
        .dv-tst svg { width: .95em; height: .95em; color: #34D399; flex: none; }
        .dv-tst b { display: block; font-size: .7em; }
        .dv-tst span { font-size: .6em; font-weight: 400; }
        .dv-tb { position: absolute; z-index: 5; inset: auto 0 0; height: 3.9em; display: flex; justify-content: space-around; align-items: flex-start; padding: .95em .4em 0;
          border-top: .06em solid #e2e0db; background: #fff; color: #a3a3a3; }
        .dv-tb svg { width: 1.3em; height: 1.3em; }
        .dv-tb .on { color: #FF6B4D; }
        .dv-phone, .dv-phone * { --T: 10s; }
        .dv-phone { animation: dvZoom var(--T) infinite both; }
        .dv-s1 { animation: dvS1 var(--T) infinite both; }
        .dv-s2 { animation: dvS2 var(--T) infinite both; }
        .dv-gd { animation: dvGd var(--T) infinite both; }
        .dv-oc { animation: dvOc var(--T) infinite both; }
        .dv-li { animation: dvLi var(--T) infinite both; }
        .dv-li + .dv-li { animation-delay: .14s; }
        .dv-tst { animation: dvTst var(--T) infinite both; }
        .dv-tap { animation: dvTap var(--T) infinite both; }
        .dv-phone:not(.on), .dv-phone:not(.on) * { animation-play-state: paused; }

        /* ── Network: stack marquee + numbers ── */
        .dv-net { padding: 112px 0; background: #fff; }
        .dv-lgs { display: grid; grid-template-columns: minmax(0, .62fr) minmax(0, 1fr); align-items: center; gap: clamp(32px, 6vw, 110px); }
        .dv-lgs h2 { font-size: clamp(30px, 3.2vw, 52px); line-height: 1.04; }
        .dv-mq { overflow: hidden; -webkit-mask-image: linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent); mask-image: linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent); }
        .dv-mqr { display: flex; width: max-content; animation: dvMarquee 36s linear infinite; }
        .dv-mq:hover .dv-mqr { animation-play-state: paused; }
        .dv-mqr > span { display: flex; align-items: center; gap: 12px; height: 84px; margin-right: clamp(44px, 5vw, 80px); flex: none; }
        .dv-mqr i { width: 44px; height: 44px; border-radius: 13px; display: grid; place-items: center; background: #FFF8ED; box-shadow: inset 0 0 0 1px var(--line); flex: none; }
        .dv-mqr i svg { width: 24px; height: 24px; }
        .dv-mqr b { font-size: 20px; font-weight: 600; white-space: nowrap; }
        .dv-dl { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 28px; margin: 84px 0 0; }
        .dv-dl div { display: flex; flex-direction: column-reverse; align-items: center; padding-top: 26px; border-top: 1.5px solid var(--ink); text-align: center; }
        .dv-dl dt { color: var(--mute); }
        .dv-dl dd { margin: 0 0 10px; font-size: clamp(46px, 5.4vw, 88px); font-weight: 600; letter-spacing: -.05em; line-height: 1; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .dv-dl dd i { font-style: normal; color: var(--hot); }

        /* ── Two big cards ── */
        .dv-go { padding: 112px 0; background: #FFF8ED; }
        .dv-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; margin-top: 56px; }
        .dv-card { position: relative; display: flex; flex-direction: column; overflow: hidden; border-radius: 24px; background: #fff; box-shadow: var(--sh-1); isolation: isolate;
          transition: transform .45s var(--ease), box-shadow .45s var(--ease); }
        .dv-card:hover { transform: translateY(-4px); box-shadow: var(--sh-2); }
        .dv-vid, .dv-rec { position: relative; flex: none; height: clamp(260px, 30vw, 440px); overflow: hidden; }
        .dv-vid { background: var(--ink); }
        .dv-card-txt { position: relative; padding: 26px 30px 30px; }
        .dv-card-txt .dv-lbl { color: var(--coral); }
        .dv-card h3 { margin-top: 8px; font-size: clamp(26px, 2.4vw, 40px); line-height: 1.04; letter-spacing: -.04em; }
        .dv-card p { max-width: 29em; margin: 12px 0 18px; color: var(--mute); font-size: 17px; line-height: 1.5; }
        .dv-card-link { display: inline-flex; align-items: center; gap: 6px; padding: 0; border: 0; background: none; color: var(--ink); font-size: 16.5px; font-weight: 600; text-decoration: underline;
          text-decoration-color: var(--coral); text-decoration-thickness: 2px; text-underline-offset: 6px; cursor: pointer; }
        .dv-card-link svg { color: var(--coral); transition: transform .2s var(--ease); }
        .dv-card:hover .dv-card-link svg { transform: translateX(4px); }
        .dv-vid img { width: 100%; height: 100%; object-fit: cover; animation: dvKen 16s ease-in-out infinite alternate; }
        .dv-play { position: absolute; z-index: 3; left: 50%; top: 50%; width: 88px; height: 88px; margin: -44px 0 0 -44px; border: 0; border-radius: 50%; display: grid; place-items: center; background: #fff;
          box-shadow: 0 16px 40px -10px rgba(0,0,0,.5); cursor: pointer; transition: transform .25s cubic-bezier(.34, 1.56, .64, 1); }
        .dv-play::before { content: ''; position: absolute; inset: -12px; border-radius: 50%; border: 2px solid rgba(255,255,255,.7); animation: dvPulse 2.6s ease-out infinite; }
        .dv-play svg { margin-left: 5px; }
        .dv-play:hover { transform: scale(1.08); }
        .dv-iframe { position: absolute; inset: 0; z-index: 5; width: 100%; height: 100%; border: 0; }
        .dv-rec { background: var(--grain), linear-gradient(135deg, #FF6B4D, #FF8A5B 45%, #FFB347 80%, #FFD84D); }
        .dv-rec figure { position: absolute; margin: 0; overflow: hidden; border-radius: 16px; box-shadow: 0 14px 30px -12px rgba(140,60,20,.5); animation: dvFloat 7s ease-in-out infinite alternate; }
        .dv-rec figure img { width: 100%; height: 100%; object-fit: cover; object-position: center 25%; display: block; }
        .dv-rec figure:nth-child(1) { left: 6%; top: 9%; width: 25%; height: 40%; }
        .dv-rec figure:nth-child(2) { right: 7%; top: 7%; width: 23%; height: 34%; animation-delay: -2s; }
        .dv-rec figure:nth-child(3) { left: 10%; bottom: 8%; width: 22%; height: 34%; animation-delay: -4s; }
        .dv-rec figure:nth-child(4) { right: 6%; bottom: 10%; width: 26%; height: 38%; animation-delay: -5s; }
        .dv-rec-card { position: absolute; left: 50%; top: 50%; width: min(250px, 46%); padding: 18px 20px; border-radius: 18px; background: #fff; color: var(--ink); transform: translate(-50%, -50%);
          box-shadow: 0 24px 50px -16px rgba(140,60,20,.55); animation: dvFloatC 6s ease-in-out infinite alternate; }
        .dv-rec-card small { font-size: 13.5px; font-weight: 700; color: var(--mute); }
        .dv-rec-card b { display: block; margin: 6px 0 2px; font-size: clamp(38px, 4vw, 60px); font-weight: 600; letter-spacing: -.06em; line-height: 1; color: var(--coral); }
        .dv-rec-card span { font-size: 14px; font-weight: 600; }

        /* ── Features: pick one, see it working ── */
        .dv-why { padding: 112px 0; background: #fff; }
        .dv-fx { display: grid; grid-template-columns: minmax(0, .95fr) minmax(0, 1.05fr); gap: clamp(32px, 5vw, 96px); margin-top: 24px; }
        .dv-fl-list { list-style: none; margin: 0; padding: 0 0 max(140px, 22svh); }
        .dv-fi-item { position: relative; display: flex; flex-direction: column; justify-content: center; min-height: max(340px, 50svh); border-top: 1.5px solid var(--line);
          opacity: .28; transition: opacity .5s ease; }
        .dv-fi-item:first-child { border-top: 0; }
        .dv-fi-item.on { opacity: 1; }
        .dv-fi-item::before { content: ''; position: absolute; left: 0; top: -1.5px; height: 2px; width: 0; background: var(--coral); transition: width .7s var(--ease); }
        .dv-fi-item:first-child::before { display: none; }
        .dv-fi-item.on::before { width: 100%; }
        .dv-fi-row { position: relative; display: grid; grid-template-columns: 56px minmax(0, 1fr) auto; align-items: center; gap: 14px; width: 100%; padding: 0; border: 0;
          background: none; color: var(--ink); text-align: left; cursor: pointer; }
        .dv-fi-n { font-size: 16px; font-weight: 700; color: var(--gray3); font-variant-numeric: tabular-nums; transition: color .3s; }
        .dv-fi-t { font-size: clamp(28px, 2.8vw, 46px); font-weight: 600; letter-spacing: -.04em; line-height: 1.05; transition: transform .5s var(--ease); }
        .dv-fi-ic { width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center; background: #FFF8ED; color: var(--gray4);
          transition: transform .5s cubic-bezier(.34, 1.56, .64, 1), background .3s, color .3s, box-shadow .3s; }
        .dv-fi-ic svg { width: 22px; height: 22px; }
        .dv-fi-item.on .dv-fi-n { color: var(--coral); }
        .dv-fi-item.on .dv-fi-t { transform: translateX(4px); }
        .dv-fi-item.on .dv-fi-ic { transform: rotate(-8deg) scale(1.06); background: var(--coral); color: #fff; box-shadow: 0 12px 24px -12px rgba(255,107,77,.9); }
        .dv-fi-d { display: grid; grid-template-rows: 1fr; transition: grid-template-rows .55s var(--ease); }
        .dv-fi-d > div { overflow: hidden; }
        .dv-fi-d p { max-width: 28em; padding: 16px 0 0 70px; color: var(--mute); font-size: 18px; line-height: 1.5; }
        .ft-strong { color: var(--ink); font-weight: 700; }

        .dv-fx-r { position: relative; }
        .dv-stage { position: sticky; top: max(96px, calc(50svh - 280px + 38px)); display: grid; place-items: center; min-height: 560px; padding: 48px clamp(24px, 3.5vw, 56px); overflow: hidden; isolation: isolate; border-radius: 30px;
          background: var(--grain), radial-gradient(60% 60% at 82% 8%, rgba(255,216,77,.55), rgba(255,216,77,0) 70%), linear-gradient(140deg, #FF6B4D, #FF8A5B 52%, #FFB347); }
        .dv-stage::before { content: ''; position: absolute; inset: 0; z-index: -1; opacity: .5; background-image: radial-gradient(rgba(255,255,255,.5) 1.3px, transparent 1.6px); background-size: 22px 22px;
          -webkit-mask-image: radial-gradient(70% 70% at 20% 90%, #000, transparent 75%); mask-image: radial-gradient(70% 70% at 20% 90%, #000, transparent 75%); animation: dvSky 18s linear infinite; }
        .dv-stage-n { position: absolute; z-index: -1; right: .06em; bottom: -.16em; font-size: clamp(170px, 19vw, 290px); font-weight: 700; letter-spacing: -.07em; line-height: 1;
          color: rgba(255,255,255,.22); animation: dvNum .8s var(--ease) both; }
        .dv-win { position: relative; width: min(100%, 470px); padding: 18px 20px 22px; border-radius: 24px; background: #fff; color: var(--ink); box-shadow: 0 34px 70px -28px rgba(120,50,15,.6);
          animation: dvWin .7s cubic-bezier(.34, 1.36, .64, 1) both; }
        .dv-win-hd { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; padding-bottom: 14px; border-bottom: 1px solid var(--line); }
        .dv-win-ic { width: 34px; height: 34px; border-radius: 11px; display: grid; place-items: center; flex: none; background: var(--coral); color: #fff; }
        .dv-win-ic svg { width: 18px; height: 18px; }
        .dv-win-hd b { font-size: 16.5px; font-weight: 700; letter-spacing: -.015em; }
        .dv-win-dots { display: flex; gap: 5px; margin-left: auto; }
        .dv-win-dots i { width: 8px; height: 8px; border-radius: 50%; background: var(--gray2); }
        .dv-stage-dots { position: absolute; left: 50%; bottom: 24px; display: flex; gap: 6px; transform: translateX(-50%); }
        .dv-stage-dots i { width: 18px; height: 4px; border-radius: 4px; background: rgba(255,255,255,.45); transition: width .45s var(--ease), background .3s; }
        .dv-stage-dots i.on { width: 40px; background: #fff; }

        .dv-pv { display: grid; gap: 10px; }
        .dv-pv > * { animation: dvRowIn .55s var(--ease) both; }
        .dv-pv > *:nth-child(1) { animation-delay: .18s; }
        .dv-pv > *:nth-child(2) { animation-delay: .27s; }
        .dv-pv > *:nth-child(3) { animation-delay: .36s; }
        .dv-pv-row { display: flex; align-items: center; gap: 12px; min-height: 62px; padding: 11px 14px; border-radius: 16px; background: #FFF8ED; box-shadow: inset 0 0 0 1px #F1EBE3; }
        .dv-pv-check { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; flex: none; background: #E7F8F0; color: #047857; }
        .dv-pv-t { font-size: 15.5px; font-weight: 600; line-height: 1.3; }
        .dv-pv-grow { flex: 1; min-width: 0; }
        .dv-pv-time { flex: none; font-size: 13.5px; color: var(--mute); white-space: nowrap; }
        .dv-pv-co, .dv-pv-emoji { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; flex: none; background: #fff; box-shadow: inset 0 0 0 1px var(--line); font-size: 16px; font-weight: 700; }
        .dv-pv-emoji { font-size: 18px; }
        .dv-pv-av { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; flex: none; background: var(--ink); color: #fff; font-size: 13px; font-weight: 700; }
        .dv-pv-txt { flex: 1; min-width: 0; }
        .dv-pv-s { margin-top: 2px; font-size: 13.5px; color: var(--mute); }
        .dv-pv-muted { font-weight: 500; color: var(--mute); }
        .dv-pv-act { margin-top: 2px; font-size: 13.5px; font-weight: 600; color: var(--coral); }
        .dv-pv-pill { flex: none; padding: 5px 11px; border-radius: 99px; font-size: 13px; font-weight: 700; }
        .dv-pv-connect { justify-items: center; gap: 24px; padding: 18px 0 10px; }
        .dv-pv-secure { display: inline-flex; align-items: center; gap: 7px; height: 34px; padding: 0 14px; border-radius: 99px; background: #E7F8F0; color: #047857; font-size: 14px; font-weight: 700; }
        .dv-pv-nodes { display: flex; align-items: center; gap: 16px; }
        .dv-pv-node { display: grid; justify-items: center; gap: 10px; }
        .dv-pv-node > div { width: 88px; height: 88px; border-radius: 26px; display: grid; place-items: center; background: #FFF8ED; box-shadow: inset 0 0 0 1px var(--line); }
        .dv-pv-node > span { font-size: 15px; font-weight: 600; }
        .dv-pv-arrow { width: 70px; height: auto; animation: dvNudge 1.6s ease-in-out infinite; }
        .dv-pv-score { display: flex; align-items: center; gap: 22px; }
        .dv-pv-ring { position: relative; flex: none; width: 112px; height: 112px; }
        .dv-pv-ring .v { animation: dvRing 1.3s var(--ease) .25s both; }
        .dv-pv-ring-num { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; line-height: 1; }
        .dv-pv-ring-num b { font-size: 34px; font-weight: 600; letter-spacing: -.05em; }
        .dv-pv-ring-num span { margin-top: 3px; font-size: 13px; color: var(--mute); }
        .dv-pv-bars { flex: 1; min-width: 0; display: grid; gap: 10px; }
        .dv-pv-bar-top { display: flex; justify-content: space-between; margin-bottom: 5px; font-size: 14px; font-weight: 600; }
        .dv-pv-bar { height: 7px; overflow: hidden; border-radius: 4px; background: #F1ECE6; }
        .dv-pv-bar i { display: block; height: 100%; border-radius: 4px; background: var(--grad-90); animation: dvBar 1.1s var(--ease) .35s both; }
        .dv-pv-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 8px; }
        .dv-pv-top { font-size: 14.5px; font-weight: 600; color: var(--mute); }
        .dv-fi-pv { margin: 0 0 24px; padding: 18px 14px; border-radius: 22px;
          background: var(--grain), linear-gradient(140deg, #FF6B4D, #FF8A5B 52%, #FFB347); }
        .dv-fi-pv .dv-win { width: 100%; padding: 14px; }

        .dv-secure { display: flex; align-items: center; gap: 10px; margin-top: 48px; font-size: 16px; font-weight: 600; color: var(--mute); }
        .dv-secure svg { color: var(--coral); flex-shrink: 0; }

        /* ── How it works: pinned steps ── */
        .dv-how-wrap { position: relative; height: 300svh; }
        .dv-how { position: sticky; top: 76px; min-height: calc(100svh - 76px); display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, auto); align-content: center; gap: 48px clamp(24px, 3vw, 60px);
          padding: 72px var(--m) 96px; overflow: clip; background: linear-gradient(#FFF8ED 50%, #FFEBDD 70%, #FFC7A3 88%, #FF9A6B); }
        .dv-how h2 { grid-column: 1; }
        .dv-how > p { align-self: end; max-width: 19em; padding-bottom: .4em; color: var(--mute); font-size: clamp(17px, 1.3vw, 21px); line-height: 1.45; }
        .dv-how ol { grid-column: 1 / -1; list-style: none; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(20px, 2.2vw, 44px); margin: 0; padding: 0; }
        .dv-how li { --pw: clamp(80px, 7vw, 128px); display: grid; grid-template-columns: var(--pw) minmax(0, 1fr); align-items: center; gap: clamp(12px, 1.1vw, 20px);
          opacity: .34; transform: translateY(18px); transition: opacity .6s ease, transform .7s var(--ease); }
        .dv-how li.up { opacity: 1; transform: none; }
        .dv-how li canvas { display: block; width: var(--pw); height: var(--pw); }
        .dv-how h3 { font-size: clamp(21px, 1.8vw, 33px); line-height: 1.04; letter-spacing: -.04em; transition: color .45s; }
        .dv-how li.now h3 { color: var(--coral); }
        .dv-how li p { margin-top: .55em; color: #3D3935; font-size: clamp(15.5px, 1.1vw, 18.5px); line-height: 1.35; text-wrap: pretty; }
        .dv-step-n { display: block; margin-bottom: 6px; color: var(--mute); }

        /* ── Antyl Score: bento ── */
        .dv-chk { padding: 112px 0; color: #fff; background: var(--grain), linear-gradient(#FF9A6B, #FF6B4D 30%, #FF8A5B 72%, #FFB347); }
        .dv-chk-head { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, .8fr); gap: 24px 60px; align-items: end; }
        .dv-chk-head p { color: #fff; }
        .dv-bn { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)) minmax(0, 1.9fr); grid-template-rows: 250px 270px; gap: 16px; margin-top: 52px; }
        .dv-bn > div { position: relative; overflow: hidden; padding: 26px 28px; border-radius: 26px; box-shadow: 0 18px 40px -24px rgba(140,60,20,.55); }
        .dv-bn .num { font-weight: 600; letter-spacing: -.045em; line-height: 1; font-variant-numeric: tabular-nums; }
        .dv-b1 { grid-column: 1 / 5; background: #fff; color: var(--ink); }
        .dv-b1 > span { font-size: 19px; font-weight: 600; }
        .dv-b1 .num { position: absolute; left: 26px; bottom: 22px; font-size: clamp(64px, 9vw, 150px); }
        .dv-b1 .num small { font-size: .26em; letter-spacing: 0; color: var(--mute); font-weight: 600; margin-left: .2em; }
        .dv-b1 > i { position: absolute; right: 28px; top: 28px; width: 16px; height: 16px; border-radius: 50%; background: #FF6B4D; animation: dvBlink 1.8s infinite; }
        .dv-b1 .an-tier { position: absolute; right: 28px; bottom: 30px; height: 30px; font-size: 13px; }
        .dv-b2 { grid-column: 1 / 3; grid-row: 2; background: var(--ink); color: #fff; }
        .dv-b3 { grid-column: 3 / 5; grid-row: 2; background: #FFF8ED; color: var(--ink); }
        .dv-b3 .num { color: var(--coral); }
        .dv-b2 p, .dv-b3 p { position: absolute; left: 28px; bottom: 24px; font-size: 17px; font-weight: 500; }
        .dv-b2 p .num, .dv-b3 p .num { display: block; margin-bottom: 6px; font-size: clamp(36px, 3.6vw, 58px); }
        .dv-tl { position: absolute; left: 28px; top: 26px; }
        .dv-b2 em, .dv-b3 em { font-style: normal; font-size: 15px; font-weight: 700; }
        .dv-b3 em { color: var(--mute); }
        .dv-rg { position: absolute; right: 22px; top: 22px; width: 104px; transform: rotate(-90deg); }
        .dv-rg circle { fill: none; stroke: rgba(255,255,255,.24); stroke-width: 4.5; }
        .dv-rg .v { stroke: #fff; stroke-linecap: round; stroke-dasharray: 0 100; transition: stroke-dasharray 2.2s cubic-bezier(.22, 1, .36, 1); }
        .dv-b2 .dv-rg .v { stroke: #FFB347; }
        .dv-b3 .dv-rg circle { stroke: rgba(255,107,77,.18); }
        .dv-b3 .dv-rg .v { stroke: #FF6B4D; }
        .dv-bn.on .dv-rg .v { stroke-dasharray: var(--p) 100; }
        .dv-co { grid-column: 5; grid-row: 1 / 3; display: flex; flex-direction: column; padding: 28px 28px 26px !important; background: #fff; color: var(--ink); }
        .dv-co h4 { font-size: 22px; font-weight: 600; letter-spacing: -.02em; }
        .dv-co > p { margin-top: 4px; font-size: 15.5px; color: var(--mute); }
        .dv-dims { display: grid; gap: 16px; margin-top: 22px; }
        .dv-dim-top { display: flex; justify-content: space-between; margin-bottom: 7px; font-size: 15.5px; font-weight: 600; }
        .dv-bar { height: 8px; overflow: hidden; border-radius: 4px; background: #F1ECE6; }
        .dv-bar i { display: block; height: 100%; width: 0; border-radius: 4px; background: var(--grad-90); transition: width 1.2s var(--ease); }
        .dv-tiers { margin-top: auto; padding-top: 22px; }
        .dv-tiers-l { font-size: 14px; font-weight: 700; color: var(--mute); }
        .dv-path { position: relative; padding-top: 40px; }
        .dv-pin { position: absolute; top: 2px; display: inline-flex; align-items: center; height: 26px; padding: 0 9px; border-radius: 8px; background: var(--ink); color: #fff; font-size: 13px; font-weight: 800;
          transform: translateX(-50%); transition: left 1.5s var(--ease) .2s; }
        .dv-pin::after { content: ''; position: absolute; left: 50%; bottom: -4px; width: 8px; height: 8px; border-radius: 2px; background: var(--ink); transform: translateX(-50%) rotate(45deg); }
        .dv-segs { display: flex; gap: 4px; }
        .dv-seg { height: 10px; overflow: hidden; border-radius: 5px; background: #F1ECE6; }
        .dv-seg i { display: block; height: 100%; width: 0; border-radius: 5px; background: var(--grad-90); transition: width 1.2s var(--ease) .3s; }
        .dv-seg-labels { margin-top: 8px; }
        .dv-seg-label b { display: block; font-size: 13.5px; font-weight: 700; color: var(--mute); white-space: nowrap; }
        .dv-seg-label span { font-size: 12.5px; color: var(--mute); }
        .dv-seg-label.current b { color: var(--coral); }
        .dv-seg-label.next b { color: var(--ink); }
        .dv-chk-note { display: flex; align-items: center; gap: 8px; margin-top: 20px; font-size: 15.5px; color: #fff; }
        .dv-chk-note strong { color: #fff; }

        /* ── Stories: flip cards ── */
        .dv-cards { padding: 112px 0; background: #fff; }
        .dv-cards ul { list-style: none; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin: 52px 0 0; padding: 0; }
        .dv-fl { display: block; width: 100%; height: 420px; padding: 0; border: 0; border-radius: 22px; background: none; color: #fff; text-align: left; cursor: pointer; perspective: 1200px; }
        .dv-fi { position: relative; display: block; height: 100%; transform-style: preserve-3d; transition: transform .7s cubic-bezier(.65, 0, .35, 1); }
        .dv-fr, .dv-bk { position: absolute; inset: 0; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end; padding: 22px; border-radius: 22px;
          backface-visibility: hidden; -webkit-backface-visibility: hidden; box-shadow: var(--sh-1); }
        .dv-fr img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 22%; }
        .dv-fr::after { content: ''; position: absolute; inset: 0; background: linear-gradient(rgba(26,26,26,0) 46%, rgba(26,26,26,.86) 94%); }
        .dv-fr > *:not(img) { position: relative; z-index: 1; }
        .dv-fr b, .dv-bk b { font-size: clamp(21px, 1.7vw, 28px); font-weight: 600; letter-spacing: -.04em; line-height: 1.04; }
        .dv-fr span { margin-top: 4px; font-size: 15px; color: rgba(255,255,255,.85); }
        .dv-fr em { position: absolute; z-index: 1; left: 16px; top: 16px; display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border-radius: 8px; background: #fff; color: var(--ink);
          font-size: 12.5px; font-weight: 800; font-style: normal; }
        .dv-fr em i { width: 7px; height: 7px; border-radius: 50%; background: var(--grad-90); }
        .dv-fr { transform: rotateY(0deg); transition: opacity 0s linear .35s; }
        .dv-bk { justify-content: flex-start; opacity: 0; background: var(--grain), linear-gradient(150deg, #FF6B4D, #FF8A5B 55%, #FFB347); transform: rotateY(180deg); transition: opacity 0s linear .35s; }
        .dv-bk strong { margin-top: 14px; font-size: clamp(28px, 2.4vw, 40px); font-weight: 600; letter-spacing: -.05em; line-height: 1.05; }
        .dv-bk p { margin-top: auto; font-size: 17px; line-height: 1.45; }
        .dv-stars { display: flex; gap: 2px; margin-top: 12px; color: #fff; }
        @media (hover: hover) {
          .dv-fl:hover .dv-fi { transform: rotateY(180deg); }
          .dv-fl:hover .dv-fr { opacity: 0; }
          .dv-fl:hover .dv-bk { opacity: 1; }
        }
        .dv-fl[aria-pressed=true] .dv-fi, .dv-fl:focus-visible .dv-fi { transform: rotateY(180deg); }
        .dv-fl[aria-pressed=true] .dv-fr, .dv-fl:focus-visible .dv-fr { opacity: 0; }
        .dv-fl[aria-pressed=true] .dv-bk, .dv-fl:focus-visible .dv-bk { opacity: 1; }

        /* ── Closing band ── */
        .dv-end { padding: 96px 0 72px; color: #fff;
          background: var(--grain), radial-gradient(60% 70% at 85% 50%, rgba(255,216,77,.45), rgba(255,216,77,0) 70%), linear-gradient(135deg, #FF6B4D, #FF8A5B 55%, #FFB347); }
        .dv-end-in { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); align-items: center; gap: 30px; }
        .dv-end h2 { font-size: clamp(40px, 5.6vw, 92px); }
        .dv-end-btns { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 36px; }
        .dv-mark { display: block; width: min(100%, 400px); aspect-ratio: 1; margin-left: auto; filter: drop-shadow(0 24px 40px rgba(140,60,20,.3)); }

        /* ── Footer ── */
        .dv-foot2 { padding: 72px 0 40px; background: #fff; }
        .dv-fg { display: grid; grid-template-columns: minmax(0, 1.5fr) repeat(4, minmax(0, 1fr)); gap: clamp(20px, 2.6vw, 48px); }
        .dv-fg p { max-width: 22em; margin-top: 16px; color: var(--mute); font-size: 16px; line-height: 1.55; }
        .dv-fg strong { display: block; margin-bottom: 14px; font-size: 17px; font-weight: 600; }
        .dv-fg a, .dv-fg span.dv-fa { display: block; width: fit-content; padding: 4px 0; color: var(--ink); font-size: 16.5px; text-decoration: none; }
        .dv-fg span.dv-fa { color: var(--mute); }
        .dv-fg a:hover { color: var(--coral); }
        .dv-fb { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-top: 56px; padding-top: 22px; border-top: 1px solid var(--line); font-size: 14.5px; color: var(--mute); }
        .dv-fb nav { display: flex; gap: 20px; }
        .dv-fb a { color: var(--mute); text-decoration: none; }
        .dv-fb a:hover { color: var(--ink); }

        /* ── Reveal ── */
        .dv-rv .dv-r { opacity: 0; transform: translateY(26px); transition: opacity .8s ease, transform .9s var(--ease); }
        .dv-rv.is-in .dv-r { opacity: 1; transform: none; }
        .dv-rv.is-in .dv-r:nth-child(2) { transition-delay: .08s; }
        .dv-rv.is-in .dv-r:nth-child(3) { transition-delay: .16s; }
        .dv-rv.is-in .dv-r:nth-child(4) { transition-delay: .24s; }
        .dv-rv.is-in .dv-r:nth-child(5) { transition-delay: .32s; }
        .dv-rv.is-in .dv-r:nth-child(6) { transition-delay: .4s; }

        @keyframes dvFall {
          0% { transform: translateY(-140svh) rotate(calc(var(--r) * -2.5deg)); animation-timing-function: cubic-bezier(.55, 0, .9, .45); }
          55% { transform: translateY(0) rotate(0deg); animation-timing-function: cubic-bezier(.15, .6, .35, 1); }
          69% { transform: translateY(-1.3em) rotate(calc(var(--r) * .6deg)); animation-timing-function: cubic-bezier(.55, 0, .9, .45); }
          81% { transform: translateY(0) rotate(0deg); animation-timing-function: cubic-bezier(.15, .6, .35, 1); }
          90% { transform: translateY(-.35em); animation-timing-function: cubic-bezier(.55, 0, .9, .45); }
          100% { transform: translateY(0); }
        }
        @keyframes dvWin { from { opacity: 0; transform: translateY(28px) scale(.95) rotate(-1.5deg); } }
        @keyframes dvNum { from { opacity: 0; transform: translateY(40px); } }
        @keyframes dvRowIn { from { opacity: 0; transform: translateY(14px); } }
        @keyframes dvRing { from { stroke-dasharray: 0 264; } }
        @keyframes dvBar { from { width: 0; } }
        @keyframes dvNudge { 0%, 100% { transform: translateX(-4px); } 50% { transform: translateX(4px); } }
        @keyframes dvBob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
        @keyframes dvSky { to { background-position: 26px 26px; } }
        @keyframes dvFloor { to { background-position: 0 44px; } }
        @keyframes dvMarquee { to { transform: translateX(-50%); } }
        @keyframes dvKen { from { transform: scale(1); } to { transform: scale(1.08) translate(-1%, -1%); } }
        @keyframes dvPulse { 0% { transform: scale(.85); opacity: .9; } 70%, 100% { transform: scale(1.3); opacity: 0; } }
        @keyframes dvFloat { from { transform: translateY(-7px); } to { transform: translateY(9px); } }
        @keyframes dvFloatC { from { transform: translate(-50%, -52%); } to { transform: translate(-50%, -47%); } }
        @keyframes dvBlink { 50% { opacity: .2; } }
        @keyframes dvZoom { 0%, 24% { transform: scale(1); } 32%, 42% { transform: scale(var(--z, 1.035)); } 50%, 100% { transform: scale(1); } }
        @keyframes dvOc { 0% { opacity: 0; transform: translateY(2em); } 6%, 100% { opacity: 1; transform: none; } }
        @keyframes dvLi { 0%, 3% { opacity: 0; transform: translateY(2em); } 9%, 100% { opacity: 1; transform: none; } }
        @keyframes dvTap { 0%, 14% { opacity: 0; transform: scale(1.7); } 17% { opacity: 1; transform: scale(1); } 19% { opacity: 1; transform: scale(.75); } 23%, 100% { opacity: 0; transform: scale(1.5); } }
        @keyframes dvTst { 0%, 22% { opacity: 0; transform: translateY(5em); } 27%, 44% { opacity: 1; transform: none; } 48%, 100% { opacity: 0; transform: translateY(5em); } }
        @keyframes dvS1 { 0%, 46% { transform: none; } 52%, 93% { transform: translateX(-100%); } 93.01%, 100% { transform: none; opacity: 1; } }
        @keyframes dvS2 { 0%, 46% { transform: translateX(100%); } 52%, 91% { transform: none; opacity: 1; } 95%, 100% { transform: none; opacity: 0; } }
        @keyframes dvGd { 0%, 64% { transform: none; } 80%, 100% { transform: translateY(-3.5em); } }

        /* ── Responsive ── */
        @media (max-width: 1180px) {
          .dv-how { grid-template-columns: minmax(0, 1fr); gap: 26px; }
          .dv-how > p { max-width: 32em; }
          .dv-how ol { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 36px; margin-top: 12px; }
          .dv-bn { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: auto; }
          .dv-b1 { grid-column: 1 / 3; height: 240px; }
          .dv-b2, .dv-b3 { grid-column: auto; grid-row: auto; height: 250px; }
          .dv-co { grid-column: 1 / 3; grid-row: auto; }
          .dv-cards ul { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 900px) {
          .dv-nav, .dv-login { display: none; }
          .dv-top .an-burger { display: inline-flex; }
          .dv-top-in { gap: 8px; min-height: 64px; }
          .dv-top-act { margin-left: auto; }
          .dv-cta-top { min-height: 42px; padding: 0 16px; font-size: 14.5px; }
          .dv-hero { height: calc(100svh - 64px); min-height: 600px; }
          .dv-two-wrap { height: auto; }
          .dv-two { position: relative; top: 0; height: auto; min-height: 0; flex-direction: column; align-items: flex-start; gap: 40px; padding: 64px var(--m) 72px;
            background: radial-gradient(70% 40% at 50% 80%, rgba(255,179,71,.42), rgba(255,179,71,0) 72%), #FFF8ED; }
          .dv-rw { opacity: 1; }
          .dv-rows { font-size: min(11vw, 76px); }
          .dv-phw { align-self: center; font-size: min(4.2vw, 17px); }
          .dv-phone { --z: 1; }
          .dv-lgs { grid-template-columns: minmax(0, 1fr); gap: 28px; }
          .dv-lgs .dv-mq { margin-inline: calc(-1 * var(--m)); }
          .dv-pair { grid-template-columns: minmax(0, 1fr); }
          .dv-card { border-radius: 20px; }
          .dv-vid, .dv-rec { height: clamp(250px, 66vw, 440px); }
          .dv-card-txt { padding: 22px 22px 26px; }
          .dv-fx { grid-template-columns: minmax(0, 1fr); margin-top: 36px; }
          .dv-fl-list { padding-bottom: 0; }
          .dv-fi-item { display: block; min-height: 0; opacity: 1; border-top: 1.5px solid var(--line); }
          .dv-fi-item:first-child { border-top: 1.5px solid var(--line); }
          .dv-fi-item:last-child { border-bottom: 1.5px solid var(--line); }
          .dv-fi-item::before { display: none; }
          .dv-fi-row { grid-template-columns: 34px minmax(0, 1fr) auto; gap: 10px; padding: 18px 0; }
          .dv-fi-t { font-size: 21px; opacity: .55; transition: opacity .3s; }
          .dv-fi-ic { width: 40px; height: 40px; border-radius: 13px; }
          .dv-fi-ic svg { width: 19px; height: 19px; }
          .dv-fi-item.on .dv-fi-t { opacity: 1; transform: none; }
          .dv-fi-item.on .dv-fi-ic { transform: none; }
          .dv-fi-d { grid-template-rows: 0fr; }
          .dv-fi-item.on .dv-fi-d { grid-template-rows: 1fr; }
          .dv-fi-d p { padding: 0 0 16px 44px; font-size: 16px; }
          .dv-how-wrap { height: auto; }
          .dv-how { position: relative; top: 0; min-height: 0; padding: 72px var(--m) 88px; background: linear-gradient(#FFF8ED 40%, #FFEBDD 70%, #FFC7A3 90%, #FF9A6B); }
          .dv-how ol { grid-template-columns: minmax(0, 1fr); gap: 30px; }
          .dv-how li { --pw: 92px; }
          .dv-chk-head { grid-template-columns: minmax(0, 1fr); }
          .dv-end-in { grid-template-columns: minmax(0, 1fr); }
          .dv-mark { width: min(62%, 300px); margin: 18px auto 0; }
          .dv-fg { grid-template-columns: 1fr 1fr; gap: 34px 20px; }
          .dv-fg > :first-child { grid-column: 1 / -1; }
        }
        @media (max-width: 640px) {
          .dv h2 { font-size: clamp(34px, 9.6vw, 48px); }
          .dv-hc { padding-top: 34px; }
          .dv-eye { margin-bottom: 16px; }
          .dv-h1 { font-size: 11vw; line-height: 1; }
          .dv-foot { flex-direction: column; gap: 14px; }
          .dv-foot .dv-b { width: 100%; }
          .dv-btns { display: flex; flex-direction: column; gap: 10px; width: 100%; }
          .dv-proof { font-size: 14px; }
          .dv-promise { font-size: 13.5px; }
          .dv-tag { left: calc(var(--xs) * 1%); bottom: calc(var(--bs) * 1em); font-size: calc(12px * var(--s)); }
          .dv-tag.hide-sm { display: none; }
          .dv-drag { bottom: 10px; font-size: 13px; }
          .dv-eye { font-size: 13px; padding: 0 13px 0 10px; min-height: 32px; }
          .dv-sub { font-size: 21px; }
          .dv-net, .dv-go, .dv-why, .dv-chk, .dv-cards { padding: 76px 0; }
          .dv-fi-d p { padding-left: 0; }
          .dv-pv-row { min-height: 56px; padding: 10px 12px; gap: 10px; }
          .dv-pv-t { font-size: 14.5px; }
          .dv-pv-time, .dv-pv-s, .dv-pv-act { font-size: 12.5px; }
          .dv-pv-score { gap: 14px; }
          .dv-pv-ring { width: 92px; height: 92px; }
          .dv-pv-ring svg { width: 92px; height: 92px; }
          .dv-pv-ring-num b { font-size: 28px; }
          .dv-pv-node > div { width: 72px; height: 72px; border-radius: 22px; }
          .dv-dl { grid-template-columns: minmax(0, 1fr); gap: 22px; margin-top: 52px; }
          .dv-dl dd { font-size: 54px; }
          .dv-mqr b { font-size: 17px; }
          .dv-pair { margin-top: 36px; gap: 16px; }
          .dv-play { width: 68px; height: 68px; margin: -34px 0 0 -34px; }
          .dv-card h3 { font-size: 28px; }
          .dv-card p { font-size: 16px; }
          .dv-rec-card { padding: 14px 16px; }
          .dv-bn { grid-template-columns: minmax(0, 1fr); gap: 12px; }
          .dv-b1, .dv-co { grid-column: auto; }
          .dv-bn > div { padding: 20px; }
          .dv-b1 { height: 190px; }
          .dv-b1 .num { left: 20px; bottom: 18px; font-size: 72px; }
          .dv-b1 .an-tier { right: 20px; bottom: 22px; }
          .dv-b2, .dv-b3 { height: 172px; }
          .dv-b2 p, .dv-b3 p { left: 20px; bottom: 18px; font-size: 15px; }
          .dv-b2 p .num, .dv-b3 p .num { font-size: 34px; }
          .dv-rg { width: 76px; right: 16px; top: 18px; }
          .dv-tl { left: 20px; top: 20px; }
          .dv-seg-label b { font-size: 12px; }
          .dv-seg-label span { font-size: 11.5px; }
          .dv-cards ul { display: flex; gap: 12px; margin-inline: calc(-1 * var(--m)); padding: 0 var(--m) 6px; overflow-x: auto; scroll-snap-type: x mandatory;
            scroll-padding-inline: var(--m); scrollbar-width: none; -webkit-overflow-scrolling: touch; }
          .dv-cards ul::-webkit-scrollbar { display: none; }
          .dv-cards li { flex: 0 0 min(80%, 300px); scroll-snap-align: start; }
          .dv-fl { height: 390px; }
          .dv-end { padding: 72px 0 56px; }
          .dv-end h2 { font-size: 42px; }
          .dv-end-btns .dv-b { width: 100%; }
          .dv-foot2 { padding-top: 56px; }
          .dv-fb { flex-direction: column; align-items: flex-start; }
        }
        @media (max-height: 780px) and (min-width: 901px) {
          .dv-hc { padding-top: 26px; }
          .dv-eye { margin-bottom: 14px; }
          .dv-promise { margin-top: 12px; }
          .dv-tag { font-size: calc(clamp(12px, 1.05vw, 16px) * var(--s)); }
        }
        @media (max-width: 380px) {
          .dv-hero { min-height: 700px; }
          .dv-b2 p .num, .dv-b3 p .num { font-size: 30px; }
          .dv-rg { width: 64px; }
        }
      `}</style>

      {/* ─── OPENING ─── */}
      {introOn && <Intro onDone={endIntro} />}

      {/* ─── APP BAR ─── */}
      <header className={`dv-top${scrolled ? " is-scrolled" : ""}`}>
        <div className="dv-top-in">
          <Link href="/" className="dv-logo" aria-label="Antyl home">
            <Image src="/Antyl.png" alt="Antyl" width={44} height={44} priority />
          </Link>
          <nav className="dv-nav" aria-label="Main">
            <a href="#how-it-works">How it works</a>
            <a href="#demo-video">Watch demo</a>
            <a href="#features">Features</a>
            <a href="#antyl-score">Antyl Score</a>
            <Link href="/recruiters">For recruiters</Link>
          </nav>
          <div className="dv-top-act">
            <a href="/login" className="dv-login">Log in</a>
            <a href="/signup?role=developer" className="dv-cta-top">Get started free</a>
            <button
              type="button"
              className={`an-burger${mobileMenuOpen ? " open" : ""}`}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              <span />
            </button>
          </div>
        </div>
      </header>

      {/* ─── MOBILE MENU ─── */}
      <div className={`an-menu${mobileMenuOpen ? " open" : ""}`} aria-hidden={!mobileMenuOpen}>
        <a href="#how-it-works" className="an-menu-link" onClick={() => setMobileMenuOpen(false)}>How it works<ChevronRight size={18} /></a>
        <a href="#demo-video" className="an-menu-link" onClick={() => setMobileMenuOpen(false)}>Watch demo<ChevronRight size={18} /></a>
        <a href="#features" className="an-menu-link" onClick={() => setMobileMenuOpen(false)}>Features<ChevronRight size={18} /></a>
        <a href="#antyl-score" className="an-menu-link" onClick={() => setMobileMenuOpen(false)}>Antyl Score<ChevronRight size={18} /></a>
        <Link href="/recruiters" className="an-menu-link" onClick={() => setMobileMenuOpen(false)}>For recruiters<ChevronRight size={18} /></Link>
        <div className="an-menu-act">
          <a href="/login" className="an-btn an-btn-outline">Log in</a>
          <a href="/signup?role=developer" className="an-btn an-btn-primary">Get started free</a>
        </div>
      </div>

      <div className="dv">
        {/* ─── HERO ─── */}
        <section className={`dv-hero${heroIn ? " is-in" : ""}`}>
          <div className="dv-hc">
            <div className="dv-eye"><i />Built for developers · Auto-apply built in</div>
            <h1 className="dv-h1" aria-label="Your job search shouldn’t be another full-time job.">
              <span aria-hidden="true"><b style={{ "--d": "0s" } as React.CSSProperties}>Your job search</b></span>
              <span aria-hidden="true"><b style={{ "--d": ".08s" } as React.CSSProperties}>shouldn’t be another</b></span>
              <span aria-hidden="true"><b style={{ "--d": ".16s" } as React.CSSProperties}>full-time job.</b></span>
            </h1>
            <p className="dv-sub"><b>Auto-apply does the job for you.</b></p>
            <div className="dv-foot">
              <div className="dv-proof">
                <div className="dv-av">
                  {[{ initials: "AK", bg: "#FFE8E3", color: "#E5542F" },{ initials: "PS", bg: "#FFF4E3", color: "#B45309" },{ initials: "VR", bg: "#F3EFFE", color: "#7C4DDB" },{ initials: "NR", bg: "#EAFAF0", color: "#15803D" }].map((a) => (
                    <span key={a.initials} style={{ background: a.bg, color: a.color }}>{a.initials}</span>
                  ))}
                </div>
                Join 2000+ verified developers already on Antyl
              </div>
              <div className="dv-btns">
                <a href="/signup?role=developer" className="dv-b">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 17 10 11 4 5" /><line x1="12" y1="19" x2="20" y2="19" /></svg>
                  Start finding jobs
                </a>
              </div>
            </div>
            <p className="dv-promise">No whiteboard tests · Auto-apply every 6 hours · Free for developers</p>
          </div>
          <div className="dv-floor" />
          <div className="dv-tags" aria-hidden="true">
            {tags.map((t, i) => (
              <div
                key={t.label}
                className={`dv-tag ${t.tone}${t.phone ? "" : " hide-sm"}`}
                style={{ "--x": t.x, "--b": t.b, "--xs": t.xs, "--bs": t.bs, "--r": t.r, "--s": t.size, "--d": `${0.35 + t.d}s`, "--bob": `${-i * 0.9}s` } as React.CSSProperties}
                onPointerDown={onTagDown}
                onPointerMove={onTagMove}
                onPointerUp={onTagUp}
                onPointerCancel={onTagUp}
              >
                <div className="dv-tag-fall">
                  <div className="dv-tag-in">
                    <span>{t.label}</span>
                    <strong>{t.value}</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="dv-drag">Drag the cards</div>
        </section>

        {/* ─── SWIPE / AUTO-APPLY (pinned) ─── */}
        <div className="dv-two-wrap" ref={twoRef}>
          <section className="dv-two" ref={lazyTwo.ref}>
            <div className="dv-sky" />
            <div className="dv-two-txt">
              <h2 className="dv-rows">
                <span className={`dv-rw${activeRow === 0 ? " on" : ""}`}>
                  <span>Swipe</span>
                  <PixelIcon paths={PX_SWIPE} play={lazyTwo.visible} className="dv-ip" />
                  <span className="dv-ph">when you want.</span>
                </span>
                <span className={`dv-rw${activeRow === 1 ? " on" : ""}`}>
                  <span>Auto-apply</span>
                  <PixelIcon paths={PX_SEND} play={lazyTwo.visible} className="dv-ip" />
                  <span className="dv-ph">when you don’t.</span>
                </span>
              </h2>
              <p className="dv-lead dv-two-lead">Create your profile once. Antyl verifies your skills and applies to relevant jobs for you.</p>
            </div>
            <div className="dv-phw">
              <div className={`dv-phone${lazyTwo.visible ? " on" : ""}`} role="img" aria-label="Antyl app: auto-apply sends applications and they show up in application tracking">
                <div className="dv-scr">
                  <div className="dv-isl" />
                  <div className="dv-st"><b>9:41</b><i /></div>
                  <div className="dv-sc dv-s1">
                    <div className="dv-hd"><b>Auto-apply</b><span>Antyl</span></div>
                    <div className="dv-sub2">Every 6 hours</div>
                    <div className="dv-oc">
                      <i className="rg" />
                      <div className="n"><i>A</i>Antyl Score</div>
                      <div className="v">78 <small>/ 100</small></div>
                      <div className="e">Top 18% of developers</div>
                      <div className="f"><Check strokeWidth={3} />Advanced<span>Verified</span></div>
                    </div>
                    <div className="dv-li"><i>M</i><div><b>Applied to Frontend @ Microsoft</b><span>2h ago</span></div></div>
                    <div className="dv-li"><i style={{ background: "#111" }}>S</i><div><b>Applied to Full Stack @ SAP</b><span>6h ago</span></div></div>
                  </div>
                  <div className="dv-sc dv-s2">
                    <div className="dv-hd"><b>Application tracking</b></div>
                    <div className="dv-gd">
                      <div className="dv-gr"><i>M</i><div><b>Microsoft</b><span>Frontend Engineer · Applied 2h ago</span></div><em style={{ background: "#F1ECFE", color: "#6D28D9" }}>Interview</em></div>
                      <div className="dv-gr"><i>G</i><div><b>Google</b><span>SDE II · Applied 5h ago</span></div><em style={{ background: "#E7F8F0", color: "#047857" }}>Offer</em></div>
                      <div className="dv-gr"><i>M</i><div><b>McKinsey</b><span>Full Stack Dev · Applied 8h ago</span></div><em style={{ background: "#FFF1DC", color: "#B45309" }}>Applied</em></div>
                      <div className="dv-gr"><i>PM</i><div><b>Priya M. · Google</b><span>Viewed your profile</span></div></div>
                      <div className="dv-gr"><i>RK</i><div><b>Rahul K. · Microsoft</b><span>Shortlisted you</span></div></div>
                      <div className="dv-gr"><i>AS</i><div><b>Anika S. · McKinsey</b><span>Sent interview invite</span></div></div>
                    </div>
                  </div>
                  <div className="dv-tap" />
                  <div className="dv-tst"><Check strokeWidth={3} /><div><b>Applied to SDE II @ Meta</b><span>4h ago</span></div></div>
                  <div className="dv-tb"><Briefcase /><Send className="on" /><Gauge /><Eye /></div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* ─── STACK + NUMBERS ─── */}
        <section className={`dv-net ${rv(lazyStats.visible)}`} ref={lazyStats.ref}>
          <div className="dv-in dv-lgs">
            <h2 className="dv-r">Verified across every major stack.</h2>
            <div className="dv-mq dv-r">
              <div className="dv-mqr">
                {[...carouselSkills, ...carouselSkills].map((s, i) => (
                  <span key={`${s.key}-${i}`} aria-hidden={i >= carouselSkills.length}>
                    <i>{logos[s.key]}</i>
                    <b>{s.name}</b>
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="dv-in">
            <dl className="dv-dl">
              <div className="dv-r"><dt className="dv-lbl">Verified developers</dt><dd>{counts.devs}<i>+</i></dd></div>
              <div className="dv-r"><dt className="dv-lbl">Companies hiring</dt><dd>{counts.companies}</dd></div>
              <div className="dv-r"><dt className="dv-lbl">Match accuracy</dt><dd>{counts.match}<i>%</i></dd></div>
            </dl>
          </div>
        </section>

        {/* ─── SEE IT IN ACTION: two big cards ─── */}
        <section className={`dv-go ${rv(lazyGo.visible)}`} id="demo-video" ref={lazyGo.ref}>
          <div className="dv-in">
            <h2 className="dv-r">Watch Antyl find your next job.</h2>
            <div className="dv-pair">
              <article className="dv-card dv-r">
                <div className="dv-vid">
                  {videoPlaying ? (
                    <iframe
                      className="dv-iframe"
                      src={`https://www.youtube.com/embed/${VIDEO_ID}?autoplay=1&rel=0`}
                      title="Antyl Product Demo"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={thumbSrc}
                        alt="Antyl product demo video thumbnail"
                        loading="lazy"
                        onError={handleThumbFallback}
                        onLoad={(e) => {
                          if (e.currentTarget.naturalWidth <= 120) handleThumbFallback();
                        }}
                      />
                      <button type="button" className="dv-play" onClick={() => setVideoPlaying(true)} aria-label="Play Antyl product demo video">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="#FF6B4D"><polygon points="5 3 19 12 5 21 5 3" /></svg>
                      </button>
                    </>
                  )}
                </div>
                <div className="dv-card-txt">
                  <div className="dv-lbl">Antyl Product Demo</div>
                  <h3>See it in action</h3>
                  <p>A 2-minute walkthrough of connecting your GitHub, getting verified, and watching auto-apply run in the background.</p>
                  <button type="button" className="dv-card-link" onClick={() => setVideoPlaying(true)}>Watch the demo<ChevronRight size={18} strokeWidth={2.6} /></button>
                </div>
              </article>
              <article className="dv-card dv-r">
                <div className="dv-rec">
                  {carouselTestimonials.map((t) => (
                    <figure key={t.name}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={t.photo} alt="" loading="lazy" />
                    </figure>
                  ))}
                  <div className="dv-rec-card">
                    <small>Antyl Score</small>
                    <b>78</b>
                    <span>Advanced · Top 18% of developers</span>
                  </div>
                </div>
                <div className="dv-card-txt">
                  <div className="dv-lbl">Hiring, not job-hunting?</div>
                  <h3>Antyl also works the other way around.</h3>
                  <p>If you&apos;re a recruiter or founder looking to hire, head over to the recruiter side to post a job and browse verified candidates.</p>
                  <Link href="/recruiters" className="dv-card-link">Go to recruiter page<ChevronRight size={18} strokeWidth={2.6} /></Link>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* ─── FEATURES: the list scrolls, the preview panel stays put ─── */}
        <section className={`dv-why ${rv(lazyWhy.visible)}`} id="features" ref={lazyWhy.ref}>
          <div className="dv-in">
            <h2 className="dv-r">Built for developers tired of the grind.</h2>
            <div className="dv-fx">
              <ol className="dv-fl-list">
                {features.map((f, i) => (
                  <li
                    key={f.title}
                    ref={(el) => {
                      featItems.current[i] = el;
                    }}
                    className={`dv-fi-item${i === feat ? " on" : ""}`}
                  >
                    <button
                      type="button"
                      className="dv-fi-row"
                      aria-expanded={i === feat}
                      onClick={() => {
                        if (wide) featItems.current[i]?.scrollIntoView({ behavior: "smooth", block: "center" });
                        else setFeat(i);
                      }}
                    >
                      <span className="dv-fi-n">{String(i + 1).padStart(2, "0")}</span>
                      <span className="dv-fi-t">{f.title}</span>
                      <span className="dv-fi-ic">{f.icon}</span>
                    </button>
                    <div className="dv-fi-d">
                      <div>
                        <p>{f.desc}</p>
                        {!wide && i === feat && (
                          <div className="dv-fi-pv" key={`m-${feat}`}>
                            <div className="dv-win">{f.preview}</div>
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
              {wide && (
                <div className="dv-fx-r">
                  <div className="dv-stage">
                    <span className="dv-stage-n" key={`n-${feat}`} aria-hidden="true">{String(feat + 1).padStart(2, "0")}</span>
                    <div className="dv-win" key={`w-${feat}`}>
                      <div className="dv-win-hd">
                        <span className="dv-win-ic">{features[feat].icon}</span>
                        <b>{features[feat].title}</b>
                        <span className="dv-win-dots" aria-hidden="true"><i /><i /><i /></span>
                      </div>
                      {features[feat].preview}
                    </div>
                    <div className="dv-stage-dots" aria-hidden="true">
                      {features.map((f, i) => (
                        <i key={f.title} className={i === feat ? "on" : ""} />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="dv-secure dv-r"><ShieldCheck size={20} strokeWidth={2.2} />Your data is secure. We never post on your behalf.</div>
          </div>
        </section>

        {/* ─── HOW IT WORKS (pinned) ─── */}
        <div className="dv-how-wrap" ref={howRef} id="how-it-works">
          <section className="dv-how" ref={lazyHowItWorks.ref}>
            <h2>From signup to interview request in 4 steps.</h2>
            <p>No tedious forms. No weeks of waiting. Connect GitHub, get verified, set preferences, and let auto-apply run in the background.</p>
            <ol>
              {steps.map((step, i) => (
                <li key={step.num} className={`${i <= activeStep ? "up" : ""}${i === activeStep ? " now" : ""}`}>
                  <PixelIcon paths={step.icon} play={lazyHowItWorks.visible && i <= activeStep} />
                  <div>
                    <span className="dv-step-n dv-lbl">Step {step.num}</span>
                    <h3>{step.title}</h3>
                    <p>{step.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* ─── ANTYL SCORE ─── */}
        <section className={`dv-chk ${rv(lazyScore.visible)}`} id="antyl-score" ref={lazyScore.ref}>
          <div className="dv-in">
            <div className="dv-chk-head">
              <h2 className="dv-r">One number that tells the whole story.</h2>
              <p className="dv-lead dv-r">After verification, you get a score from 0–100 across 4 dimensions. It lives on your profile and updates with every session.</p>
            </div>
            <div className={`dv-bn${dimsOn ? " on" : ""}`}>
              <div className="dv-b1 dv-r">
                <span>Your Antyl Score</span>
                <i />
                <div className="num">{scoreCount}<small>/ 100</small></div>
                <span className="an-tier">Advanced</span>
              </div>
              <div className="dv-b2 dv-r">
                <svg className="dv-rg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="15.9155" /><circle className="v" cx="20" cy="20" r="15.9155" style={{ "--p": 86 } as React.CSSProperties} pathLength={100} /></svg>
                <p><span className="num">86</span>Next milestone</p>
                <em className="dv-tl">Expert tier</em>
              </div>
              <div className="dv-b3 dv-r">
                <svg className="dv-rg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="15.9155" /><circle className="v" cx="20" cy="20" r="15.9155" style={{ "--p": 82 } as React.CSSProperties} pathLength={100} /></svg>
                <p><span className="num">Top 18%</span>of developers</p>
                <em className="dv-tl">Advanced</em>
              </div>
              <div className="dv-co dv-r">
                <h4>Dimension breakdown</h4>
                <p>See how your verified skills contribute to the score.</p>
                <div className="dv-dims">
                  {scoreDimensions.map((dim, i) => (
                    <div key={dim.label}>
                      <div className="dv-dim-top"><span>{dim.label}</span><b>{dim.value}%</b></div>
                      <div className="dv-bar"><i style={{ width: dimsOn ? `${dim.value}%` : "0%", transitionDelay: `${0.3 + i * 0.15}s` }} /></div>
                    </div>
                  ))}
                </div>
                <div className="dv-tiers">
                  <div className="dv-tiers-l">Score Tiers</div>
                  <div className="dv-path">
                    <span className="dv-pin" style={{ left: dimsOn ? "78%" : "0%" }}>{scoreCount}</span>
                    <div className="dv-segs">
                      {tiers.map((t) => {
                        const fill = Math.max(0, Math.min(1, (78 - t.start) / (t.end - t.start)));
                        return (
                          <div key={t.name} className="dv-seg" style={{ flex: t.end - t.start }}>
                            <i style={{ width: dimsOn ? `${fill * 100}%` : "0%" }} />
                          </div>
                        );
                      })}
                    </div>
                    <div className="dv-segs dv-seg-labels">
                      {tiers.map((t) => (
                        <div key={t.name} className={`dv-seg-label ${t.state}`} style={{ flex: t.end - t.start }}>
                          <b>{t.name}</b>
                          <span>{t.range}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="dv-chk-note dv-r"><Info size={16} strokeWidth={2.2} /><span><strong>You are 8 points away.</strong> View tailored recommendations to see your fastest path forward.</span></div>
          </div>
        </section>

        {/* ─── DEVELOPER STORIES ─── */}
        <section className={`dv-cards ${rv(lazyProof.visible)}`} ref={lazyProof.ref}>
          <div className="dv-in">
            <h2 className="dv-r">Real people. Real results.</h2>
            <ul>
              {carouselTestimonials.map((t, i) => (
                <li key={t.name} className="dv-r">
                  <button
                    type="button"
                    className="dv-fl"
                    aria-pressed={flipped === i}
                    onClick={() => setFlipped((f) => (f === i ? null : i))}
                  >
                    <span className="dv-fi">
                      <span className="dv-fr" style={{ background: t.bg }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={t.photo} alt={`${t.name} photo`} loading="lazy" />
                        <em><i />{t.tier} · {t.score}</em>
                        <b>{t.name}</b>
                        <span>{t.role} · {t.company}</span>
                      </span>
                      <span className="dv-bk">
                        <b>{t.name}</b>
                        <strong>{t.tier} · {t.score}</strong>
                        <span className="dv-stars" aria-label="5 stars">
                          {[...Array(5)].map((_, si) => <Star key={si} size={15} fill="currentColor" strokeWidth={0} />)}
                        </span>
                        <p>&ldquo;{t.quote}&rdquo;</p>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ─── CLOSING ─── */}
        <section className={`dv-end ${rv(lazyEnd.visible)}`} ref={lazyEnd.ref}>
          <div className="dv-in dv-end-in">
            <div>
              <h2 className="dv-r">Less applying. More interviews.</h2>
              <div className="dv-end-btns dv-r">
                <a href="/signup?role=developer" className="dv-b">Start finding jobs</a>
                <a href="#demo-video" className="dv-b o">Watch the demo</a>
              </div>
            </div>
            <PixelMark className="dv-mark" live={lazyEnd.visible} />
          </div>
        </section>

        {/* ─── FOOTER ─── */}
        <footer className="dv-foot2">
          <div className="dv-in">
            <div className="dv-fg">
              <div>
                <Image src="/Antyl.png" alt="Antyl" width={48} height={48} />
                <p>AI-powered developer verification and smart job matching. Built for engineers who want to prove their skills, not just list them.</p>
              </div>
              <div>
                <strong>Product</strong>
                <a href="#how-it-works">How it works</a>
                <a href="#demo-video">Watch demo</a>
                <a href="#antyl-score">Antyl Score</a>
                <a href="#features">Features</a>
              </div>
              <div>
                <strong>Developers</strong>
                <a href="/signup?role=developer">Get verified</a>
                <a href="/signup?role=developer">Job feed</a>
                <a href="/signup?role=developer">Improve score</a>
              </div>
              <div>
                <strong>Recruiters</strong>
                <Link href="/recruiters">Post a job</Link>
                <Link href="/recruiters">Browse talent</Link>
                <Link href="/recruiters">Plans</Link>
              </div>
              <div id="contact">
                <strong>Contact</strong>
                <a href="mailto:info@antyl.org">info@antyl.org</a>
                <a href="tel:+919035476679">+91-9035476679</a>
                <span className="dv-fa">Koramangala, Bangalore, India</span>
              </div>
            </div>
            <div className="dv-fb">
              <span>&copy; 2026 Antyl. All rights reserved.</span>
              <nav>
                <a href="/privacy">Privacy</a>
                <a href="/terms">Terms</a>
                <a href="#contact">Contact</a>
              </nav>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
