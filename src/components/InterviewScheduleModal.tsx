"use client";

import { useState } from "react";
import { CalendarDays, Link2, X } from "lucide-react";

interface Props {
  candidateName: string;
  /**
   * Pass these when the interview has already been scheduled and you want
   * the modal to open in "edit" mode with the fields pre-filled.
   * `initialScheduledAt` should be an ISO string (e.g. what you previously
   * passed to onConfirm).
   */
  initialScheduledAt?: string;
  initialMeetingLink?: string;
  onConfirm: (scheduledAt: string, meetingLink: string) => Promise<void>;
  onCancel: () => void;
}

function splitIsoIntoDateAndTime(iso?: string): { date: string; time: string } {
  if (!iso) return { date: "", time: "" };
  const d = new Date(iso);
  if (isNaN(d.getTime())) return { date: "", time: "" };

  // Build local-time date/time strings (yyyy-mm-dd / HH:mm) so the native
  // <input type="date"/"time"> pickers show the value the user originally
  // picked, rather than shifting it via toISOString()'s UTC conversion.
  const pad = (n: number) => String(n).padStart(2, "0");
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return { date, time };
}

// Looks for the popup: centred on laptop, slides up from the bottom on phones.
// Fields match the Antyl UI kit form inputs. Colours and font come from the kit, with fallbacks.
const INTERVIEW_MODAL_CSS = `
  .ism, .ism * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
  .ism button, .ism input { font-family: inherit; }

  .ism { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(17,17,26,.4);
    -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: ismFade .25s ease; }
  .ism-card { width: 100%; max-width: 440px; max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px); overflow-y: auto; overscroll-behavior: contain;
    padding: 26px 26px 24px; border-radius: 28px; background: #fff; color: var(--ink, #1A1A1A); box-shadow: 0 30px 70px -24px rgba(17,17,26,.5);
    animation: ismPop .45s cubic-bezier(.34, 1.4, .64, 1); }

  .ism-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .ism-title { display: flex; align-items: center; gap: 12px; min-width: 0; }
  .ism-ico { display: grid; place-items: center; flex: none; width: 44px; height: 44px; border-radius: 14px; background: #FFF1EA; color: var(--coral, #FF6B4D);
    animation: ismIco .6s cubic-bezier(.34, 1.56, .64, 1) .08s backwards; }
  .ism-ico svg { width: 21px; height: 21px; }
  .ism-title h2 { font-size: 21px; font-weight: 700; letter-spacing: -.02em; line-height: 1.2; }
  .ism-x { display: grid; place-items: center; flex: none; width: 36px; height: 36px; border: 0; border-radius: 50%; background: var(--gray1, #F8F5F0); color: var(--gray4, #6B6560);
    cursor: pointer; transition: background .2s, color .2s, transform .2s; }
  .ism-x:hover { background: var(--gray2, #E8E4DF); color: var(--ink, #1A1A1A); transform: rotate(90deg); }
  .ism-x svg { width: 17px; height: 17px; }
  .ism-sub { margin: 14px 0 22px; font-size: 16px; line-height: 1.5; color: var(--gray4, #6B6560); overflow-wrap: anywhere; }
  .ism-sub strong { color: var(--ink, #1A1A1A); font-weight: 700; }

  .ism-fields { display: grid; gap: 16px; }
  .ism-row2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .ism-f { animation: ismUp .4s cubic-bezier(.22, 1, .36, 1) backwards; }
  .ism-f:nth-child(2) { animation-delay: .06s; }
  .ism-row2 + .ism-f { animation-delay: .12s; }
  .ism-label { display: block; margin-bottom: 7px; font-size: 14.5px; font-weight: 600; }
  .ism-opt { font-weight: 400; color: var(--gray4, #6B6560); }
  .ism-input { display: block; width: 100%; height: 52px; padding: 0 14px; border: 0; border-radius: 16px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
    color: var(--ink, #1A1A1A); font-size: 16px; font-weight: 600; outline: none; -webkit-appearance: none; appearance: none; transition: box-shadow .2s; }
  .ism-input::placeholder { color: var(--gray4, #6B6560); opacity: .7; font-weight: 400; }
  .ism-input:hover { box-shadow: inset 0 0 0 1.5px var(--gray3, #B0A89E); }
  .ism-input:focus { box-shadow: inset 0 0 0 2px var(--ink, #1A1A1A), 0 0 0 4px rgba(26,26,26,.07); }
  /* Date and time pickers: keep the value vertically centred (Safari draws it at the top otherwise) */
  .ism-input[type="date"], .ism-input[type="time"] { display: flex; align-items: center; line-height: 52px; }
  .ism-input::-webkit-date-and-time-value { margin: 0; text-align: left; }
  .ism-input::-webkit-datetime-edit { padding: 0; line-height: 1.2; }
  .ism-input::-webkit-calendar-picker-indicator { cursor: pointer; opacity: .55; }
  .ism-link { position: relative; }
  .ism-link svg { position: absolute; left: 14px; top: 50%; width: 18px; height: 18px; color: var(--gray3, #B0A89E); transform: translateY(-50%); pointer-events: none; transition: color .2s; }
  .ism-link:focus-within svg { color: var(--coral, #FF6B4D); }
  .ism-link .ism-input { padding-left: 42px; }

  .ism-err { margin-top: 14px; padding: 11px 14px; border-radius: 14px; background: #FCEDEA; color: #C2412D; font-size: 14.5px; font-weight: 600; line-height: 1.4;
    animation: ismShake .4s ease; }

  .ism-acts { display: flex; gap: 10px; margin-top: 24px; }
  .ism-btn { display: inline-flex; flex: 1; align-items: center; justify-content: center; gap: 8px; min-height: 52px; padding: 0 18px; border: 0; border-radius: 99px;
    font-size: 16px; font-weight: 600; cursor: pointer; transition: background .2s, color .2s, box-shadow .2s, transform .2s; }
  .ism-btn:active:not(:disabled) { transform: scale(.98); }
  .ism-btn:focus-visible { outline: none; box-shadow: 0 0 0 3px #fff, 0 0 0 5px var(--ink, #1A1A1A); }
  .ism-cancel { background: var(--gray1, #F8F5F0); color: var(--ink, #1A1A1A); }
  .ism-cancel:hover:not(:disabled) { background: var(--gray2, #E8E4DF); }
  .ism-go { background: var(--coral, #FF6B4D); color: #fff; box-shadow: 0 12px 24px -12px rgba(255,107,77,.85); }
  .ism-go:hover:not(:disabled) { background: var(--ink, #1A1A1A); box-shadow: none; }
  .ism-btn:disabled { cursor: not-allowed; }
  .ism-cancel:disabled { color: var(--gray3, #B0A89E); }
  .ism-go:disabled { opacity: .85; cursor: progress; }
  .ism-spin { width: 16px; height: 16px; border-radius: 50%; border: 2.5px solid currentColor; border-right-color: transparent; animation: ismSpin .7s linear infinite; }

  @keyframes ismFade { from { opacity: 0; } }
  @keyframes ismPop { from { opacity: 0; transform: translateY(16px) scale(.94); } }
  @keyframes ismSheet { from { transform: translateY(100%); } }
  @keyframes ismUp { from { opacity: 0; transform: translateY(8px); } }
  @keyframes ismIco { from { opacity: 0; transform: scale(.5) rotate(-12deg); } }
  @keyframes ismShake { 0%, 100% { transform: none; } 25% { transform: translateX(-4px); } 50% { transform: translateX(4px); } 75% { transform: translateX(-2px); } }
  @keyframes ismSpin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .ism, .ism * { animation: none !important; transition: none !important; } }

  @media (max-width: 640px) {
    .ism { align-items: flex-end; padding: 0; }
    .ism-card { max-width: none; max-height: 90vh; max-height: 90dvh; padding: 22px 18px calc(20px + env(safe-area-inset-bottom)); border-radius: 26px 26px 0 0;
      animation: ismSheet .4s cubic-bezier(.22, 1, .36, 1); }
    .ism-title h2 { font-size: 19px; }
    .ism-sub { font-size: 15.5px; margin-bottom: 18px; }
  }
  @media (max-width: 360px) {
    .ism-row2 { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  }
`;

