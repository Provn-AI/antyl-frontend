"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download, Globe, Loader2, Send, X } from "lucide-react";
import ConfettiBurst from "@/components/ConfettiBurst";
import { ScoreCardView } from "@/components/ScoreCardView";
import { enableScoreShare, disableScoreShare } from "@/services/developer.service";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "";

export interface ShareScoreData {
  score: number;
  name?: string | null;
  role?: string | null;
  skills?: string[];
}

// Looks for the popup: centred on laptop, slides up from the bottom on phones.
// Matches the share badge popup. Colours and font come from the Antyl UI kit, with fallbacks.
const SHARE_SCORE_CSS = `
  .ssm, .ssm * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
  .ssm button { font-family: inherit; }

  .ssm { position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; padding: 16px; }
  .ssm-scrim { position: absolute; inset: 0; background: rgba(17,17,26,.4); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); cursor: pointer; animation: ssmFade .25s ease; }
  .ssm-card { position: relative; z-index: 40; width: 100%; max-width: 440px; max-height: 94vh; max-height: 94dvh; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain;
    padding: 16px 16px 18px; border-radius: 28px; background: #fff; color: var(--ink, #1A1A1A); box-shadow: 0 30px 70px -24px rgba(17,17,26,.5);
    animation: ssmPop .42s cubic-bezier(.2, .8, .2, 1); }
  .ssm-confetti { position: absolute; inset: 0; z-index: 200; pointer-events: none; }
  .ssm-body { position: relative; z-index: 1; }

  .ssm-x { position: absolute; right: 10px; top: 10px; z-index: 10; display: grid; place-items: center; width: 36px; height: 36px; border: 0; border-radius: 50%;
    background: rgba(255,255,255,.9); color: var(--gray4, #6B6560); cursor: pointer; box-shadow: 0 0 0 1px #F7E6DA; transition: background .2s, color .2s, transform .2s; }
  .ssm-x:hover { background: #fff; color: var(--ink, #1A1A1A); transform: rotate(90deg); }
  .ssm-x svg { width: 17px; height: 17px; }

  .ssm-scorecard { margin-bottom: 16px; animation: ssmCard .55s cubic-bezier(.34, 1.3, .64, 1) .05s backwards; }
  .ssm-err { margin-bottom: 12px; padding: 10px 14px; border-radius: 14px; background: #FCEDEA; color: #C2412D; font-size: 14px; font-weight: 600; text-align: center; }

  /* Share buttons */
  .ssm-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .ssm-act { display: flex; align-items: center; justify-content: center; gap: 9px; min-height: 50px; padding: 0 12px; border: 0; border-radius: 16px; background: #fff;
    box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF); color: var(--ink, #1A1A1A); font-size: 15px; font-weight: 600; cursor: pointer; white-space: nowrap;
    transition: background .2s, box-shadow .2s, transform .15s; animation: ssmUp .4s cubic-bezier(.22, 1, .36, 1) backwards; animation-delay: calc(.25s + var(--i, 0) * 45ms); }
  .ssm-act svg { width: 18px; height: 18px; flex: none; transition: transform .25s cubic-bezier(.34, 1.56, .64, 1); }
  .ssm-act:hover:not(:disabled) { background: var(--gray1, #F8F5F0); box-shadow: inset 0 0 0 1.5px var(--gray3, #B0A89E); }
  .ssm-act:hover:not(:disabled) svg { transform: scale(1.15) rotate(-6deg); }
  .ssm-act:active:not(:disabled) { transform: scale(.97); }
  .ssm-act:disabled { color: var(--gray3, #B0A89E); background: var(--gray1, #F8F5F0); box-shadow: none; cursor: not-allowed; }
  .ssm-act:disabled svg { opacity: .45; }
  .ssm-act.is-done { background: var(--ink, #1A1A1A); color: #fff; box-shadow: none; }
  .ssm-act.is-done svg { color: #fff !important; animation: ssmTick .35s cubic-bezier(.34, 1.56, .64, 1); }
  .ssm-spin { animation: ssmSpin .8s linear infinite; opacity: 1 !important; color: var(--gray4, #6B6560); }

  .ssm-copy { display: flex; align-items: center; justify-content: center; gap: 9px; width: 100%; min-height: 54px; margin-top: 12px; border: 0; border-radius: 99px;
    background: var(--coral, #FF6B4D); color: #fff; font-size: 16.5px; font-weight: 600; cursor: pointer; box-shadow: 0 12px 24px -12px rgba(255,107,77,.85);
    transition: background .2s, box-shadow .2s, transform .15s; }
  .ssm-copy svg { width: 18px; height: 18px; }
  .ssm-copy:hover:not(:disabled) { background: var(--ink, #1A1A1A); box-shadow: none; }
  .ssm-copy:active:not(:disabled) { transform: scale(.98); }
  .ssm-copy.is-done { background: var(--ink, #1A1A1A); box-shadow: none; }
  .ssm-copy.is-done svg { animation: ssmTick .35s cubic-bezier(.34, 1.56, .64, 1); }
  .ssm-copy:disabled { background: var(--gray2, #E8E4DF); color: var(--gray4, #6B6560); box-shadow: none; cursor: not-allowed; }
  .ssm-act:focus-visible, .ssm-copy:focus-visible, .ssm-x:focus-visible, .ssm-stop:focus-visible { outline: none; box-shadow: 0 0 0 3px #fff, 0 0 0 5px var(--ink, #1A1A1A); }
  .ssm-hint { margin-top: 12px; font-size: 13.5px; line-height: 1.45; text-align: center; color: var(--gray4, #6B6560); }
  .ssm-stop { display: block; margin: 6px auto 0; padding: 6px 12px; border: 0; border-radius: 99px; background: none; color: var(--gray4, #6B6560); font-size: 13.5px; font-weight: 600;
    cursor: pointer; transition: background .2s, color .2s; }
  .ssm-stop:hover { background: #FCEDEA; color: #C2412D; }

  @keyframes ssmFade { from { opacity: 0; } }
  @keyframes ssmPop {
    0% { opacity: 0; transform: translateY(18px) scale(.94); }
    65% { opacity: 1; transform: translateY(-2px) scale(1.02); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes ssmSheet { from { transform: translateY(100%); } }
  @keyframes ssmCard { from { opacity: 0; transform: translateY(10px) scale(.96); } }
  @keyframes ssmUp { from { opacity: 0; transform: translateY(10px); } }
  @keyframes ssmTick { from { transform: scale(.4); } }
  @keyframes ssmSpin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .ssm, .ssm * { animation: none !important; transition: none !important; } }

  @media (max-width: 640px) {
    .ssm { align-items: flex-end; padding: 0; }
    .ssm-card { max-width: none; max-height: 94vh; max-height: 94dvh; padding: 12px 12px calc(16px + env(safe-area-inset-bottom)); border-radius: 26px 26px 0 0;
      animation: ssmSheet .4s cubic-bezier(.22, 1, .36, 1); }
  }
  @media (max-width: 360px) {
    .ssm-act { font-size: 14px; gap: 7px; padding: 0 8px; }
  }
`;

