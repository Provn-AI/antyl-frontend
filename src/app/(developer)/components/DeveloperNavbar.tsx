"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Newspaper,
  FileText,
  User,
  LogOut,
  Heart,
  Bell,
  Sparkles,
  Eye,
  MessageCircle,
  Trophy,
  Flame,
  Medal,
  Crown,
  X,
  Menu,
  BookOpen,
  ShieldCheck,
  LayoutDashboard,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { getNotifications, markAllNotificationsRead, markNotificationRead } from "@/services/notification.service";
import { getConversations, Conversation } from "@/services/message.service";
import { pingStreak } from "@/services/streak.service";
import { checkIsAdmin } from "@/services/weeklyQuestion.service";
import WeeklyQuestionPopup from "./WeeklyQuestionPopup";
import OnboardingTour, { type TourStep } from "@/components/OnboardingTour";
import {
  developerFeedSteps,
  developerNavSteps,
  developerNavStepsMobile,
  DEVELOPER_TOUR_KEY,
} from "@/lib/tourSteps";

interface AntylNotification {
  id: string;
  user_id: string;
  type: string;
  message: string;
  metadata: Record<string, unknown> | null;
  is_read: boolean;
  created_at: string;
}

type NewMessageToast = {
  key: string;
  match_id: string;
  name: string;
  text: string;
};

const TABS = [
  { label: "Jobs for you!",         href: "/feed",         icon: Newspaper,       tourId: "nav-feed" },
  { label: "Dashboard",    href: "/developer_dashboard", icon: LayoutDashboard, tourId: "nav-dashboard" },
  { label: "Leaderboard",  href: "/leaderboard",  icon: Trophy,          tourId: "nav-leaderboard" },
  { label: "My Applications", href: "/applications", icon: FileText,        tourId: "nav-applications" },
  { label: "My Saved Jobs", href: "/bookmarks",    icon: Heart,           tourId: "nav-bookmarks" },
  { label: "Messages",     href: "/messages",     icon: MessageCircle,   tourId: "nav-messages" },
  { label: "Blog",         href: "/blog",         icon: BookOpen,        tourId: "nav-blog" },
  { label: "Profile",      href: "/profile",      icon: User,            tourId: "nav-profile" },
];

const POLL_INTERVAL_MS = 25000;
const MESSAGE_POLL_INTERVAL_MS = 20000;
const PANEL_WIDTH = 344;
const PANEL_MARGIN = 8;
const SIDEBAR_COLLAPSE_KEY = "antyl_developer_nav_collapsed";

// Persists which milestone celebration popups have already been shown
// (or dismissed) in this browser. This is the durable guard — an
// in-memory ref alone isn't enough because this navbar remounts on
// every tab/route change (it's rendered per-page, not from a shared
// layout), which would otherwise wipe the "already shown" set and let
// a milestone notification pop again, especially if the mark-as-read
// PATCH from a previous dismissal hasn't committed server-side yet by
// the time the next mount re-fetches notifications.
const SHOWN_CELEBRATIONS_KEY = "antyl_shown_celebration_ids";
const SHOWN_CELEBRATIONS_MAX = 300;

