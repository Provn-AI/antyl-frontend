"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Globe,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import ConfettiBurst from "@/components/ConfettiBurst";
import { enableScoreShare } from "@/services/developer.service";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "";

export interface ShareBadgeData {
  badgeKey: string;
  label: string;
  description: string;
  image: string;
  color?: string;
  rank?: number | null;
  fieldLabel?: string;
  origin?: {
    x: number;
    y: number;
  } | null;
}

// Looks for the popup: centred on laptop, slides up from the bottom on phones.
// Colours and font come from the Antyl UI kit, with fallbacks.
const SHARE_BADGE_CSS = `
  .sbm, .sbm * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
  .sbm button { font-family: inherit; }

  .sbm { position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; padding: 16px; }
  .sbm-scrim { position: absolute; inset: 0; background: rgba(17,17,26,.4); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); cursor: pointer; animation: sbmFade .25s ease; }
  .sbm-card { position: relative; z-index: 40; width: 100%; max-width: 440px; max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px); overflow-x: hidden; overflow-y: auto;
    overscroll-behavior: contain; padding: 18px 18px 20px; border-radius: 28px; background: #fff; color: var(--ink, #1A1A1A); box-shadow: 0 30px 70px -24px rgba(17,17,26,.5);
    animation: sbmPop .42s cubic-bezier(.2, .8, .2, 1); }
  .sbm-confetti { position: absolute; inset: 0; z-index: 200; pointer-events: none; }
  .sbm-body { position: relative; z-index: 1; }

  .sbm-x { position: absolute; right: 12px; top: 12px; z-index: 2; display: grid; place-items: center; width: 36px; height: 36px; border: 0; border-radius: 50%;
    background: rgba(255,255,255,.85); color: var(--gray4, #6B6560); cursor: pointer; box-shadow: 0 0 0 1px #F7E6DA; transition: background .2s, color .2s, transform .2s; }
  .sbm-x:hover { background: #fff; color: var(--ink, #1A1A1A); transform: rotate(90deg); }
  .sbm-x svg { width: 17px; height: 17px; }

  /* Badge showcase */
  .sbm-hero { position: relative; overflow: hidden; isolation: isolate; display: flex; flex-direction: column; align-items: center; margin-bottom: 18px; padding: 28px 16px 22px;
    border-radius: 24px; text-align: center; background: linear-gradient(150deg, #FFFAF5 0%, #FFF5EE 50%, #FFF3DD 100%); box-shadow: inset 0 0 0 1px #FBE3D6; }
  .sbm-hero::before { content: ''; position: absolute; z-index: -1; inset: 0; opacity: .5; pointer-events: none;
    background-image: radial-gradient(rgba(255,107,77,.25) 1.1px, transparent 1.4px); background-size: 16px 16px;
    -webkit-mask-image: radial-gradient(60% 60% at 50% 35%, #000, transparent 80%); mask-image: radial-gradient(60% 60% at 50% 35%, #000, transparent 80%); }
  .sbm-medal { position: relative; display: grid; place-items: center; width: 96px; height: 96px; }
  .sbm-rays { position: absolute; inset: -26px; border-radius: 50%; opacity: .7; pointer-events: none;
    background: repeating-conic-gradient(from 0deg, rgba(255,179,71,.5) 0deg 8deg, transparent 8deg 30deg);
    -webkit-mask-image: radial-gradient(circle, transparent 34%, #000 36%, transparent 70%); mask-image: radial-gradient(circle, transparent 34%, #000 36%, transparent 70%);
    animation: sbmSpin 10s linear infinite; }
  .sbm-tile { position: relative; display: grid; place-items: center; width: 88px; height: 88px; border-radius: 28px; border: 2px solid #fff;
    animation: sbmBadge .65s cubic-bezier(.34, 1.56, .64, 1) .1s backwards, sbmFloat 4.5s ease-in-out .8s infinite; }
  .sbm-tile img { width: 60px; height: 60px; object-fit: contain; filter: drop-shadow(0 4px 8px rgba(0,0,0,.18)); }
  .sbm-kicker { margin-top: 18px; font-size: 13px; font-weight: 700; color: var(--gray4, #6B6560); animation: sbmUp .4s cubic-bezier(.22, 1, .36, 1) .2s backwards; }
  .sbm-title { margin-top: 4px; padding: 0 6px .06em; font-size: 34px; font-weight: 700; line-height: 1.05; letter-spacing: -.045em; overflow-wrap: anywhere;
    background: linear-gradient(90deg, var(--ink, #1A1A1A) 0%, #3D3935 45%, var(--coral, #FF6B4D) 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
    animation: sbmUp .45s cubic-bezier(.22, 1, .36, 1) .26s backwards; }

  .sbm-desc { max-width: 26em; margin: 0 auto; font-size: 16px; line-height: 1.5; text-align: center; color: var(--gray4, #6B6560); overflow-wrap: anywhere; }
  .sbm-chips { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; margin-top: 12px; }
  .sbm-chip { display: inline-flex; align-items: center; min-height: 30px; padding: 0 12px; border-radius: 99px; background: var(--gray1, #F8F5F0); color: var(--gray4, #6B6560);
    font-size: 13.5px; font-weight: 600; }
  .sbm-chip.rank { background: #FFF1EA; color: var(--coral, #FF6B4D); font-weight: 700; }
  .sbm-err { margin-top: 12px; padding: 10px 14px; border-radius: 14px; background: #FCEDEA; color: #C2412D; font-size: 14px; font-weight: 600; text-align: center; }

  /* Share buttons */
  .sbm-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 20px; }
  .sbm-act { display: flex; align-items: center; justify-content: center; gap: 9px; min-height: 50px; padding: 0 12px; border: 0; border-radius: 16px; background: #fff;
    box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF); color: var(--ink, #1A1A1A); font-size: 15px; font-weight: 600; cursor: pointer;
    transition: background .2s, box-shadow .2s, transform .15s; animation: sbmUp .4s cubic-bezier(.22, 1, .36, 1) backwards; animation-delay: calc(.3s + var(--i, 0) * 45ms); }
  .sbm-act svg { width: 18px; height: 18px; flex: none; transition: transform .25s cubic-bezier(.34, 1.56, .64, 1); }
  .sbm-act:hover:not(:disabled) { background: var(--gray1, #F8F5F0); box-shadow: inset 0 0 0 1.5px var(--gray3, #B0A89E); }
  .sbm-act:hover:not(:disabled) svg { transform: scale(1.15) rotate(-6deg); }
  .sbm-act:active:not(:disabled) { transform: scale(.97); }
  .sbm-act:disabled { color: var(--gray3, #B0A89E); background: var(--gray1, #F8F5F0); box-shadow: none; cursor: not-allowed; }
  .sbm-act:disabled svg { opacity: .45; }

  .sbm-copy { display: flex; align-items: center; justify-content: center; gap: 9px; width: 100%; min-height: 54px; margin-top: 14px; border: 0; border-radius: 99px;
    background: var(--coral, #FF6B4D); color: #fff; font-size: 16.5px; font-weight: 600; cursor: pointer; box-shadow: 0 12px 24px -12px rgba(255,107,77,.85);
    transition: background .2s, box-shadow .2s, transform .15s; }
  .sbm-copy svg { width: 18px; height: 18px; }
  .sbm-copy:hover:not(:disabled) { background: var(--ink, #1A1A1A); box-shadow: none; }
  .sbm-copy:active:not(:disabled) { transform: scale(.98); }
  .sbm-copy.is-done { background: var(--ink, #1A1A1A); box-shadow: none; }
  .sbm-copy.is-done svg { animation: sbmTick .35s cubic-bezier(.34, 1.56, .64, 1); }
  .sbm-copy:disabled { background: var(--gray2, #E8E4DF); color: var(--gray4, #6B6560); box-shadow: none; cursor: not-allowed; }
  .sbm-act:focus-visible, .sbm-copy:focus-visible, .sbm-x:focus-visible { outline: none; box-shadow: 0 0 0 3px #fff, 0 0 0 5px var(--ink, #1A1A1A); }
  .sbm-hint { margin-top: 12px; font-size: 13.5px; line-height: 1.45; text-align: center; color: var(--gray4, #6B6560); }

  @keyframes sbmFade { from { opacity: 0; } }
  @keyframes sbmPop {
    0% { opacity: 0; transform: translateY(18px) scale(.94); }
    65% { opacity: 1; transform: translateY(-2px) scale(1.02); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes sbmSheet { from { transform: translateY(100%); } }
  @keyframes sbmUp { from { opacity: 0; transform: translateY(10px); } }
  @keyframes sbmBadge { from { opacity: 0; transform: scale(.3) rotate(-25deg); } }
  @keyframes sbmFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
  @keyframes sbmSpin { to { transform: rotate(360deg); } }
  @keyframes sbmTick { from { transform: scale(.4); } }
  @media (prefers-reduced-motion: reduce) { .sbm, .sbm * { animation: none !important; transition: none !important; } }

  @media (max-width: 640px) {
    .sbm { align-items: flex-end; padding: 0; }
    .sbm-card { max-width: none; max-height: 92vh; max-height: 92dvh; padding: 14px 14px calc(18px + env(safe-area-inset-bottom)); border-radius: 26px 26px 0 0;
      animation: sbmSheet .4s cubic-bezier(.22, 1, .36, 1); }
    .sbm-title { font-size: 30px; }
    .sbm-desc { font-size: 15.5px; }
  }
  @media (max-width: 360px) {
    .sbm-act { font-size: 14px; gap: 7px; }
  }
`;

