"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Send,
  MessageCircle,
  Clock,
  ChevronLeft,
  Search,
  Briefcase,
  X,
} from "lucide-react";
import DeveloperNavbar from "../components/DeveloperNavbar";
import {
  getConversations,
  getMessages,
  sendMessage,
  Conversation,
  AntylMessage,
} from "@/services/message.service";
import { linkify } from "@/lib/linkify";

// ── Helpers ───────────────────────────────────────────────────────────────────
const AVATAR_TINTS = ["#E5542F", "#047857", "#2563EB", "#6D28D9", "#B45309", "#BE185D"];

function tintFor(text: string) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return AVATAR_TINTS[hash % AVATAR_TINTS.length];
}

// First visible letter or digit; skips spaces and stray symbols so an avatar
// never renders blank. Returns null if there is none.
function initialOf(text?: string) {
  const match = text?.match(/[\p{L}\p{N}]/u);
  return match ? match[0].toUpperCase() : null;
}

function shortAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function clockTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function isSameDay(a: string, b: string) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

function dayLabel(iso: string) {
  const now = new Date();
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  const d = new Date(iso);
  if (d.toDateString() === now.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

// Orders conversations by the most recently timestamped message. Threads with
// no messages yet go last.
function byRecent(a: Conversation, b: Conversation) {
  const at = a.last_message?.created_at ? new Date(a.last_message.created_at).getTime() : 0;
  const bt = b.last_message?.created_at ? new Date(b.last_message.created_at).getTime() : 0;
  return bt - at;
}

// Picks the conversation with the most recently timestamped message so we
// know which thread to open automatically on first load.
function getMostRecentConversation(convs: Conversation[]): Conversation | null {
  if (convs.length === 0) return null;
  return [...convs].sort(byRecent)[0];
}

// ── Small components ──────────────────────────────────────────────────────────
function Avatar({
  name,
  size = "md",
}: {
  name?: string;
  size?: "sm" | "md";
}) {
  const label = name || "Recruiter";
  const tint = tintFor(label);
  const dims = size === "sm" ? "mg-av-sm" : "mg-av-md";
  return (
    <div
      className={`mg-av ${dims}`}
      style={{ background: `${tint}1A`, color: tint }}
      aria-hidden
    >
      {initialOf(label) ?? "R"}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="mg-skel">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="mg-skel-row">
          <div className="mg-sk mg-sk-av" />
          <div className="mg-skel-lines">
            <div className="mg-sk mg-sk-l1" />
            <div className="mg-sk mg-sk-l2" />
            <div className="mg-sk mg-sk-l3" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ThreadSkeleton() {
  return (
    <div className="mg-tsk">
      <div className="mg-sk mg-sk-b mg-sk-b1" />
      <div className="mg-sk mg-sk-b mg-sk-b2" />
      <div className="mg-sk mg-sk-b mg-sk-b3" />
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function DeveloperMessagesPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<AntylMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [search, setSearch] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const selectedMatchIdRef = useRef<string | null>(null);

  useEffect(() => {
    selectedMatchIdRef.current = selected?.match_id ?? null;
  }, [selected]);

  async function openConversation(conv: Conversation) {
    // Set the ref immediately so a slow response for a previously opened
    // thread can't overwrite the one the developer just switched to.
    selectedMatchIdRef.current = conv.match_id;
    setSelected(conv);
    setMessages([]);
    setSendError("");
    setDraft("");
    setLoadingMessages(true);
    try {
      const data = await getMessages(conv.match_id);
      if (selectedMatchIdRef.current !== conv.match_id) return;
      setMessages(data);
      // Opening a thread marks it read on the server; refresh so the unread
      // badge clears without waiting for the next poll.
      if (conv.unread_count > 0) refreshList(true);
    } catch (err) {
      console.error(err);
    } finally {
      if (selectedMatchIdRef.current === conv.match_id) setLoadingMessages(false);
    }
  }

  function refreshList(preserveSelection: boolean) {
    return getConversations()
      .then((data) => {
        setConversations(data);
        if (preserveSelection) {
          setSelected((prev) =>
            prev ? data.find((c) => c.match_id === prev.match_id) ?? prev : prev
          );
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoadingList(false));
  }

  useEffect(() => {
    let active = true;

    async function load(preserveSelection: boolean) {
      try {
        const data = await getConversations();
        if (!active) return;
        setConversations(data);
        if (preserveSelection) {
          setSelected((prev) =>
            prev ? data.find((c) => c.match_id === prev.match_id) ?? prev : prev
          );
        }

        // On the very first load, open the most recently active conversation
        // automatically instead of leaving the developer on an empty pane.
        if (!preserveSelection && !selectedMatchIdRef.current && data.length > 0) {
          const latest = getMostRecentConversation(data);
          if (latest) {
            openConversation(latest);
          }
        }

        // While polling, also pull new messages for the open thread so a
        // recruiter's reply shows up without reopening the conversation.
        const openId = selectedMatchIdRef.current;
        if (preserveSelection && openId) {
          try {
            const fresh = await getMessages(openId);
            if (active && selectedMatchIdRef.current === openId) {
              setMessages((prev) =>
                prev.length === fresh.length &&
                prev[prev.length - 1]?.id === fresh[fresh.length - 1]?.id
                  ? prev
                  : fresh
              );
            }
          } catch (err) {
            console.error(err);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoadingList(false);
      }
    }

    load(false);
    const poll = setInterval(() => load(true), 20000);

    return () => {
      active = false;
      clearInterval(poll);
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loadingMessages]);

  async function handleSend() {
    if (!selected || !draft.trim() || sending) return;
    setSending(true);
    setSendError("");
    try {
      const msg = await sendMessage(selected.match_id, draft.trim());
      setMessages((prev) => [...prev, msg]);
      setDraft("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";
      refreshList(true);
    } catch (err) {
      console.error(err);
      setSendError("Your message could not be sent. Please try again.");
    } finally {
      setSending(false);
    }
  }

  function autoResize(el: HTMLTextAreaElement) {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }

  const visibleConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...conversations]
      .sort(byRecent)
      .filter(
        (c) =>
          !q ||
          (c.other_party.name || "Recruiter").toLowerCase().includes(q) ||
          (c.job_title || "").toLowerCase().includes(q)
      );
  }, [conversations, search]);

  return (
    // flex-col on mobile so the navbar's mobile <header> (an in-flow
    // sibling returned alongside the fixed sidebar) stacks ABOVE this
    // content instead of sitting beside it in a row; md:flex-row for the
    // desktop side-by-side layout. flex-1 on <main> lets the navbar's own
    // spacer div reserve the correct width for the sidebar.
    <div className="mg">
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

        /* ================= THIS PAGE: messages ================= */
        .mg { height: 100vh; height: 100dvh; width: 100%; display: flex; flex-direction: column; background: var(--gray1); overflow: hidden; }
        @media (min-width: 768px) { .mg { flex-direction: row; } }
        .mg-main { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
        .mg-split { flex: 1; min-height: 0; display: flex; overflow: hidden; }

        /* Conversation list */
        .mg-list { position: relative; z-index: 1; width: 100%; flex-shrink: 0; display: flex; flex-direction: column; background: #fff; box-shadow: 1px 0 0 var(--gray2); }
        .mg-list-top { flex-shrink: 0; padding: 24px 18px 12px; }
        .mg-list-title { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
        .mg-list-title h1 { font-size: 28px; font-weight: 700; letter-spacing: -.03em; line-height: 1.15; }
        .mg-count { font-size: 14px; font-weight: 600; color: var(--gray4); white-space: nowrap; }
        .mg-search { position: relative; }
        .mg-search > svg { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: var(--gray4); pointer-events: none; }
        .mg-search input { width: 100%; height: 46px; padding: 0 44px; border: 0; border-radius: 999px; background: var(--gray1); font-family: var(--font); font-size: 16px; font-weight: 500;
          color: var(--ink); outline: none; text-overflow: ellipsis; transition: box-shadow .2s, background .2s; }
        .mg-search input::placeholder { color: var(--gray4); font-weight: 400; opacity: .85; }
        .mg-search input:focus { background: #fff; box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .mg-clear { position: absolute; right: 9px; top: 50%; transform: translateY(-50%); width: 28px; height: 28px; border: 0; border-radius: 50%; background: var(--gray2); color: var(--ink);
          display: grid; place-items: center; cursor: pointer; transition: background .2s; }
        .mg-clear:hover { background: #DDD7D0; }

        .mg-rows { flex: 1; min-height: 0; overflow-y: auto; padding: 4px 8px 16px; }
        .mg-row { position: relative; width: 100%; display: flex; align-items: flex-start; gap: 12px; padding: 12px; border: 0; border-radius: 18px; background: none; text-align: left;
          font-family: var(--font); color: var(--ink); cursor: pointer; transition: background .15s; animation: mgIn .36s var(--ease) backwards; }
        .mg-row + .mg-row { margin-top: 2px; }
        .mg-row:hover { background: var(--gray1); }
        .mg-row.on { background: #F2EDE6; }
        .mg-row-bar { position: absolute; left: 3px; top: 24px; bottom: 24px; width: 4px; border-radius: 4px; background: var(--ink); }
        .mg-row-body { flex: 1; min-width: 0; }
        .mg-row-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .mg-row-name { min-width: 0; font-size: 16px; font-weight: 600; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .mg-row.unread .mg-row-name { font-weight: 800; }
        .mg-row-time { flex-shrink: 0; font-size: 13px; color: var(--gray4); font-variant-numeric: tabular-nums; }
        .mg-row.unread .mg-row-time { color: var(--coral-d); font-weight: 700; }
        .mg-row-job { display: flex; align-items: center; gap: 5px; min-width: 0; margin-top: 1px; font-size: 13.5px; font-weight: 500; color: var(--gray4); }
        .mg-row-job svg { flex-shrink: 0; }
        .mg-row-job span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .mg-row-bottom { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 5px; }
        .mg-row-last { min-width: 0; font-size: 14.5px; color: var(--gray4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .mg-row.unread .mg-row-last { color: var(--ink); font-weight: 600; }
        .mg-badge { flex-shrink: 0; min-width: 22px; height: 22px; padding: 0 7px; border-radius: 999px; display: grid; place-items: center; background: var(--coral-d); color: #fff;
          font-size: 12px; font-weight: 800; font-variant-numeric: tabular-nums; }

        .mg-av { border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; font-weight: 800; letter-spacing: -.01em; }
        .mg-av-md { width: 48px; height: 48px; font-size: 18px; }
        .mg-av-sm { width: 28px; height: 28px; font-size: 12.5px; }
        .mg-av-gap { width: 28px; flex-shrink: 0; }

        .mg-empty { padding: 56px 28px; text-align: center; }
        .mg-empty-ico { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; margin: 0 auto 14px; background: var(--gray1); color: var(--ink); }
        .mg-empty-t { font-size: 17px; font-weight: 700; }
        .mg-empty-p { font-size: 15px; color: var(--gray4); line-height: 1.5; margin-top: 4px; }
        .mg-nomatch { padding: 36px 20px; text-align: center; font-size: 15px; color: var(--gray4); }

        /* Chat pane */
        .mg-chat { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; background: var(--gray1); }
        .mg-pick { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px; text-align: center; }
        .mg-pick-ico { width: 64px; height: 64px; border-radius: 22px; display: grid; place-items: center; margin-bottom: 16px; background: #fff; box-shadow: var(--sh-1); color: var(--ink); }

        .mg-head { position: relative; z-index: 1; flex-shrink: 0; display: flex; align-items: center; gap: 12px; padding: 12px 22px; background: #fff; box-shadow: 0 1px 0 var(--gray2); }
        .mg-back { display: none; width: 40px; height: 40px; margin-left: -8px; border: 0; border-radius: 50%; background: none; color: var(--ink); place-items: center; cursor: pointer; flex-shrink: 0; transition: background .15s; }
        .mg-back:hover { background: var(--gray1); }
        .mg-head-info { min-width: 0; }
        .mg-head-name { font-size: 17px; font-weight: 700; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .mg-head-job { display: flex; align-items: center; gap: 5px; min-width: 0; font-size: 14px; font-weight: 500; color: var(--gray4); }
        .mg-head-job svg { flex-shrink: 0; }
        .mg-head-job span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

        .mg-scroll { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; padding: 24px; }
        .mg-thread { width: 100%; max-width: 760px; margin: auto auto 0; display: flex; flex-direction: column; }
        .mg-day { display: flex; justify-content: center; margin: 18px 0 8px; }
        .mg-msg:first-child .mg-day { margin-top: 0; }
        .mg-day span { padding: 5px 12px; border-radius: 999px; background: #fff; box-shadow: var(--sh-0); font-size: 13px; font-weight: 600; color: var(--gray4); }
        .mg-line { display: flex; align-items: flex-end; gap: 8px; margin-top: 3px; animation: mgUp .32s var(--ease) backwards; }
        .mg-line.gap { margin-top: 14px; }
        .mg-line.mine { justify-content: flex-end; transform-origin: bottom right; }
        .mg-line.theirs { transform-origin: bottom left; }
        .mg-bubble { max-width: 65%; padding: 10px 14px; border-radius: 22px; font-size: 16px; line-height: 1.45; }
        .mg-bubble.theirs { background: #fff; color: var(--ink); box-shadow: var(--sh-0); }
        .mg-bubble.mine { background: var(--ink); color: #fff; }
        .mg-bubble.theirs.tail { border-bottom-left-radius: 6px; }
        .mg-bubble.mine.tail { border-bottom-right-radius: 6px; }
        .mg-text { white-space: pre-wrap; overflow-wrap: anywhere; }
        .mg-bubble a { text-decoration: underline; text-underline-offset: 2px; font-weight: 600; }
        .mg-bubble.mine a { color: #fff; }
        .mg-bubble.theirs a { color: var(--coral-d); }
        .mg-time { margin-top: 4px; font-size: 12px; color: var(--gray4); font-variant-numeric: tabular-nums; }
        .mg-bubble.mine .mg-time { color: rgba(255,255,255,.72); text-align: right; }

        .mg-none { padding: 40px 0; text-align: center; }
        .mg-none-ico { width: 48px; height: 48px; border-radius: 16px; display: grid; place-items: center; margin: 0 auto 12px; background: #fff; box-shadow: var(--sh-0); color: var(--gray4); }
        .mg-none-t { font-size: 16px; font-weight: 700; }
        .mg-none-p { font-size: 15px; color: var(--gray4); margin-top: 3px; }

        /* Composer */
        .mg-compose { flex-shrink: 0; background: #fff; box-shadow: 0 -1px 0 var(--gray2); }
        .mg-wait { display: flex; align-items: center; gap: 8px; padding: 10px 22px; background: #FFF1DC; color: #B45309; font-size: 14px; font-weight: 600; line-height: 1.4; }
        .mg-wait svg { flex-shrink: 0; }
        .mg-err { padding: 10px 22px 0; font-size: 14px; font-weight: 600; color: #C2412D; }
        .mg-form { display: flex; align-items: flex-end; gap: 10px; padding: 12px 22px; padding-bottom: calc(12px + env(safe-area-inset-bottom)); }
        .mg-input { display: block; flex: 1; min-width: 0; min-height: 46px; max-height: 120px; padding: 12px 18px; border: 0; border-radius: 23px; resize: none; overflow-y: auto;
          background: var(--gray1); font-family: var(--font); font-size: 16px; line-height: 22px; color: var(--ink); outline: none; transition: box-shadow .2s, background .2s; }
        .mg-input::placeholder { color: var(--gray4); opacity: .85; }
        .mg-input:focus { background: #fff; box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .mg-input:disabled { background: var(--gray1); color: var(--gray4); cursor: not-allowed; white-space: nowrap; overflow: hidden; }
        .mg-input:disabled::placeholder { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .mg-send { width: 46px; height: 46px; flex-shrink: 0; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--coral); color: #fff; cursor: pointer;
          box-shadow: 0 8px 18px -8px rgba(229,84,47,.8); transition: transform .18s var(--ease), background .2s, box-shadow .2s; }
        .mg-send:hover:not(:disabled) { background: var(--coral-d); }
        .mg-send:active:not(:disabled) { transform: scale(.92); }
        .mg-send:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; }
        .mg-send svg { margin: 1px 1px 0 -1px; }

        /* Loading skeletons */
        .mg-sk { border-radius: 999px; background: linear-gradient(90deg, var(--gray1) 25%, #EFE9E2 50%, var(--gray1) 75%); background-size: 200% 100%; animation: mgShim 1.2s linear infinite; }
        @keyframes mgShim { from { background-position: 200% 0; } to { background-position: -200% 0; } }
        .mg-skel-row { display: flex; align-items: flex-start; gap: 12px; padding: 14px 12px; }
        .mg-sk-av { width: 48px; height: 48px; flex-shrink: 0; }
        .mg-skel-lines { flex: 1; display: flex; flex-direction: column; gap: 9px; padding-top: 4px; }
        .mg-sk-l1 { height: 13px; width: 50%; }
        .mg-sk-l2 { height: 11px; width: 34%; }
        .mg-sk-l3 { height: 11px; width: 80%; }
        .mg-tsk { display: flex; flex-direction: column; gap: 12px; }
        .mg-sk-b { height: 42px; border-radius: 20px; background-image: linear-gradient(90deg, #fff 25%, #F3EEE8 50%, #fff 75%); }
        .mg-sk-b1 { width: 66%; align-self: flex-start; }
        .mg-sk-b2 { width: 50%; align-self: flex-end; background-image: linear-gradient(90deg, var(--gray2) 25%, #DDD7D0 50%, var(--gray2) 75%); }
        .mg-sk-b3 { width: 60%; height: 58px; align-self: flex-start; }

        /* Motion: rows settle in, bubbles rise, the thread slides in on phones */
        @keyframes mgIn { from { opacity: 0; transform: translateY(8px); } }
        @keyframes mgUp { from { opacity: 0; transform: translateY(10px) scale(.97); } }
        @keyframes mgPush { from { opacity: 0; transform: translateX(40px); } }
        @keyframes mgBack { from { opacity: 0; transform: translateX(-24px); } }
        .mg-row:nth-child(1) { animation-delay: .02s; }
        .mg-row:nth-child(2) { animation-delay: .06s; }
        .mg-row:nth-child(3) { animation-delay: .1s; }
        .mg-row:nth-child(4) { animation-delay: .14s; }
        .mg-row:nth-child(5) { animation-delay: .18s; }
        .mg-row:nth-child(6) { animation-delay: .22s; }
        .mg-row:nth-child(n+7) { animation-delay: .26s; }

        @media (min-width: 768px) {
          .mg-list { width: 280px; }
        }
        @media (min-width: 768px) and (max-width: 1099px) {
          .mg-list-top { padding: 22px 16px 12px; }
          .mg-search input { padding: 0 38px 0 42px; font-size: 15.5px; }
          .mg-scroll { padding: 20px 16px; }
          .mg-bubble { max-width: 85%; }
          .mg-head { padding: 12px 16px; }
          .mg-form { padding: 12px 16px; }
        }
        @media (min-width: 1100px) {
          .mg-list { width: 360px; }
          .mg-list-top { padding: 28px 22px 14px; }
          .mg-rows { padding: 4px 10px 18px; }
        }
        @media (max-width: 767px) {
          .mg-list.is-hidden, .mg-chat.is-hidden { display: none; }
          .mg-list { animation: mgBack .3s var(--ease); }
          .mg-chat { animation: mgPush .34s var(--ease); }
          .mg-back { display: grid; }
        }
        @media (max-width: 640px) {
          .mg-list-top { padding: 20px 16px 10px; }
          .mg-list-title h1 { font-size: 26px; }
          .mg-rows { padding: 2px 6px 14px; }
          .mg-row { padding: 11px 10px; }
          .mg-av-md { width: 46px; height: 46px; font-size: 17px; }
          .mg-head { gap: 10px; padding: 10px 14px; }
          .mg-head-name { font-size: 16px; }
          .mg-head-job { font-size: 13.5px; }
          .mg-scroll { padding: 16px 14px; }
          .mg-bubble { max-width: 80%; }
          .mg-wait { padding: 10px 14px; font-size: 13.5px; }
          .mg-err { padding: 10px 14px 0; }
          .mg-form { gap: 8px; padding: 10px 12px; padding-bottom: calc(10px + env(safe-area-inset-bottom)); }
        }
        @media (max-width: 380px) {
          .mg-list-title h1 { font-size: 24px; }
          .mg-av-md { width: 44px; height: 44px; font-size: 16px; }
          .mg-row { gap: 10px; }
          .mg-row-job { font-size: 13px; }
          .mg-row-last { font-size: 14px; }
          .mg-bubble { max-width: 84%; font-size: 15.5px; }
          .mg-scroll { padding: 14px 12px; }
        }
      `}</style>

      <DeveloperNavbar />

      <main className="mg-main">
        <div className="mg-split">
          {/* ── Conversation list ─────────────────────────────────────────── */}
          <div
            className={`mg-list ${
              selected ? "is-hidden" : ""
            }`}
          >
            <div className="mg-list-top">
              <div className="mg-list-title">
                <h1>
                  Messages
                </h1>
                {conversations.length > 0 && (
                  <span className="mg-count">
                    {conversations.length} conversation{conversations.length !== 1 ? "s" : ""}
                  </span>
                )}
              </div>

              {conversations.length > 0 && (
                <div className="mg-search">
                  <Search size={17} strokeWidth={2.2} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by name or job"
                    aria-label="Search conversations"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label="Clear search"
                      className="mg-clear"
                    >
                      <X size={15} strokeWidth={2.4} />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="mg-rows">
              {loadingList ? (
                <ListSkeleton />
              ) : conversations.length === 0 ? (
                <div className="mg-empty">
                  <div className="mg-empty-ico">
                    <MessageCircle size={24} strokeWidth={2.2} />
                  </div>
                  <p className="mg-empty-t">No conversations yet</p>
                  <p className="mg-empty-p">
                    They will show up here once a recruiter matches with you.
                  </p>
                </div>
              ) : visibleConversations.length === 0 ? (
                <p className="mg-nomatch">
                  No conversations match &ldquo;{search}&rdquo;.
                </p>
              ) : (
                visibleConversations.map((conv) => {
                  const active = selected?.match_id === conv.match_id;
                  const unread = conv.unread_count > 0;
                  const name = conv.other_party.name || "Recruiter";
                  return (
                    <button
                      key={conv.match_id}
                      type="button"
                      onClick={() => openConversation(conv)}
                      className={`mg-row ${active ? "on" : ""} ${unread ? "unread" : ""}`}
                    >
                      {active && (
                        <span
                          aria-hidden
                          className="mg-row-bar"
                        />
                      )}
                      <Avatar name={name} />
                      <div className="mg-row-body">
                        <div className="mg-row-top">
                          <p className="mg-row-name">
                            {name}
                          </p>
                          {conv.last_message && (
                            <span className="mg-row-time">
                              {shortAgo(conv.last_message.created_at)}
                            </span>
                          )}
                        </div>
                        <p className="mg-row-job">
                          <Briefcase size={13} strokeWidth={2.2} />
                          <span>{conv.job_title || "Job"}</span>
                        </p>
                        <div className="mg-row-bottom">
                          <p className="mg-row-last">
                            {conv.last_message
                              ? conv.last_message.content
                              : "Waiting on the recruiter to reach out"}
                          </p>
                          {unread && (
                            <span className="mg-badge">
                              {conv.unread_count}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* ── Chat pane ─────────────────────────────────────────────────── */}
          <div
            className={`mg-chat ${
              selected ? "" : "is-hidden"
            }`}
          >
            {!selected ? (
              <div className="mg-pick">
                <div className="mg-pick-ico">
                  <MessageCircle size={26} strokeWidth={2.2} />
                </div>
                <p className="mg-empty-t">Select a conversation</p>
                <p className="mg-empty-p">
                  Pick a recruiter from the list to read and reply.
                </p>
              </div>
            ) : (
              <>
                {/* Header */}
                <div className="mg-head">
                  <button
                    type="button"
                    aria-label="Back to conversations"
                    className="mg-back"
                    onClick={() => setSelected(null)}
                  >
                    <ChevronLeft size={24} strokeWidth={2.4} />
                  </button>
                  <Avatar name={selected.other_party.name || "Recruiter"} />
                  <div className="mg-head-info">
                    <p className="mg-head-name">
                      {selected.other_party.name || "Recruiter"}
                    </p>
                    <p className="mg-head-job">
                      <Briefcase size={13} strokeWidth={2.2} />
                      <span>{selected.job_title || "Job"}</span>
                    </p>
                  </div>
                </div>

                {/* Messages */}
                <div
                  ref={scrollRef}
                  className="mg-scroll"
                >
                  <div className="mg-thread">
                    {loadingMessages ? (
                      <ThreadSkeleton />
                    ) : messages.length === 0 ? (
                      <div className="mg-none">
                        <div className="mg-none-ico">
                          <Clock size={21} strokeWidth={2.2} />
                        </div>
                        <p className="mg-none-t">No messages yet</p>
                        <p className="mg-none-p">
                          The recruiter will reach out first.
                        </p>
                      </div>
                    ) : (
                      messages.map((m, i) => {
                        const prev = messages[i - 1];
                        const next = messages[i + 1];
                        const mine = m.sender_role === "developer";
                        const newDay = !prev || !isSameDay(prev.created_at, m.created_at);
                        const firstInGroup = newDay || prev.sender_role !== m.sender_role;
                        const lastInGroup =
                          !next ||
                          next.sender_role !== m.sender_role ||
                          !isSameDay(next.created_at, m.created_at);

                        return (
                          <div key={m.id} className="mg-msg">
                            {newDay && (
                              <div className="mg-day">
                                <span>
                                  {dayLabel(m.created_at)}
                                </span>
                              </div>
                            )}

                            <div
                              className={`mg-line ${
                                mine ? "mine" : "theirs"
                              } ${firstInGroup && !newDay ? "gap" : ""}`}
                            >
                              {/* Recruiter avatar on the last bubble of a group */}
                              {!mine &&
                                (lastInGroup ? (
                                  <Avatar
                                    name={selected.other_party.name || "Recruiter"}
                                    size="sm"
                                  />
                                ) : (
                                  <div className="mg-av-gap" />
                                ))}

                              <div
                                className={`mg-bubble ${
                                  mine ? "mine" : "theirs"
                                } ${lastInGroup ? "tail" : ""}`}
                              >
                                <p className="mg-text">{linkify(m.content)}</p>
                                {lastInGroup && (
                                  <p className="mg-time">
                                    {clockTime(m.created_at)}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Composer */}
                <div className="mg-compose">
                  {!selected.can_send && (
                    <div className="mg-wait">
                      <Clock size={15} strokeWidth={2.2} />
                      You can reply once the recruiter sends the first message.
                    </div>
                  )}
                  {sendError && (
                    <p className="mg-err">
                      {sendError}
                    </p>
                  )}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSend();
                    }}
                    className="mg-form"
                  >
                    <textarea
                      ref={textareaRef}
                      rows={1}
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        autoResize(e.target);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                          e.preventDefault();
                          handleSend();
                        }
                      }}
                      disabled={!selected.can_send}
                      placeholder={
                        selected.can_send
                          ? "Write a message…"
                          : "Waiting for the recruiter to message first…"
                      }
                      className="mg-input"
                    />
                    <button
                      type="submit"
                      aria-label="Send message"
                      disabled={sending || !draft.trim() || !selected.can_send}
                      className="mg-send"
                    >
                      <Send size={18} strokeWidth={2.2} />
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}