function loadShownCelebrationIds(): Set<string> {
  try {
    const stored = localStorage.getItem(SHOWN_CELEBRATIONS_KEY);
    if (!stored) return new Set();
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function saveShownCelebrationIds(ids: Set<string>) {
  try {
    // Cap so this can't grow unbounded over months of use.
    const arr = Array.from(ids).slice(-SHOWN_CELEBRATIONS_MAX);
    localStorage.setItem(SHOWN_CELEBRATIONS_KEY, JSON.stringify(arr));
  } catch {
    // ignore quota/serialization errors — worst case we lose the guard
    // for this session, we don't want to break notification loading over it
  }
}

const MILESTONE_TYPES = ["streak_daily", "streak_week", "streak_month", "podium_finish", "field_leader"];

const MILESTONE_STYLES: Record<string, { icon: typeof Flame; color: string; title: string }> = {
  streak_daily: { icon: Flame, color: "#FF6B4D", title: "Streak Alive!" },
  streak_week: { icon: Flame, color: "#FF6B4D", title: "7-Day Streak!" },
  streak_month: { icon: Trophy, color: "#FFB347", title: "30-Day Streak!" },
  podium_finish: { icon: Medal, color: "#E3B27B", title: "Podium Finish!" },
  field_leader: { icon: Crown, color: "#FFD37A", title: "Field Leader!" },
};

// ── Time-of-day gif, shown at the bottom of the sidebar ──
// Split into three 8-hour blocks:
//   morning:   6:00  - 13:59
//   afternoon: 14:00 - 21:59
//   evening:   22:00 - 5:59
type TimeOfDay = "morning" | "afternoon" | "evening";

const TIME_OF_DAY_GIFS: Record<TimeOfDay, string> = {
  morning: "/morning.gif",
  afternoon: "/afternoon.gif",
  evening: "/night.gif",
};

// Hover tooltip copy for each time-of-day gif.
const TIME_OF_DAY_MESSAGES: Record<TimeOfDay, string> = {
  morning: "Good morning! Antyl's up and hunting for jobs ☀️",
  afternoon: "Afternoon grind — Antyl's still on it 💪",
  evening: "Time to sleep, Antyl is on rest 🌙",
};

function getTimeOfDay(): TimeOfDay {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 14) return "morning";
  if (hour >= 14 && hour < 22) return "afternoon";
  return "evening";
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

// Where a notification should take the user when clicked. Falls back to
// the feed for any type we don't have a specific destination for.
function getNotificationHref(n: AntylNotification): string {
  switch (n.type) {
    case "match":
      return "/applications";
    case "profile_viewed":
      return "/profile";
    case "message":
      return "/messages";
    case "interview":
    case "interview_scheduled":
      return "/messages"
    case "interview_request":
      return "/developer_dashboard";
    case "streak_daily":
    case "streak_week":
    case "streak_month":
    case "podium_finish":
    case "field_leader":
      return "/leaderboard";
    default:
      return "/feed";
  }
}

function NotifIcon({ type }: { type: string }) {
  if (type === "match") return <Sparkles className="dn-ni" style={{ color: "#047857" }} />;
  if (type === "profile_viewed") return <Eye className="dn-ni" style={{ color: "#2563EB" }} />;
  if (type === "message") return <MessageCircle className="dn-ni" style={{ color: "#FF6B4D" }} />;
  if (type === "streak_daily") return <Flame className="dn-ni" style={{ color: "#FF6B4D" }} />;
  if (type === "streak_week") return <Flame className="dn-ni" style={{ color: "#FF6B4D" }} />;
  if (type === "streak_month") return <Trophy className="dn-ni" style={{ color: "#E8962A" }} />;
  if (type === "podium_finish") return <Medal className="dn-ni" style={{ color: "#C98F4E" }} />;
  if (type === "field_leader") return <Crown className="dn-ni" style={{ color: "#D9A21B" }} />;
  return <Bell className="dn-ni" style={{ color: "#B0A89E" }} />;
}

// ── Looks for everything this navbar draws (sidebar, phone top bar, menu,
// notification panel, new-message popup, celebration). Colours and font come
// from the Antyl UI kit, with fallbacks so it also looks right on its own. ──
const DEVELOPER_NAV_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,700;12..96,800&display=swap');

  .dn-f, .dn-f * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
  .dn-f button { font-family: inherit; }

  /* ── Desktop sidebar ── */
  .dn-side { display: none; }
  .dn-spacer { display: none; }
  .dn-toggle { display: none; }
  @media (min-width: 768px) {
    .dn-side { position: fixed; left: 0; top: 0; z-index: 50; display: flex; flex-direction: column; width: 256px; height: 100vh; height: 100dvh; padding: 26px 14px 16px;
      overflow-y: auto; scrollbar-width: none; background: #fff; box-shadow: 1px 0 0 rgba(17,17,26,.06); transition: width .25s cubic-bezier(.22, 1, .36, 1); }
    .dn-side::-webkit-scrollbar { display: none; }
    .dn-side.is-collapsed { width: 96px; }
    .dn-spacer { display: block; flex-shrink: 0; width: 256px; transition: width .25s cubic-bezier(.22, 1, .36, 1); }
    .dn-spacer.is-collapsed { width: 96px; }
    .dn-toggle { position: fixed; top: 36px; z-index: 60; display: grid; place-items: center; width: 28px; height: 28px; border: 0; border-radius: 50%; background: #fff; cursor: pointer;
      color: var(--gray4, #6B6560); box-shadow: 0 1px 2px rgba(17,17,26,.06), 0 0 0 1px rgba(17,17,26,.06), 0 4px 10px -4px rgba(17,17,26,.25);
      transition: left .25s cubic-bezier(.22, 1, .36, 1), color .2s, box-shadow .2s, transform .15s; }
    .dn-toggle:hover { color: var(--ink, #1A1A1A); box-shadow: inset 0 0 0 1.5px var(--ink, #1A1A1A), 0 4px 10px -4px rgba(17,17,26,.25); }
    .dn-toggle:active { transform: scale(.9); }
    .dn-toggle svg { width: 16px; height: 16px; }
  }
  .dn-logo-row { display: flex; flex-shrink: 0; align-items: center; justify-content: space-between; min-height: 40px; margin: 0 6px 26px; animation: dnFade .4s ease; }
  .dn-logo-row.is-collapsed { flex-direction: column; justify-content: center; gap: 16px; margin: 0 0 26px; }
  .dn-logo-row a { display: inline-flex; align-items: center; }
  .dn-logo-img { object-fit: contain; }

  .dn-nav { display: flex; flex-direction: column; gap: 4px; }
  .dn-link { position: relative; display: flex; align-items: center; flex-shrink: 0; gap: 14px; height: 48px; padding: 0 16px; border-radius: 16px; font-size: 15.5px; font-weight: 600;
    color: var(--gray4, #6B6560); text-decoration: none; white-space: nowrap; overflow: hidden; transition: background .2s, color .2s, box-shadow .2s;
    animation: dnIn .35s cubic-bezier(.22, 1, .36, 1) backwards; }
  .dn-link:nth-child(2) { animation-delay: .03s; }
  .dn-link:nth-child(3) { animation-delay: .06s; }
  .dn-link:nth-child(4) { animation-delay: .09s; }
  .dn-link:nth-child(5) { animation-delay: .12s; }
  .dn-link:nth-child(6) { animation-delay: .15s; }
  .dn-link:nth-child(n+7) { animation-delay: .18s; }
  .dn-link.is-icon { justify-content: center; gap: 0; padding: 0; overflow: visible; }
  .dn-link:hover { background: var(--gray1, #F8F5F0); color: var(--ink, #1A1A1A); }
  .dn-link.on { background: var(--ink, #1A1A1A); color: #fff; box-shadow: 0 8px 18px -10px rgba(17,17,26,.6); }
  .dn-link:focus-visible, .dn-foot-btn:focus-visible, .dn-mlink:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--ink, #1A1A1A); }
  .dn-ico { position: relative; display: inline-flex; }
  .dn-ico svg { width: 20px; height: 20px; flex-shrink: 0; transition: transform .25s cubic-bezier(.34, 1.56, .64, 1); }
  .dn-link:hover .dn-ico svg { transform: scale(1.1); }

  /* Unread count on a nav icon */
  .dn-badge { position: absolute; top: -7px; right: -9px; min-width: 17px; height: 17px; padding: 0 4px; border-radius: 999px; display: grid; place-items: center;
    background: var(--coral, #FF6B4D); color: #fff; font-size: 10.5px; font-weight: 800; line-height: 1; box-shadow: 0 0 0 2px #fff; animation: dnPop .4s cubic-bezier(.34, 1.56, .64, 1); }
  .dn-link.on .dn-badge, .dn-mlink.on .dn-badge { background: #fff; color: var(--ink, #1A1A1A); box-shadow: none; }

  /* Time-of-day picture with its hover bubble */
  .dn-tod { display: flex; flex-shrink: 0; align-items: center; justify-content: center; margin: auto 0 12px; padding-top: 18px; }
  .dn-tod-in { position: relative; display: block; }
  .dn-tod-tip { position: absolute; bottom: 100%; left: 50%; z-index: 20; width: max-content; max-width: 196px; margin-bottom: 10px; pointer-events: none; opacity: 0;
    transform: translate(-50%, 6px); transition: opacity .2s ease, transform .25s cubic-bezier(.22, 1, .36, 1); }
  .dn-tod-in:hover .dn-tod-tip { opacity: 1; transform: translate(-50%, 0); }
  .dn-tod-bubble { position: relative; padding: 10px 14px; border-radius: 14px; background: var(--ink, #1A1A1A); color: #fff; font-size: 13px; font-weight: 500; line-height: 1.4;
    text-align: center; box-shadow: 0 12px 24px -10px rgba(17,17,26,.5); }
  .dn-tod-tail { position: absolute; top: 100%; left: 50%; width: 10px; height: 10px; margin: -5px 0 0 -5px; border-radius: 2px; background: var(--ink, #1A1A1A); transform: rotate(45deg); }
  .dn-tod-pic { position: relative; overflow: hidden; width: clamp(64px, 16vh, 168px); height: clamp(64px, 16vh, 168px); border-radius: 22px; cursor: default;
    background: linear-gradient(#FFF1EA, #fff); box-shadow: 0 0 0 1px #FBE3D6, 0 10px 22px -14px rgba(255,107,77,.6); transition: width .25s, height .25s, transform .3s cubic-bezier(.34, 1.56, .64, 1); }
  .dn-tod-pic.is-collapsed { width: 44px; height: 44px; border-radius: 14px; }
  .dn-tod-in:hover .dn-tod-pic { transform: translateY(-2px) rotate(-2deg); }
  .dn-gif-img { object-fit: cover; }

  .dn-foot-btn { display: flex; align-items: center; flex-shrink: 0; gap: 14px; width: 100%; height: 48px; padding: 0 16px; border: 0; border-radius: 16px; background: none; text-align: left;
    font-size: 15.5px; font-weight: 600; color: var(--gray4, #6B6560); white-space: nowrap; overflow: hidden; cursor: pointer; transition: background .2s, color .2s; }
  .dn-foot-btn.is-icon { justify-content: center; gap: 0; padding: 0; }
  .dn-foot-btn svg { width: 20px; height: 20px; flex-shrink: 0; }
  .dn-foot-btn:hover { background: var(--gray1, #F8F5F0); color: var(--ink, #1A1A1A); }
  .dn-foot-btn.is-tour:hover svg { animation: dnWiggle .5s ease; }
  .dn-foot-btn.is-out:hover { background: #FCEDEA; color: #C2412D; }

  /* Bell */
  .dn-bell { position: relative; display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: 50%; background: transparent; color: var(--gray4, #6B6560); cursor: pointer;
    transition: background .2s, color .2s, transform .15s; }
  .dn-bell:hover { background: var(--gray1, #F8F5F0); color: var(--ink, #1A1A1A); }
  .dn-bell:active { transform: scale(.94); }
  .dn-bell.is-mobile { width: 44px; height: 44px; border-radius: 14px; background: var(--gray1, #F8F5F0); }
  .dn-bell.is-mobile:hover { background: var(--gray2, #E8E4DF); }
  .dn-bell.is-open { color: var(--coral, #FF6B4D); background: #FFF1EA; }
  .dn-bell svg { width: 20px; height: 20px; }
  .dn-bell.has-unread svg { transform-origin: 50% 10%; animation: dnRing 1.1s ease .6s 1; }
  .dn-bell-dot { position: absolute; top: -4px; right: -4px; min-width: 19px; height: 19px; padding: 0 5px; border-radius: 999px; display: grid; place-items: center;
    background: var(--coral, #FF6B4D); color: #fff; font-size: 10.5px; font-weight: 800; line-height: 1; box-shadow: 0 0 0 2px #fff; animation: dnPop .4s cubic-bezier(.34, 1.56, .64, 1); }

  /* ── Phone top bar ── */
  .dn-top { position: sticky; top: 0; z-index: 50; background: #fff; box-shadow: 0 1px 0 rgba(17,17,26,.06), 0 2px 6px rgba(17,17,17,.04); }
  @media (min-width: 768px) { .dn-top { display: none; } }
  .dn-top-in { display: flex; align-items: center; justify-content: space-between; gap: 12px; height: 68px; padding: 0 16px; }
  .dn-top-l { display: flex; align-items: center; gap: 10px; min-width: 0; flex-shrink: 0; }
  .dn-top-r { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
  .dn-menu-btn { display: grid; place-items: center; flex-shrink: 0; width: 44px; height: 44px; border: 0; border-radius: 14px; background: transparent; color: var(--ink, #1A1A1A); cursor: pointer;
    transition: background .2s, color .2s; }
  .dn-menu-btn:hover { background: var(--gray1, #F8F5F0); }
  .dn-menu-btn.on { background: var(--ink, #1A1A1A); color: #fff; }
  .dn-menu-btn svg { width: 24px; height: 24px; animation: dnTurn .3s cubic-bezier(.22, 1, .36, 1); }
  .dn-logo-m { display: flex; align-items: center; flex-shrink: 0; min-width: 0; }
  .dn-logo-m-img { height: 28px; width: auto; object-fit: contain; }
  .dn-icon-btn { position: relative; display: grid; place-items: center; flex-shrink: 0; width: 44px; height: 44px; border: 0; border-radius: 14px; background: var(--gray1, #F8F5F0);
    color: var(--gray4, #6B6560); text-decoration: none; cursor: pointer; transition: background .2s, color .2s, transform .15s; }
  .dn-icon-btn svg { width: 20px; height: 20px; }
  .dn-icon-btn:hover { background: var(--gray2, #E8E4DF); color: var(--ink, #1A1A1A); }
  .dn-icon-btn:active { transform: scale(.94); }
  .dn-icon-btn.is-out:hover { background: #FCEDEA; color: #C2412D; }

  /* Phone menu: drops down under the top bar */
  /* cursor: pointer lets iPhone Safari pass taps on the dimmed area through, so tapping outside closes the menu */
  .dn-scrim { position: fixed; inset: 0; z-index: 40; background: rgba(17,17,26,.28); cursor: pointer; animation: dnFade .2s ease; }
  @media (min-width: 768px) { .dn-scrim, .dn-drawer { display: none; } }
  .dn-drawer { position: absolute; left: 0; right: 0; top: 100%; z-index: 50; max-height: 75vh; overflow-y: auto; overscroll-behavior: contain; padding: 8px;
    border-radius: 0 0 24px 24px; background: #fff; box-shadow: 0 2px 6px rgba(17,17,26,.08), 0 28px 56px -22px rgba(17,17,26,.38); animation: dnDrop .28s cubic-bezier(.22, 1, .36, 1); }
  .dn-mnav { display: flex; flex-direction: column; gap: 2px; }
  .dn-mlink { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 52px; padding: 0 16px; border: 0; border-radius: 16px; background: none; text-align: left;
    font-size: 16px; font-weight: 600; color: var(--ink, #1A1A1A); text-decoration: none; cursor: pointer; transition: background .2s, color .2s; animation: dnIn .3s cubic-bezier(.22, 1, .36, 1) backwards; }
  .dn-mlink:nth-child(2) { animation-delay: .02s; }
  .dn-mlink:nth-child(3) { animation-delay: .04s; }
  .dn-mlink:nth-child(4) { animation-delay: .06s; }
  .dn-mlink:nth-child(5) { animation-delay: .08s; }
  .dn-mlink:nth-child(6) { animation-delay: .1s; }
  .dn-mlink:nth-child(n+7) { animation-delay: .12s; }
  .dn-mlink:hover { background: var(--gray1, #F8F5F0); }
  .dn-mlink.on { background: var(--ink, #1A1A1A); color: #fff; }
  .dn-mlink .dn-ico svg { color: var(--gray4, #6B6560); transition: color .2s; }
  .dn-mlink.on .dn-ico svg { color: #fff; }
  .dn-mlink.is-tour { margin-top: 6px; box-shadow: inset 0 1px 0 var(--gray1, #F1ECE6); border-radius: 0 0 16px 16px; }

  /* ── Notification panel ── */
  .dn-panel { z-index: 80; display: flex; flex-direction: column; overflow: hidden; border-radius: 22px; background: #fff; color: var(--ink, #1A1A1A);
    box-shadow: 0 0 0 1px rgba(17,17,26,.05), 0 2px 6px rgba(17,17,26,.08), 0 28px 56px -22px rgba(17,17,26,.38); transform-origin: top right; animation: dnPanel .26s cubic-bezier(.22, 1, .36, 1); }
  .dn-panel-hd { display: flex; flex-shrink: 0; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 18px 14px; box-shadow: inset 0 -1px 0 var(--gray1, #F1ECE6); }
  .dn-panel-hd p { font-size: 16px; font-weight: 700; letter-spacing: -.01em; }
  .dn-mark-all { padding: 6px 10px; border: 0; border-radius: 99px; background: #FFF1EA; color: var(--coral, #FF6B4D); font-size: 13px; font-weight: 700; cursor: pointer; transition: background .2s, color .2s; }
  .dn-mark-all:hover { background: var(--coral, #FF6B4D); color: #fff; }
  .dn-panel-list { flex: 1; overflow-y: auto; overscroll-behavior: contain; }
  .dn-panel-empty { display: grid; justify-items: center; gap: 10px; padding: 44px 20px; text-align: center; color: var(--gray4, #6B6560); font-size: 15px; font-weight: 500; }
  .dn-panel-empty svg { width: 30px; height: 30px; color: var(--gray3, #B0A89E); }
  .dn-nrow { display: flex; align-items: flex-start; gap: 12px; width: 100%; padding: 14px 18px; border: 0; background: #fff; text-align: left; color: inherit; cursor: pointer;
    transition: background .2s; animation: dnIn .3s cubic-bezier(.22, 1, .36, 1) backwards; }
  .dn-nrow + .dn-nrow { box-shadow: inset 0 1px 0 var(--gray1, #F1ECE6); }
  .dn-nrow:hover { background: var(--gray1, #F8F5F0); }
  .dn-nrow.is-unread { background: #FFF8ED; }
  .dn-nrow.is-unread:hover { background: #FFF1E3; }
  .dn-nrow:nth-child(2) { animation-delay: .03s; } .dn-nrow:nth-child(3) { animation-delay: .06s; } .dn-nrow:nth-child(n+4) { animation-delay: .09s; }
  .dn-ni-tile { display: grid; place-items: center; flex-shrink: 0; width: 36px; height: 36px; margin-top: 1px; border-radius: 12px; background: var(--gray1, #F8F5F0); }
  .dn-ni-tile[data-type="match"] { background: #E7F8F0; }
  .dn-ni-tile[data-type="profile_viewed"] { background: #EAF2FF; }
  .dn-ni-tile[data-type="message"], .dn-ni-tile[data-type="streak_daily"], .dn-ni-tile[data-type="streak_week"] { background: #FFF1EA; }
  .dn-ni-tile[data-type="streak_month"], .dn-ni-tile[data-type="podium_finish"], .dn-ni-tile[data-type="field_leader"] { background: #FFF6DE; }
  .dn-ni { width: 17px; height: 17px; }
  .dn-nbody { flex: 1; min-width: 0; }
  .dn-nmsg { font-size: 14px; line-height: 1.4; color: var(--gray4, #6B6560); overflow-wrap: anywhere; }
  .dn-nrow.is-unread .dn-nmsg { color: var(--ink, #1A1A1A); font-weight: 600; }
  .dn-ntime { margin-top: 5px; font-size: 12.5px; color: var(--gray3, #B0A89E); font-weight: 500; }
  .dn-ndot { flex-shrink: 0; width: 8px; height: 8px; margin-top: 6px; border-radius: 50%; background: var(--coral, #FF6B4D); box-shadow: 0 0 0 3px #FFE2D6; }

  /* ── New-message popup ── */
  .dn-toast { position: fixed; z-index: 90; width: 340px; max-width: calc(100vw - 32px); animation: dnToast .38s cubic-bezier(.22, 1, .36, 1); }
  .dn-toast.is-mobile { top: 84px; left: 16px; right: 16px; width: auto; animation-name: dnToastDown; }
  .dn-toast.is-desk { top: 24px; }
  .dn-toast.is-desk.is-open { left: 272px; }
  .dn-toast.is-desk.is-collapsed { left: 112px; }
  .dn-toast-card { display: flex; align-items: flex-start; gap: 12px; padding: 14px 10px 14px 14px; border-radius: 22px; background: #fff;
    box-shadow: 0 0 0 1px rgba(17,17,26,.04), 0 2px 6px rgba(17,17,26,.08), 0 28px 56px -22px rgba(17,17,26,.38); }
  .dn-toast-ico { display: grid; place-items: center; flex-shrink: 0; width: 42px; height: 42px; border-radius: 50%; background: var(--ink, #1A1A1A); color: #fff;
    animation: dnPop .45s cubic-bezier(.34, 1.56, .64, 1) .08s backwards; }
  .dn-toast-ico svg { width: 19px; height: 19px; }
  .dn-toast-body { flex: 1; min-width: 0; padding: 1px 0 0; border: 0; background: none; text-align: left; color: var(--ink, #1A1A1A); cursor: pointer; }
  .dn-toast-t { font-size: 15px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dn-toast-p { margin-top: 2px; font-size: 14px; color: var(--gray4, #6B6560); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dn-toast-x { display: grid; place-items: center; flex-shrink: 0; width: 32px; height: 32px; border: 0; border-radius: 50%; background: none; color: var(--gray4, #6B6560); cursor: pointer;
    transition: background .2s, color .2s; }
  .dn-toast-x:hover { background: var(--gray1, #F8F5F0); color: var(--ink, #1A1A1A); }
  .dn-toast-x svg { width: 16px; height: 16px; }

  /* ── Milestone celebration: centred on laptop, slides up on phones ── */
  .dn-cel { position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; padding: 16px; }
  .dn-cel-scrim { position: absolute; inset: 0; background: rgba(17,17,26,.4); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: dnFade .25s ease; }
  .dn-cel-card { position: relative; width: 100%; max-width: 400px; max-height: 85vh; overflow-y: auto; padding: 34px 28px 26px; border-radius: 28px; background: #fff; text-align: center;
    color: var(--ink, #1A1A1A); box-shadow: 0 30px 70px -24px rgba(17,17,26,.5); animation: dnCel .45s cubic-bezier(.34, 1.4, .64, 1); }
  .dn-cel-x { position: absolute; top: 14px; right: 14px; display: grid; place-items: center; width: 36px; height: 36px; border: 0; border-radius: 50%; background: var(--gray1, #F8F5F0);
    color: var(--gray4, #6B6560); cursor: pointer; transition: background .2s, color .2s; }
  .dn-cel-x:hover { background: var(--gray2, #E8E4DF); color: var(--ink, #1A1A1A); }
  .dn-cel-x svg { width: 17px; height: 17px; }
  .dn-cel-badge { position: relative; display: grid; place-items: center; width: 92px; height: 92px; margin: 4px auto 22px; }
  .dn-cel-rays { position: absolute; inset: -18px; border-radius: 50%; opacity: .55;
    background: repeating-conic-gradient(from 0deg, rgba(255,179,71,.55) 0deg 8deg, transparent 8deg 30deg);
    -webkit-mask-image: radial-gradient(circle, transparent 38%, #000 40%, transparent 72%); mask-image: radial-gradient(circle, transparent 38%, #000 40%, transparent 72%); animation: dnSpin 9s linear infinite; }
  .dn-cel-ring { position: relative; display: grid; place-items: center; width: 80px; height: 80px; border-radius: 50%; color: #fff;
    box-shadow: 0 0 0 6px #fff, 0 14px 28px -10px rgba(255,107,77,.7); animation: dnBadge .6s cubic-bezier(.34, 1.56, .64, 1) .12s backwards; }
  .dn-cel-ring svg { width: 36px; height: 36px; }
  .dn-cel-card h3 { font-size: 24px; font-weight: 700; letter-spacing: -.025em; line-height: 1.2; animation: dnUp .4s cubic-bezier(.22, 1, .36, 1) .2s backwards; }
  .dn-cel-card p { max-width: 24em; margin: 8px auto 0; font-size: 16px; line-height: 1.55; color: var(--gray4, #6B6560); animation: dnUp .4s cubic-bezier(.22, 1, .36, 1) .26s backwards; }
  .dn-cel-btn { display: flex; align-items: center; justify-content: center; width: 100%; min-height: 52px; margin-top: 26px; border: 0; border-radius: 99px; background: var(--coral, #FF6B4D);
    color: #fff; font-size: 16.5px; font-weight: 600; cursor: pointer; box-shadow: 0 12px 24px -12px rgba(255,107,77,.85); transition: background .2s, transform .2s;
    animation: dnUp .4s cubic-bezier(.22, 1, .36, 1) .32s backwards; }
  .dn-cel-btn:hover { background: var(--ink, #1A1A1A); box-shadow: none; }
  .dn-cel-btn:active { transform: scale(.98); }
  @media (max-width: 640px) {
    .dn-cel { align-items: flex-end; padding: 0; }
    .dn-cel-card { max-width: none; padding: 30px 20px calc(22px + env(safe-area-inset-bottom)); border-radius: 26px 26px 0 0; animation: dnSheet .4s cubic-bezier(.22, 1, .36, 1); }
  }

  @keyframes dnIn { from { opacity: 0; transform: translateX(-8px); } }
  @keyframes dnFade { from { opacity: 0; } }
  @keyframes dnDrop { from { opacity: 0; transform: translateY(-10px); } }
  @keyframes dnPop { from { opacity: 0; transform: scale(.5); } }
  @keyframes dnUp { from { opacity: 0; transform: translateY(10px); } }
  @keyframes dnTurn { from { opacity: 0; transform: rotate(-90deg) scale(.7); } }
  @keyframes dnWiggle { 0%, 100% { transform: none; } 30% { transform: rotate(-14deg); } 60% { transform: rotate(10deg); } }
  @keyframes dnRing { 0%, 100% { transform: rotate(0); } 15% { transform: rotate(16deg); } 30% { transform: rotate(-14deg); } 45% { transform: rotate(10deg); } 60% { transform: rotate(-6deg); } 75% { transform: rotate(3deg); } }
  @keyframes dnPanel { from { opacity: 0; transform: translateY(-6px) scale(.97); } }
  @keyframes dnToast { from { opacity: 0; transform: translateX(-12px); } }
  @keyframes dnToastDown { from { opacity: 0; transform: translateY(-12px); } }
  @keyframes dnCel { from { opacity: 0; transform: translateY(16px) scale(.94); } }
  @keyframes dnSheet { from { transform: translateY(100%); } }
  @keyframes dnBadge { from { opacity: 0; transform: scale(.3) rotate(-30deg); } }
  @keyframes dnSpin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) {
    .dn-f, .dn-f * { animation: none !important; }
  }

  @media (max-width: 380px) {
    .dn-top-in { padding: 0 12px; gap: 8px; }
    .dn-top-l, .dn-top-r { gap: 6px; }
  }
`;

// ── Milestone celebration popup ──

function MilestoneCelebration({
  notification,
  onClose,
}: {
  notification: AntylNotification;
  onClose: () => void;
}) {
  const style = MILESTONE_STYLES[notification.type];
  if (!style) return null;
  const Icon = style.icon;

  return (
    <div className="dn-cel dn-f" role="dialog" aria-modal="true" aria-label={style.title}>
      <div className="dn-cel-scrim" onClick={onClose} />
      <div className="dn-cel-card">
        <button type="button" onClick={onClose} className="dn-cel-x" aria-label="Close">
          <X />
        </button>
        <div className="dn-cel-badge">
          <span className="dn-cel-rays" aria-hidden="true" />
          <div className="dn-cel-ring" style={{ background: `linear-gradient(135deg, ${style.color}, #FFB347)` }}>
            <Icon />
          </div>
        </div>
        <h3>{style.title}</h3>
        <p>{notification.message}</p>
        <button type="button" onClick={onClose} className="dn-cel-btn">
          Nice!
        </button>
      </div>
    </div>
  );
}

// ── New-message popup, anchored near the Messages nav icon ──

function NewMessagePopup({
  toast,
  onOpen,
  onClose,
  mobile = false,
  leftOffsetClass,
}: {
  toast: NewMessageToast;
  onOpen: () => void;
  onClose: () => void;
  mobile?: boolean;
  leftOffsetClass: string;
}) {
  return (
    <div
      className={`dn-toast dn-f ${
        // top-16 (4rem) clears the mobile top bar (h-14) with a small gap,
        // so the toast never overlaps the sticky mobile header.
        mobile ? "is-mobile" : `is-desk ${leftOffsetClass}`
      }`}
      role="status"
    >
      <div className="dn-toast-card">
        <div className="dn-toast-ico">
          <MessageCircle />
        </div>
        <button type="button" onClick={onOpen} className="dn-toast-body">
          <p className="dn-toast-t">
            New message from {toast.name}
          </p>
          <p className="dn-toast-p">{toast.text}</p>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="dn-toast-x"
          aria-label="Dismiss"
        >
          <X />
        </button>
      </div>
    </div>
  );
}

function BellButton({
  mobile = false,
  unreadCount,
  panelOpen,
  onClick,
  buttonRef,
}: {
  mobile?: boolean;
  unreadCount: number;
  panelOpen: boolean;
  onClick: () => void;
  buttonRef: React.RefObject<HTMLButtonElement | null>;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      aria-label="Notifications"
      aria-expanded={panelOpen}
      className={`dn-bell${mobile ? " is-mobile" : ""}${panelOpen ? " is-open" : ""}${unreadCount > 0 ? " has-unread" : ""}`}
    >
      <Bell />
      {unreadCount > 0 && (
        <span className="dn-bell-dot">
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      )}
    </button>
  );
}

// ── Renders via fixed positioning, computed from the bell button's actual
// screen coordinates, so it's never clipped by the sidebar's width/overflow. ──
function NotificationPanel({
  notifications,
  onNotificationClick,
  onMarkAllRead,
  onClose,
  anchorRect,
}: {
  notifications: AntylNotification[];
  onNotificationClick: (n: AntylNotification) => void;
  onMarkAllRead: () => void;
  onClose: () => void;
  anchorRect: DOMRect;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [onClose]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  // Shrink the panel to fit narrow phones (e.g. 320-360px wide) instead
  // of assuming the full PANEL_WIDTH always fits with margin on
  // both sides — on a 320px-wide viewport the fixed width alone would
  // force the clamp below into a negative "max", which used to push
  // the panel left of the screen edge.
  const effectiveWidth = Math.min(PANEL_WIDTH, window.innerWidth - PANEL_MARGIN * 2);

  // Anchor to the bell's right edge, but clamp so the panel never runs
  // off either side of the viewport.
  const rawLeft = anchorRect.right - effectiveWidth;
  const left = Math.min(
    Math.max(rawLeft, PANEL_MARGIN),
    window.innerWidth - effectiveWidth - PANEL_MARGIN
  );
  const top = anchorRect.bottom + 10;
  // Also cap the panel's height so it can't run off the bottom of a
  // short viewport (e.g. a phone in landscape).
  const maxHeight = Math.min(440, window.innerHeight - top - PANEL_MARGIN);

  return (
    <div
      ref={panelRef}
      style={{ position: "fixed", top, left, width: effectiveWidth, maxHeight }}
      className="dn-panel dn-f"
    >
      <div className="dn-panel-hd">
        <p>Notifications</p>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="dn-mark-all"
          >
            Mark all read
          </button>
        )}
      </div>

      <div className="dn-panel-list">
        {notifications.length === 0 ? (
          <div className="dn-panel-empty">
            <Bell />
            <p>No notifications yet</p>
          </div>
        ) : (
          notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onNotificationClick(n)}
              className={`dn-nrow${n.is_read ? "" : " is-unread"}`}
            >
              <div className="dn-ni-tile" data-type={n.type}>
                <NotifIcon type={n.type} />
              </div>
              <div className="dn-nbody">
                <p className="dn-nmsg">
                  {n.message}
                </p>
                <p className="dn-ntime">{timeAgo(n.created_at)}</p>
              </div>
              {!n.is_read && (
                <span className="dn-ndot" aria-label="Unread" />
              )}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

// ── Mobile nav menu — replaces the old horizontally-scrolling tab strip.
// Opens as a full-width dropdown sheet right below the sticky mobile
// header so every tab is reachable with a single tap, no side-scrolling.
// Each tab carries a "m-" prefixed data-tour anchor so the onboarding tour
// can spotlight it on phones (the desktop sidebar anchors are hidden).
function MobileNavMenu({
  isAdmin,
  pathname,
  unreadMessagesTotal,
  onNavigate,
  onClose,
  locked,
  onStartTour,
}: {
  isAdmin: boolean;
  pathname: string;
  unreadMessagesTotal: number;
  onNavigate: () => void;
  onClose: () => void;
  // True while the onboarding tour is running: the menu must stay open and
  // ignore outside taps, otherwise the tour would lose its targets.
  locked: boolean;
  onStartTour: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (locked) return;
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [onClose, locked]);

  return (
    <>
      {/* Dim the page behind the menu so it reads as a dropdown, not
          just more page content. Hidden during the tour, which brings
          its own dimming. */}
      {/* Tapping the dimmed area closes the menu. iPhone Safari doesn't send
          the document "mousedown" for taps on a plain div, so the outside-tap
          listener above never fired there; this click handler covers it. */}
      {!locked && <div className="dn-scrim" onClick={onClose} />}
      <div
        ref={menuRef}
        className="dn-drawer"
      >
        <nav className="dn-mnav">
          {TABS.map(({ label, href, icon: Icon, tourId }) => {
            const active = pathname === href;
            const isMessages = href === "/messages";
            return (
              <Link
                key={href}
                href={href}
                data-tour={`m-${tourId}`}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={`dn-mlink${active ? " on" : ""}`}
              >
                <span className="dn-ico">
                  <Icon />
                  {isMessages && unreadMessagesTotal > 0 && (
                    <span className="dn-badge">
                      {unreadMessagesTotal > 9 ? "9+" : unreadMessagesTotal}
                    </span>
                  )}
                </span>
                {label}
              </Link>
            );
          })}

          {isAdmin && (
            <Link
              href="/admin/weekly-question"
              onClick={onNavigate}
              aria-current={pathname === "/admin/weekly-question" ? "page" : undefined}
              className={`dn-mlink${pathname === "/admin/weekly-question" ? " on" : ""}`}
            >
              <span className="dn-ico">
                <ShieldCheck />
              </span>
              Admin
            </Link>
          )}

          <button
            type="button"
            onClick={onStartTour}
            className="dn-mlink is-tour"
          >
            <span className="dn-ico">
              <HelpCircle />
            </span>
            Take a tour
          </button>
        </nav>
      </div>
    </>
  );
}

export default function DeveloperNavbar({
  tourReady = true,
  onTourActiveChange,
}: {
  // Pages whose tour targets load asynchronously (the feed) pass false until
  // ready, so the first-login tour doesn't start on a loading skeleton.
  tourReady?: boolean;
  // Lets a page react while the tour is running (the feed shows a sample job).
  onTourActiveChange?: (active: boolean) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [notifications, setNotifications] = useState<AntylNotification[]>([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const [celebration, setCelebration] = useState<AntylNotification | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const desktopBellRef = useRef<HTMLButtonElement>(null);
  const mobileBellRef = useRef<HTMLButtonElement>(null);
  const shownCelebrationIds = useRef<Set<string>>(new Set());
  const [isAdmin, setIsAdmin] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  // Lazy initializer so the very first render already has the right value
  // on a phone (the tour picks desktop vs mobile steps from this). It only
  // affects things that render after mount (tour, toast), so there's no
  // hydration mismatch.
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 768
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [tourTarget, setTourTarget] = useState("");
  const handleTourStep = useCallback((s: TourStep) => setTourTarget(s.target), []);

  // Feed-page steps only run on /feed. Elsewhere they would be skipped one by
  // one, leaving a visible pause before the first sidebar step.
  const tourSteps = useMemo(() => {
    const nav = isMobileViewport ? developerNavStepsMobile : developerNavSteps;
    return pathname === "/feed" ? [...developerFeedSteps, ...nav] : nav;
  }, [pathname, isMobileViewport]);

  useEffect(() => {
    onTourActiveChange?.(tourActive);
  }, [tourActive, onTourActiveChange]);

  // ── Sidebar collapse — persisted so it survives navigation/reloads.
  // Now honored on every route (not just the dashboard), so the toggle
  // works everywhere.
  const [collapsed, setCollapsed] = useState(false);
  const effectiveCollapsed = collapsed;

  // ── Time-of-day gif shown at the bottom of the sidebar ──
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(() => getTimeOfDay());

  useEffect(() => {
    const interval = setInterval(() => setTimeOfDay(getTimeOfDay()), 60_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem(SIDEBAR_COLLAPSE_KEY);
    // Reading localStorage requires an effect (unavailable during SSR, and
    // reading it directly in the render body would cause a hydration
    // mismatch). The resulting setState-in-effect warning is a false
    // positive for this "sync from external system on mount" pattern.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (stored === "1") setCollapsed(true);
  }, []);

  // Tracks whether we're below the md breakpoint so mobile-only UI (the
  // new-message toast placement, the mobile tour) can react to viewport/
  // orientation changes instead of only checking window.innerWidth once.
  useEffect(() => {
    const check = () => setIsMobileViewport(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // Close the mobile nav menu on route change.
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Open the hamburger menu only while a step points at an item inside it
  // (the "m-" anchors). Feed-page steps need the page visible, so it closes.
  useEffect(() => {
    if (!isMobileViewport) return;
    setMobileMenuOpen(tourActive && tourTarget.includes('data-tour="m-'));
  }, [tourActive, tourTarget, isMobileViewport]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_COLLAPSE_KEY, next ? "1" : "0");
      return next;
    });
  };

  // ── Messages: unread badge on the nav icon + a popup for new incoming
  // messages, same idea as the notifications bell above but sourced from
  // getConversations() instead of the notifications endpoint.
  const [unreadMessagesTotal, setUnreadMessagesTotal] = useState(0);
  const [messageToast, setMessageToast] = useState<NewMessageToast | null>(null);
  const lastSeenRef = useRef<Record<string, string | null>>({});
  const messageToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onMessagesPage = pathname === "/messages";

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  // Daily login streak — idempotent server-side, safe to call on every mount.
  useEffect(() => {
    pingStreak().catch(() => {});
  }, []);

  // Admin tab visibility — email whitelist check, backend is the real gate.
  useEffect(() => {
    checkIsAdmin().then(setIsAdmin);
  }, []);

  // First-login onboarding tour — runs on desktop (sidebar anchors) and on
  // mobile (hamburger menu + header bell anchors). Waits for tourReady so
  // pages with async targets don't start the tour on a loading skeleton.
  useEffect(() => {
    if (!tourReady) return;
    if (!localStorage.getItem(DEVELOPER_TOUR_KEY)) {
      const t = setTimeout(() => setTourActive(true), 500);
      return () => clearTimeout(t);
    }
  }, [tourReady]);

  useEffect(() => {
    // Restore previously-shown/dismissed milestone celebration ids from
    // localStorage before the first load(). This is the durable guard —
    // shownCelebrationIds alone is an in-memory ref, so it resets every
    // time this component remounts (e.g. on tab/route change, since this
    // navbar isn't part of a persistent shared layout). Without this,
    // a milestone notification that's still is_read: false — either
    // because the user hasn't dismissed it yet, or because the
    // mark-as-read PATCH from a previous dismissal hasn't committed
    // server-side yet — would pop the celebration again on every remount.
    shownCelebrationIds.current = loadShownCelebrationIds();

    async function load() {
      try {
        const data: AntylNotification[] = await getNotifications();
        setNotifications(data);

        const milestone = data.find(
          (n) =>
            MILESTONE_TYPES.includes(n.type) &&
            !n.is_read &&
            !shownCelebrationIds.current.has(n.id)
        );
        if (milestone) {
          shownCelebrationIds.current.add(milestone.id);
          saveShownCelebrationIds(shownCelebrationIds.current);
          setCelebration(milestone);
        }
      } catch (err) {
        console.error(err);
      }
    }
    load();
    pollRef.current = setInterval(load, POLL_INTERVAL_MS);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  // Site-wide unread badge + new-message popup for the Messages nav icon.
  // Lives in the navbar (not just the messages page) so it works no
  // matter which developer page is open.
  useEffect(() => {
    let active = true;

    async function poll(isFirstLoad: boolean) {
      try {
        const data: Conversation[] = await getConversations();
        if (!active) return;

        setUnreadMessagesTotal(data.reduce((sum, c) => sum + (c.unread_count || 0), 0));

        const seenBefore = lastSeenRef.current;
        const nextSeen: Record<string, string | null> = {};

        for (const conv of data) {
          const newLastId = conv.last_message?.id ?? null;
          nextSeen[conv.match_id] = newLastId;

          if (isFirstLoad) continue; // don't pop a toast for pre-existing messages on mount

          const prevLastId = seenBefore[conv.match_id];
          const isNew = newLastId !== null && newLastId !== prevLastId;
          const isIncoming = conv.last_message?.sender_role !== "developer";

          // Don't pop the toast while already sitting in that thread.
          if (isNew && isIncoming && !onMessagesPage) {
            setMessageToast({
              key: newLastId as string,
              match_id: conv.match_id,
              name: conv.other_party.name || "Recruiter",
              text: conv.last_message?.content ?? "",
            });
            if (messageToastTimerRef.current) clearTimeout(messageToastTimerRef.current);
            messageToastTimerRef.current = setTimeout(() => setMessageToast(null), 6000);
          }
        }

        lastSeenRef.current = nextSeen;
      } catch (err) {
        console.error(err);
      }
    }

    poll(true);
    const interval = setInterval(() => poll(false), MESSAGE_POLL_INTERVAL_MS);

    return () => {
      active = false;
      clearInterval(interval);
      if (messageToastTimerRef.current) clearTimeout(messageToastTimerRef.current);
    };
  }, [onMessagesPage]);

  const openPanel = (ref: React.RefObject<HTMLButtonElement | null>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (rect) setAnchorRect(rect);
    setPanelOpen((v) => !v);
  };

  const handleMarkRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    try {
      await markNotificationRead(id);
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    try {
      await markAllNotificationsRead();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCelebrationClose = () => {
    if (celebration) {
      // Belt-and-suspenders: make sure this id is recorded as shown
      // even if it somehow wasn't added at fetch-time (e.g. celebration
      // was set through some other path in the future).
      shownCelebrationIds.current.add(celebration.id);
      saveShownCelebrationIds(shownCelebrationIds.current);
      handleMarkRead(celebration.id);
    }
    setCelebration(null);
  };

  // Clicking a notification: mark it read (if it wasn't already), close
  // the panel, and route to the relevant tab for that notification type.
  const handleNotificationClick = (n: AntylNotification) => {
    if (!n.is_read) handleMarkRead(n.id);
    setPanelOpen(false);
    router.push(getNotificationHref(n));
  };

  const handleMessageToastOpen = () => {
    setMessageToast(null);
    router.push("/messages");
  };

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    window.location.href = "/";
  };

  return (
    <>
      <style>{DEVELOPER_NAV_CSS}</style>

      {/* Toggle handle — pinned to the sidebar's right edge, vertically
          centered against the logo row. Rendered as its own fixed element
          (not a child of <aside>) and positioned by inline style tracking
          the sidebar's current width, because <aside> now has
          overflow-y-auto: once a container scrolls on one axis, browsers
          clip overflow on both, so this button — which is meant to sit
          half outside the sidebar's right edge — was getting sliced in
          half when it lived inside <aside>. */}
      <button
        type="button"
        onClick={toggleCollapsed}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        style={{ left: effectiveCollapsed ? "82px" : "242px" }}
        className="dn-toggle dn-f"
      >
        {collapsed ? <ChevronRight /> : <ChevronLeft />}
      </button>

      {/* ── Left sidebar (desktop) ── */}
      <aside className={`dn-side dn-f${effectiveCollapsed ? " is-collapsed" : ""}`}>
        <div className={`dn-logo-row${effectiveCollapsed ? " is-collapsed" : ""}`}>
          <Link href="/feed" aria-label="Home">
            <Image
              src="/Antyl.png"
              alt="Antyl logo"
              width={effectiveCollapsed ? 36 : 84}
              height={effectiveCollapsed ? 36 : 36}
              className="dn-logo-img"
            />
          </Link>
          <div data-tour="nav-bell">
            <BellButton
              buttonRef={desktopBellRef}
              unreadCount={unreadCount}
              panelOpen={panelOpen}
              onClick={() => openPanel(desktopBellRef)}
            />
          </div>
        </div>

        {/* Plain flow — no independent scroll/shrink on the nav itself.
            The whole <aside> scrolls as one unit (see overflow-y-auto up
            top) only as a last-resort backstop; the vh-based gif sizing
            below is what actually keeps this from being needed on normal
            screens. */}
        <nav className="dn-nav">
          {TABS.map(({ label, href, icon: Icon, tourId }) => {
            const active = pathname === href;
            const isMessages = href === "/messages";
            return (
              <Link
                key={href}
                href={href}
                data-tour={tourId}
                title={effectiveCollapsed ? label : undefined}
                aria-current={active ? "page" : undefined}
                className={`dn-link${effectiveCollapsed ? " is-icon" : ""}${active ? " on" : ""}`}
              >
                <span className="dn-ico">
                  <Icon />
                  {isMessages && unreadMessagesTotal > 0 && (
                    <span className="dn-badge">
                      {unreadMessagesTotal > 9 ? "9+" : unreadMessagesTotal}
                    </span>
                  )}
                </span>
                {!effectiveCollapsed && label}
              </Link>
            );
          })}

          {isAdmin && (
            <Link
              href="/admin/weekly-question"
              data-tour="nav-admin"
              title={effectiveCollapsed ? "Admin" : undefined}
              aria-current={pathname === "/admin/weekly-question" ? "page" : undefined}
              className={`dn-link${effectiveCollapsed ? " is-icon" : ""}${pathname === "/admin/weekly-question" ? " on" : ""}`}
            >
              <span className="dn-ico">
                <ShieldCheck />
              </span>
              {!effectiveCollapsed && "Admin"}
            </Link>
          )}
        </nav>

        {/* ── Time-of-day gif ── sized off VIEWPORT HEIGHT (clamped between
            64px and 168px) instead of sidebar width. Previously this was
            "w-full aspect-square", which sized itself off the sidebar's
            WIDTH — a value that never changes — while the thing that
            actually varies between laptops is HEIGHT. So on a short
            screen the gif stayed exactly as big as on a tall one and
            pushed Logout out of view every time, no matter how much
            padding got trimmed elsewhere. Sizing it by vh instead means
            it automatically scales down on short screens and stays at
            its original ~168px size on anything reasonably tall — this
            is the actual fix, not the padding trims above (those just
            buy a bit of extra headroom). Lives just above the tour/
            logout buttons. Hovering shows a speech-bubble tooltip. */}
        <div className="dn-tod">
          <div className="dn-tod-in">
            {/* Speech bubble — hidden by default, fades/slides in on hover */}
            <div className="dn-tod-tip">
              <div className="dn-tod-bubble">
                {TIME_OF_DAY_MESSAGES[timeOfDay]}
                {/* tail */}
                <div className="dn-tod-tail" />
              </div>
            </div>

            <div className={`dn-tod-pic${effectiveCollapsed ? " is-collapsed" : ""}`}>
              <Image
                src={TIME_OF_DAY_GIFS[timeOfDay]}
                alt={`${timeOfDay} illustration`}
                fill
                unoptimized
                className="dn-gif-img"
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setTourActive(true)}
          title={effectiveCollapsed ? "Take a tour" : undefined}
          className={`dn-foot-btn is-tour${effectiveCollapsed ? " is-icon" : ""}`}
        >
          <HelpCircle />
          {!effectiveCollapsed && "Take a tour"}
        </button>

        <button
          type="button"
          onClick={handleLogout}
          title={effectiveCollapsed ? "Logout" : undefined}
          className={`dn-foot-btn is-out${effectiveCollapsed ? " is-icon" : ""}`}
        >
          <LogOut />
          {!effectiveCollapsed && "Logout"}
        </button>
      </aside>

      {/* ── Top bar (mobile) ── */}
      <header className="dn-top dn-f">
        <div className="dn-top-in">
          <div className="dn-top-l">
            {/* Hamburger menu — replaces the old horizontally-scrolling
                tab strip. Opens a full-width dropdown listing every tab
                vertically so nothing requires side-scrolling to reach. */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              className={`dn-menu-btn${mobileMenuOpen ? " on" : ""}`}
            >
              {mobileMenuOpen ? <X key="x" /> : <Menu key="menu" />}
            </button>
            <Link href="/feed" className="dn-logo-m" aria-label="Home">
              <Image
                src="/Antyl.png"
                alt="Antyl logo"
                width={96}
                height={28}
                className="dn-logo-m-img"
              />
            </Link>
          </div>

          <div className="dn-top-r">
            <div data-tour="m-nav-bell">
              <BellButton
                mobile
                buttonRef={mobileBellRef}
                unreadCount={unreadCount}
                panelOpen={panelOpen}
                onClick={() => openPanel(mobileBellRef)}
              />
            </div>
            {isAdmin && (
              <Link
                href="/admin/weekly-question"
                className="dn-icon-btn"
                aria-label="Admin"
              >
                <ShieldCheck />
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Logout"
              className="dn-icon-btn is-out"
            >
              <LogOut />
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <MobileNavMenu
            isAdmin={isAdmin}
            pathname={pathname}
            unreadMessagesTotal={unreadMessagesTotal}
            onNavigate={() => setMobileMenuOpen(false)}
            onClose={() => setMobileMenuOpen(false)}
            locked={tourActive}
            onStartTour={() => setTourActive(true)}
          />
        )}
      </header>

      <div className={`dn-spacer${effectiveCollapsed ? " is-collapsed" : ""}`} />

      {/* ── Panel rendered once, fixed-positioned relative to whichever bell was clicked ── */}
      {panelOpen && anchorRect && (
        <NotificationPanel
          notifications={notifications}
          onNotificationClick={handleNotificationClick}
          onMarkAllRead={handleMarkAllRead}
          onClose={() => setPanelOpen(false)}
          anchorRect={anchorRect}
        />
      )}

      {/* ── New-message popup for the Messages nav icon ── */}
      {messageToast && (
        <NewMessagePopup
          toast={messageToast}
          onOpen={handleMessageToastOpen}
          onClose={() => setMessageToast(null)}
          mobile={isMobileViewport}
          leftOffsetClass={effectiveCollapsed ? "is-collapsed" : "is-open"}
        />
      )}

      {/* ── Milestone celebration popup ── */}
      {celebration && (
        <MilestoneCelebration notification={celebration} onClose={handleCelebrationClose} />
      )}

      {/* Weekly question popup — checks itself on mount whether there's
          an unanswered question for this user; audience is derived
          server-side from the JWT, no prop needed. */}
      <WeeklyQuestionPopup />

      {/* Onboarding tour — desktop uses the sidebar anchors, mobile uses
          the "m-" anchors in the hamburger menu and header. Replayable via
          the "Take a tour" button on both layouts. */}
      <OnboardingTour
        steps={tourSteps}
        storageKey={DEVELOPER_TOUR_KEY}
        active={tourActive}
        onStepChange={handleTourStep}
        onFinish={() => {
          setTourActive(false);
          setTourTarget("");
        }}
      />
    </>
  );
}

