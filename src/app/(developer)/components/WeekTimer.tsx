"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

const IST_OFFSET_MINUTES = 330; // UTC+5:30

function getNextMondayIST(): Date {
  // Shift the real absolute time forward by the IST offset, then read it
  // back using UTC getters/setters. This gives IST wall-clock fields
  // without ever depending on the browser's own system timezone.
  const now = new Date();
  const istMs = now.getTime() + IST_OFFSET_MINUTES * 60000;
  const istDate = new Date(istMs);

  const day = istDate.getUTCDay(); // 0 = Sun ... 6 = Sat, in IST wall-clock terms
  const daysUntilMonday = (8 - day) % 7 || 7;

  const nextMondayIST = new Date(istDate);
  nextMondayIST.setUTCDate(istDate.getUTCDate() + daysUntilMonday);
  nextMondayIST.setUTCHours(0, 0, 0, 0);

  // Convert the IST-wall-clock-as-UTC value back to a real absolute instant.
  return new Date(nextMondayIST.getTime() - IST_OFFSET_MINUTES * 60000);
}

function formatRemaining(ms: number) {
  if (ms <= 0) return "resetting…";
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

// Looks for the countdown pill. Colours and font come from the Antyl UI kit, with fallbacks.
const WEEK_TIMER_CSS = `
  .wt, .wt * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); }
  .wt { display: inline-flex; align-items: center; gap: 7px; flex-shrink: 0; min-height: 36px; padding: 0 14px 0 11px; border-radius: 99px; background: #fff;
    box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF); color: var(--gray4, #6B6560); font-size: 14px; font-weight: 600; white-space: nowrap;
    animation: wtIn .45s cubic-bezier(.22, 1, .36, 1) both; }
  .wt-ico { display: grid; place-items: center; flex: none; width: 22px; height: 22px; border-radius: 50%; background: #FFF1EA; color: var(--coral, #FF6B4D); }
  .wt-ico svg { width: 14px; height: 14px; animation: wtTick 6s ease-in-out infinite; }
  .wt-val { display: inline-block; min-width: 3ch; color: var(--ink, #1A1A1A); font-weight: 700; font-variant-numeric: tabular-nums; animation: wtVal .4s cubic-bezier(.22, 1, .36, 1); }
  @keyframes wtIn { from { opacity: 0; transform: translateY(6px); } }
  @keyframes wtVal { from { opacity: 0; transform: translateY(4px); } }
  @keyframes wtTick { 0%, 88%, 100% { transform: rotate(0); } 92% { transform: rotate(-14deg); } 96% { transform: rotate(10deg); } }
  @media (prefers-reduced-motion: reduce) { .wt, .wt * { animation: none !important; } }
  @media (max-width: 380px) { .wt { min-height: 34px; padding: 0 12px 0 9px; font-size: 13px; } }
`;

export default function WeekTimer() {
  const [remaining, setRemaining] = useState("");

  useEffect(() => {
    function tick() {
      const target = getNextMondayIST();
      setRemaining(formatRemaining(target.getTime() - Date.now()));
    }
    tick();
    const interval = setInterval(tick, 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="wt">
      <style>{WEEK_TIMER_CSS}</style>
      <span className="wt-ico" aria-hidden="true">
        <Clock />
      </span>
      Resets in <span className="wt-val" key={remaining}>{remaining}</span>
    </div>
  );
}