export function ShareScoreModal({
  data,
  isOpen,
  onClose,
}: {
  data: ShareScoreData | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  const [slug, setSlug] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<"" | "link" | "caption">("");

  // create/fetch the public slug when the modal opens
  useEffect(() => {
    if (!isOpen) {
      setCopied("");
      setError("");
      return;
    }
    let cancelled = false;
    setLoading(true);
    enableScoreShare()
      .then((s) => !cancelled && setSlug(s))
      .catch((e) => !cancelled && setError(e.message || "Could not create share link"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen || !data) return null;

  const origin = SITE_URL || (typeof window !== "undefined" ? window.location.origin : "");
  const shareUrl = slug ? `${origin}/share/score/${slug}` : "";
  const imageUrl = slug ? `${shareUrl}/opengraph-image` : "";

  const caption =
    `I just scored ${data.score}/100 on Antyl, verified from my real code and GitHub work.` +
    (data.skills?.length ? `\n\nTop skills: ${data.skills.slice(0, 5).join(", ")}.` : "") +
    `\n\nSee my verified score: ${shareUrl}`;

  const flash = (k: "link" | "caption") => {
    setCopied(k);
    window.setTimeout(() => setCopied(""), 1400);
  };

  const copy = async (text: string, k: "link" | "caption") => {
    try {
      await navigator.clipboard.writeText(text);
      flash(k);
    } catch (e) {
      console.error("Copy failed", e);
    }
  };

  const shareLinkedIn = () => {
    // Open first (popup blockers), then copy the caption for pasting
    window.open(
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`,
      "_blank",
      "noopener,noreferrer"
    );
    void copy(caption, "caption");
  };

  const shareWhatsApp = () =>
    window.open(`https://wa.me/?text=${encodeURIComponent(caption)}`, "_blank", "noopener,noreferrer");

  const download = async () => {
    try {
      const res = await fetch(imageUrl);
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "antyl-score.png";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    } catch (e) {
      console.error("Download failed", e);
    }
  };

  const stopSharing = async () => {
    try {
      await disableScoreShare();
      setSlug(null);
      onClose();
    } catch (e: any) {
      setError(e.message || "Failed to stop sharing");
    }
  };

  return (
    <div className="ssm" role="dialog" aria-modal="true" aria-label="Share your Antyl Score">
      <style>{SHARE_SCORE_CSS}</style>
      <div className="ssm-scrim" onClick={onClose} />

      <div className="ssm-card">
        <div className="ssm-confetti">
          <ConfettiBurst />
        </div>

        <div className="ssm-body">
          <button
            type="button"
            onClick={onClose}
            className="ssm-x"
            aria-label="Close share score modal"
          >
            <X />
          </button>

          <div className="ssm-scorecard">
            <ScoreCardView
              score={data.score}
              name={data.name}
              role={data.role}
              artMaxWidth={280}
            />
          </div>

          {error && <p className="ssm-err" role="alert">{error}</p>}

          <div className="ssm-grid">
            <button type="button" onClick={shareLinkedIn} disabled={!slug || loading} className="ssm-act" style={{ ["--i" as string]: 0 }}>
              {loading ? <Loader2 className="ssm-spin" /> : <Globe style={{ color: "#0A66C2" }} />}
              LinkedIn
            </button>
            <button type="button" onClick={shareWhatsApp} disabled={!slug || loading} className="ssm-act" style={{ ["--i" as string]: 1 }}>
              <Send style={{ color: "#25D366" }} />
              WhatsApp
            </button>
            <button
              type="button"
              onClick={() => copy(caption, "caption")}
              disabled={!slug}
              className={`ssm-act${copied === "caption" ? " is-done" : ""}`}
              style={{ ["--i" as string]: 2 }}
            >
              {copied === "caption" ? <Check /> : <Copy style={{ color: "#FF6B4D" }} />}
              {copied === "caption" ? "Copied" : "Copy caption"}
            </button>
            <button type="button" onClick={download} disabled={!slug} className="ssm-act" style={{ ["--i" as string]: 3 }}>
              <Download style={{ color: "#FF6B4D" }} />
              Download
            </button>
          </div>

          <button
            type="button"
            onClick={() => copy(shareUrl, "link")}
            disabled={!slug}
            className={`ssm-copy${copied === "link" ? " is-done" : ""}`}
          >
            {copied === "link" ? <Check /> : <Copy />}
            {copied === "link" ? "Copied" : "Copy link"}
          </button>

          <p className="ssm-hint">
            Tapping LinkedIn also copies your caption. Paste it into the post box.
          </p>
          {slug && (
            <button
              type="button"
              onClick={stopSharing}
              className="ssm-stop"
            >
              Stop sharing this score
            </button>
          )}
        </div>
      </div>
    </div>
  );
}