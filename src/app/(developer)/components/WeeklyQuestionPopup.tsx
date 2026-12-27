"use client";

import React from "react";
import { useEffect, useState } from "react";
import { X, MessageSquareText, Check } from "lucide-react";
import {
  getActiveQuestion,
  answerQuestion,
  dismissQuestion,
} from "@/services/weeklyQuestion.service";

interface WeeklyQuestion {
  id: string;
  question_text: string;
  options: string[];
}

// Looks for the popup: centred on laptop, slides up from the bottom on phones.
// Colours and font come from the Antyl UI kit, with fallbacks.
const WEEKLY_QUESTION_CSS = `
  .wq, .wq * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
  .wq button, .wq textarea { font-family: inherit; }

  .wq { position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; padding: 16px; }
  .wq-scrim { position: absolute; inset: 0; background: rgba(17,17,26,.4); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); cursor: pointer; animation: wqFade .25s ease; }
  .wq-card { position: relative; width: 100%; max-width: 460px; max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px); overflow-y: auto; overscroll-behavior: contain;
    padding: 30px 28px 26px; border-radius: 28px; background: #fff; color: var(--ink, #1A1A1A); box-shadow: 0 30px 70px -24px rgba(17,17,26,.5);
    animation: wqPop .45s cubic-bezier(.34, 1.4, .64, 1); }

  .wq-x { position: absolute; top: 14px; right: 14px; display: grid; place-items: center; width: 36px; height: 36px; border: 0; border-radius: 50%; background: var(--gray1, #F8F5F0);
    color: var(--gray4, #6B6560); cursor: pointer; transition: background .2s, color .2s, transform .2s; }
  .wq-x:hover { background: var(--gray2, #E8E4DF); color: var(--ink, #1A1A1A); transform: rotate(90deg); }
  .wq-x svg { width: 17px; height: 17px; }
  .wq-x:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--ink, #1A1A1A); }

  .wq-ico { display: grid; place-items: center; width: 54px; height: 54px; margin-bottom: 18px; border-radius: 18px; color: #fff;
    background: linear-gradient(135deg, #FF6B4D, #FFB347); box-shadow: 0 12px 24px -12px rgba(255,107,77,.8); animation: wqIco .7s cubic-bezier(.34, 1.56, .64, 1) .1s backwards; }
  .wq-ico svg { width: 24px; height: 24px; }
  .wq-card h3 { padding-right: 40px; font-size: 22px; font-weight: 700; letter-spacing: -.02em; line-height: 1.2; animation: wqUp .4s cubic-bezier(.22, 1, .36, 1) .12s backwards; }
  .wq-q { margin: 8px 0 22px; font-size: 17px; line-height: 1.5; color: #3D3935; overflow-wrap: anywhere; animation: wqUp .4s cubic-bezier(.22, 1, .36, 1) .18s backwards; }

  /* Options */
  .wq-opts { display: flex; flex-direction: column; gap: 8px; }
  .wq-opt { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 54px; padding: 12px 16px; border: 0; border-radius: 16px; background: #fff; text-align: left;
    box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF); color: var(--ink, #1A1A1A); font-size: 16px; font-weight: 600; line-height: 1.3; cursor: pointer; overflow-wrap: anywhere;
    transition: background .2s, color .2s, box-shadow .2s, transform .15s; animation: wqUp .4s cubic-bezier(.22, 1, .36, 1) backwards; animation-delay: calc(.22s + var(--i, 0) * 50ms); }
  .wq-opt:hover { background: var(--gray1, #F8F5F0); }
  .wq-opt:active { transform: scale(.985); }
  .wq-opt:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--ink, #1A1A1A); }
  .wq-radio { display: grid; place-items: center; flex: none; width: 22px; height: 22px; border-radius: 50%; box-shadow: inset 0 0 0 2px var(--gray3, #B0A89E); color: transparent;
    transition: background .2s, box-shadow .2s, color .2s; }
  .wq-radio svg { width: 13px; height: 13px; }
  .wq-opt.on { background: var(--ink, #1A1A1A); color: #fff; box-shadow: 0 10px 20px -12px rgba(17,17,26,.7); }
  .wq-opt.on .wq-radio { background: #fff; box-shadow: none; color: var(--ink, #1A1A1A); animation: wqTick .35s cubic-bezier(.34, 1.56, .64, 1); }
  .wq-other { box-shadow: none; outline: 1.5px dashed var(--gray3, #B0A89E); outline-offset: -1.5px; color: var(--gray4, #6B6560); }
  .wq-other:hover { color: var(--ink, #1A1A1A); outline-color: var(--ink, #1A1A1A); background: #fff; }

  /* Write-in answer */
  .wq-write { display: flex; flex-direction: column; gap: 10px; animation: wqUp .35s cubic-bezier(.22, 1, .36, 1); }
  .wq-text { display: block; width: 100%; min-height: 112px; padding: 14px 16px; border: 0; border-radius: 16px; background: var(--gray1, #F8F5F0); resize: none;
    box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF); color: var(--ink, #1A1A1A); font-size: 16px; line-height: 1.5; outline: none; transition: box-shadow .2s, background .2s; }
  .wq-text::placeholder { color: var(--gray4, #6B6560); opacity: .7; }
  .wq-text:focus { background: #fff; box-shadow: inset 0 0 0 2px var(--ink, #1A1A1A), 0 0 0 4px rgba(26,26,26,.07); }
  .wq-back { align-self: flex-start; padding: 6px 2px; border: 0; background: none; color: var(--gray4, #6B6560); font-size: 14.5px; font-weight: 600; cursor: pointer; transition: color .2s; }
  .wq-back:hover { color: var(--ink, #1A1A1A); }

  /* Submit */
  .wq-submit { display: flex; align-items: center; justify-content: center; gap: 9px; width: 100%; min-height: 54px; margin-top: 22px; border: 0; border-radius: 99px;
    background: var(--coral, #FF6B4D); color: #fff; font-size: 16.5px; font-weight: 600; cursor: pointer; box-shadow: 0 12px 24px -12px rgba(255,107,77,.85);
    transition: background .2s, color .2s, box-shadow .2s, transform .2s; }
  .wq-submit:hover:not(:disabled) { background: var(--ink, #1A1A1A); box-shadow: none; }
  .wq-submit:active:not(:disabled) { transform: scale(.98); }
  .wq-submit:disabled { background: var(--gray2, #E8E4DF); color: var(--gray4, #6B6560); box-shadow: none; cursor: not-allowed; }
  .wq-submit.is-busy:disabled { background: var(--coral, #FF6B4D); color: #fff; opacity: .85; cursor: progress; }
  .wq-spin { width: 17px; height: 17px; border-radius: 50%; border: 2.5px solid currentColor; border-right-color: transparent; animation: wqSpin .7s linear infinite; }

  @keyframes wqFade { from { opacity: 0; } }
  @keyframes wqPop { from { opacity: 0; transform: translateY(16px) scale(.94); } }
  @keyframes wqSheet { from { transform: translateY(100%); } }
  @keyframes wqUp { from { opacity: 0; transform: translateY(10px); } }
  @keyframes wqIco { 0% { opacity: 0; transform: scale(.4) rotate(-20deg); } 60% { transform: scale(1.08) rotate(6deg); } 100% { transform: none; } }
  @keyframes wqTick { from { transform: scale(.4); } }
  @keyframes wqSpin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) {
    .wq, .wq * { animation: none !important; transition: none !important; }
  }

  @media (max-width: 640px) {
    .wq { align-items: flex-end; padding: 0; }
    .wq-card { max-width: none; max-height: 88vh; max-height: 88dvh; padding: 26px 18px calc(20px + env(safe-area-inset-bottom)); border-radius: 26px 26px 0 0;
      animation: wqSheet .4s cubic-bezier(.22, 1, .36, 1); }
    .wq-card h3 { font-size: 20px; }
    .wq-q { font-size: 16px; margin-bottom: 18px; }
    .wq-opt { min-height: 52px; font-size: 15.5px; }
  }
`;