export default function InterviewScheduleModal({
  candidateName,
  initialScheduledAt,
  initialMeetingLink = "",
  onConfirm,
  onCancel,
}: Props) {
  const isEditing = Boolean(initialScheduledAt);
  const initial = splitIsoIntoDateAndTime(initialScheduledAt);

  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [meetingLink, setMeetingLink] = useState(initialMeetingLink);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Track whether anything has actually changed so "Update" can be a no-op
  // guard against accidental submits with no edits, in edit mode only.
  const hasChanges =
    !isEditing ||
    date !== initial.date ||
    time !== initial.time ||
    meetingLink.trim() !== (initialMeetingLink || "").trim();

  const handleConfirm = async () => {
    if (!date || !time) {
      setError("Please pick both a date and time.");
      return;
    }
    if (meetingLink && !/^https?:\/\//i.test(meetingLink.trim())) {
      setError("Meeting link should start with http:// or https://");
      return;
    }
    if (isEditing && !hasChanges) {
      setError("Change the date, time, or link before updating.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const iso = new Date(`${date}T${time}`).toISOString();
      await onConfirm(iso, meetingLink.trim());
    } catch (err) {
      console.error(err);
      setError(
        isEditing
          ? "Couldn't update the interview. Please try again."
          : "Couldn't schedule the interview. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ism" role="dialog" aria-modal="true" aria-labelledby="ism-title">
      <style>{INTERVIEW_MODAL_CSS}</style>
      <div className="ism-card">
        <div className="ism-head">
          <div className="ism-title">
            <span className="ism-ico" aria-hidden="true">
              <CalendarDays />
            </span>
            <h2 id="ism-title">
              {isEditing ? "Edit Interview" : "Schedule Interview"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="ism-x"
            aria-label="Cancel"
          >
            <X />
          </button>
        </div>

        <p className="ism-sub">
          {isEditing ? (
            <>
              Update the interview time with{" "}
              <strong>{candidateName}</strong>
            </>
          ) : (
            <>
              When is the interview with{" "}
              <strong>{candidateName}</strong>?
            </>
          )}
        </p>

        {/*
          BUG-FIX: native <input type="date"/"time"> text picks up the
          browser's default form-control color, which reads as a very
          light gray and is hard to see against the white card. Explicit
          text-gray-900 + font-semibold darkens the entered value, and
          `colorScheme: "light"` stops some browsers (Chrome on dark-mode
          OS) from swapping in a low-contrast dark-theme date/time widget.
          Labels above each field were also missing, so it wasn't obvious
          at a glance which control was which.
        */}
        <div className="ism-fields">
          <div className="ism-row2">
            <div className="ism-f">
              <label
                htmlFor="interview-date"
                className="ism-label"
              >
                Date
              </label>
              <input
                id="interview-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                style={{ colorScheme: "light" }}
                className="ism-input"
              />
            </div>
            <div className="ism-f">
              <label
                htmlFor="interview-time"
                className="ism-label"
              >
                Time
              </label>
              <input
                id="interview-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                style={{ colorScheme: "light" }}
                className="ism-input"
              />
            </div>
          </div>
          <div className="ism-f">
            <label
              htmlFor="interview-link"
              className="ism-label"
            >
              Meeting link <span className="ism-opt">(optional)</span>
            </label>
            <div className="ism-link">
              <Link2 />
              <input
                id="interview-link"
                type="url"
                placeholder="https://meet.google.com/..."
                value={meetingLink}
                onChange={(e) => setMeetingLink(e.target.value)}
                className="ism-input"
              />
            </div>
          </div>
        </div>

        {error && (
          <p className="ism-err" role="alert" key={error}>{error}</p>
        )}

        <div className="ism-acts">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="ism-btn ism-cancel"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className="ism-btn ism-go"
          >
            {submitting && <span className="ism-spin" aria-hidden="true" />}
            {submitting
              ? isEditing
                ? "Updating…"
                : "Scheduling…"
              : isEditing
              ? "Update"
              : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}