export function ShareBadgeModal({
  badge,
  isOpen,
  onClose,
}: {
  badge: ShareBadgeData | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [slug, setSlug] = useState<string | null>(null);
  const [shareError, setShareError] = useState("");

  useEffect(() => {
    if (!isOpen) {
      setCopied(false);
      setShareError("");
      return;
    }
    if (slug) return;

    let cancelled = false;
    enableScoreShare()
      .then((s) => {
        if (!cancelled) setSlug(s);
      })
      .catch((e) => {
        if (!cancelled) setShareError(e?.message || "Could not create share link");
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, slug]);

  const shareText = useMemo(() => {
    if (!badge) return "";
    const rankText = typeof badge.rank === "number" ? ` · Rank #${badge.rank}` : "";
    const fieldText = badge.fieldLabel ? ` · ${badge.fieldLabel}` : "";
    return `I just earned the ${badge.label} badge on Antyl${rankText}${fieldText}\n${badge.description}`;
  }, [badge]);

  // Public page that LinkedIn / WhatsApp can read (no login needed)
  const shareUrl = useMemo(() => {
    if (!slug || !badge) return "";
    const origin =
      SITE_URL || (typeof window !== "undefined" ? window.location.origin : "https://antyl.org");
    return `${origin}/share/badge/${slug}/${badge.badgeKey}`;
  }, [slug, badge]);

  if (!isOpen || !badge) return null;

  const ready = Boolean(shareUrl);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch (error) {
      console.error("Failed to copy badge share text", error);
    }
  };

  const handleDownload = () => {
    const link = document.createElement("a");
    link.href = badge.image;
    link.download = `${badge.badgeKey || "badge"}.png`;
    link.target = "_blank";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const openShareLink = (platform: "linkedin" | "whatsapp" | "instagram") => {
    if (platform !== "instagram" && !ready) return;

    const encodedText = encodeURIComponent(`${shareText}\n${shareUrl}`);
    const encodedUrl = encodeURIComponent(shareUrl);

    if (platform === "linkedin") {
      // Open first (browsers block popups that come after an await), then copy the caption.
      window.open(
        `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
        "_blank",
        "noopener,noreferrer"
      );
      void handleCopy();
      return;
    }

    if (platform === "whatsapp") {
      window.open(`https://wa.me/?text=${encodedText}`, "_blank", "noopener,noreferrer");
      return;
    }

    window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
  };

  return (
    <div className="sbm" role="dialog" aria-modal="true" aria-labelledby="sbm-title">
      <style>{SHARE_BADGE_CSS}</style>

      <div className="sbm-scrim" onClick={onClose} />

      <div className="sbm-card">
        <div className="sbm-confetti">
          <ConfettiBurst />
        </div>
        <div className="sbm-body">
          <button
            type="button"
            onClick={onClose}
            className="sbm-x"
            aria-label="Close share badge modal"
          >
            <X />
          </button>

          <div className="sbm-hero">
            <div className="sbm-medal">
              <span className="sbm-rays" aria-hidden="true" />
              <div
                className="sbm-tile"
                style={{
                  background: badge.color
                    ? `linear-gradient(135deg, ${badge.color}22 0%, ${badge.color}44 100%)`
                    : "linear-gradient(135deg, rgba(255,107,77,0.18), rgba(255,196,86,0.30))",
                  boxShadow: badge.color
                    ? `0 12px 26px ${badge.color}44, 0 0 0 4px ${badge.color}20`
                    : "0 12px 26px rgba(255,107,77,0.28), 0 0 0 4px rgba(255,107,77,0.16)",
                }}
              >
                <img
                  src={badge.image}
                  alt={badge.label}
                />
              </div>
            </div>

            <p className="sbm-kicker">Badge</p>
            <h3 id="sbm-title" className="sbm-title">
              {badge.label}
            </h3>
          </div>

          <p className="sbm-desc">{badge.description}</p>

          {(badge.rank || badge.fieldLabel) && (
            <div className="sbm-chips">
              {typeof badge.rank === "number" && (
                <span className="sbm-chip rank">
                  Rank #{badge.rank}
                </span>
              )}
              {badge.fieldLabel && (
                <span className="sbm-chip">{badge.fieldLabel}</span>
              )}
            </div>
          )}

          {shareError && (
            <p className="sbm-err" role="alert">{shareError}</p>
          )}

          <div className="sbm-grid">
            <button
              type="button"
              onClick={() => openShareLink("linkedin")}
              disabled={!ready}
              className="sbm-act"
              style={{ ["--i" as string]: 0 }}
            >
              <Globe style={{ color: "#0A66C2" }} />
              LinkedIn
            </button>

            <button
              type="button"
              onClick={() => openShareLink("whatsapp")}
              disabled={!ready}
              className="sbm-act"
              style={{ ["--i" as string]: 1 }}
            >
              <Send style={{ color: "#25D366" }} />
              WhatsApp
            </button>

            <button
              type="button"
              onClick={() => openShareLink("instagram")}
              className="sbm-act"
              style={{ ["--i" as string]: 2 }}
            >
              <Sparkles style={{ color: "#E1306C" }} />
              Instagram
            </button>

            <button type="button" onClick={handleDownload} className="sbm-act" style={{ ["--i" as string]: 3 }}>
              <Download style={{ color: "#FF6B4D" }} />
              Download
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            disabled={!ready}
            className={`sbm-copy${copied ? " is-done" : ""}`}
          >
            {copied ? <Check /> : <Copy />}
            {copied ? "Copied" : "Copy link"}
          </button>

          <p className="sbm-hint">
            Tapping LinkedIn also copies your caption. Paste it into the post box.
          </p>
        </div>
      </div>
    </div>
  );
}