export default function WeeklyQuestionPopup() {
  const [question, setQuestion] = useState<WeeklyQuestion | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [otherText, setOtherText] = useState("");
  const [showOther, setShowOther] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dismissedLocally, setDismissedLocally] = useState(false);

  useEffect(() => {
    getActiveQuestion()
      .then((q) => setQuestion(q))
      .catch(() => {});
  }, []);

  if (!question || dismissedLocally) return null;

  const handleDismiss = async () => {
    setDismissedLocally(true); // hide immediately, don't block on network
    try {
      await dismissQuestion(question.id);
    } catch {
      // fine — it'll just show again tomorrow, no harm done
    }
  };

  const handleSubmit = async () => {
    if (!selected && !otherText.trim()) return;
    setSubmitting(true);
    try {
      await answerQuestion(
        question.id,
        showOther ? null : selected,
        showOther ? otherText.trim() : null
      );
      setDismissedLocally(true);
    } catch {
      setSubmitting(false);
    }
  };

  return (
    <div className="wq" role="dialog" aria-modal="true" aria-labelledby="wq-title">
      <style>{WEEKLY_QUESTION_CSS}</style>
      <div
        className="wq-scrim"
        onClick={handleDismiss}
      />
      <div className="wq-card">
        <button
          type="button"
          onClick={handleDismiss}
          className="wq-x"
          aria-label="Close"
        >
          <X />
        </button>

        <div className="wq-ico" aria-hidden="true">
          <MessageSquareText />
        </div>

        <h3 id="wq-title">
          Question of the week
        </h3>
        <p className="wq-q">
          {question.question_text}
        </p>

        {!showOther ? (
          <div className="wq-opts" role="radiogroup" aria-labelledby="wq-title">
            {question.options.map((opt, i) => (
              <button
                key={opt}
                type="button"
                role="radio"
                aria-checked={selected === opt}
                onClick={() => setSelected(opt)}
                className={`wq-opt${selected === opt ? " on" : ""}`}
                style={{ "--i": i } as React.CSSProperties}
              >
                <span className="wq-radio" aria-hidden="true">
                  <Check strokeWidth={3.2} />
                </span>
                {opt}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowOther(true)}
              className="wq-opt wq-other"
              style={{ "--i": question.options.length } as React.CSSProperties}
            >
              Something else…
            </button>
          </div>
        ) : (
          <div className="wq-write">
            <textarea
              autoFocus
              value={otherText}
              onChange={(e) => setOtherText(e.target.value)}
              placeholder="Tell us what you think..."
              rows={3}
              className="wq-text"
            />
            <button
              type="button"
              onClick={() => {
                setShowOther(false);
                setOtherText("");
              }}
              className="wq-back"
            >
              ← Pick from options instead
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting || (!selected && !otherText.trim())}
          className={`wq-submit${submitting ? " is-busy" : ""}`}
        >
          {submitting && <span className="wq-spin" aria-hidden="true" />}
          {submitting ? "Submitting..." : "Submit answer"}
        </button>
      </div>
    </div>
  );
}